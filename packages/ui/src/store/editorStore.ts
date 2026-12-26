import { create } from 'zustand';
import {
  History,
  bitmapToCanvas,
  defaultAdjustments,
  defaultBodySettings,
  defaultPortraitSettings,
  deleteDraft,
  detectFaces,
  detectPersonMask,
  detectPose,
  fitWithin,
  hasSeenGuide,
  loadDraft,
  loadImageFromBlob,
  makePreviewCanvas,
  markGuideSeen,
  parseEditState,
  saveDraft,
  serializeEditState,
  PREVIEW_MAX_EDGE,
  type OverlayLayer,
} from '@photoditor-buddy/core';
import { hasEdits, resetPatch } from './reset';
import type {
  BusyState,
  EditSnapshot,
  EditorData,
  Screen,
  SourceImage,
  ToolId,
  Toast,
} from './types';

const HISTORY_DEPTH = 40;

/** Actions của store. */
export interface EditorActions {
  openFile(file: Blob, fileName?: string): Promise<void>;
  openCanvas(canvas: HTMLCanvasElement, fileName: string, mimeType?: string): void;
  /** Khôi phục bản nháp lần trước (ảnh + trạng thái chỉnh) từ IndexedDB. */
  restoreDraft(): Promise<boolean>;
  /** Xoá bản nháp đã lưu. */
  clearDraft(): Promise<void>;
  goHome(): void;
  setScreen(screen: Screen): void;
  setTool(tool: ToolId | null): void;
  setPanelCollapsed(collapsed: boolean): void;
  updateLive(patch: Partial<EditSnapshot>): void;
  commit(patch: Partial<EditSnapshot>): void;
  commitSource(
    full: HTMLCanvasElement,
    options?: { keepOverlays?: boolean; fileName?: string; resetLook?: boolean; mimeType?: string },
  ): void;
  saveLookTemplate(): void;
  undo(): void;
  redo(): void;
  /** Đặt lại về ảnh gốc. Trả false nếu ảnh đã ở trạng thái gốc (vẫn toast báo). */
  resetEdits(): boolean;
  selectLayer(id: string | null): void;
  addLayer(layer: OverlayLayer, select?: boolean): void;
  updateLayer(id: string, patch: Partial<OverlayLayer>, live?: boolean): void;
  removeLayer(id: string): void;
  moveLayer(id: string, direction: 'up' | 'down'): void;
  setCompare(on: boolean): void;
  setBusy(busy: BusyState | null): void;
  toast(message: string, kind?: Toast['kind']): void;
  dismissToast(id: number): void;
  setSettingsOpen(open: boolean): void;
  setGuidedStep(step: number | null): void;
  setGuidedGate(open: boolean): void;
  ensureFaces(): Promise<void>;
  ensurePose(): Promise<void>;
}

export type EditorStore = EditorData & EditorActions;

let history = new History<EditSnapshot | null>(null, HISTORY_DEPTH);
let pendingBase: EditSnapshot | null | undefined;
let toastCounter = 0;
let draftTimer: ReturnType<typeof setTimeout> | null = null;
let draftSaveSeq = 0;

/** Snapshot mới cho ảnh vừa mở. */
function freshSnapshot(source: SourceImage): EditSnapshot {
  return {
    source,
    adjustments: defaultAdjustments(),
    filter: null,
    effect: null,
    overlays: [],
    portrait: defaultPortraitSettings(),
    body: defaultBodySettings(),
    userLut: null,
  };
}

function makeSource(full: HTMLCanvasElement, fileName: string, mimeType: string): SourceImage {
  return { full, preview: makePreviewCanvas(full, PREVIEW_MAX_EDGE), fileName, mimeType };
}

/** Lưu nháp (debounce 800ms): ảnh gốc dạng Blob + trạng thái chỉnh JSON. Lỗi lưu thì im lặng. */
function scheduleDraftSave(snapshot: EditSnapshot): void {
  if (draftTimer) clearTimeout(draftTimer);
  const seq = ++draftSaveSeq;
  draftTimer = setTimeout(() => {
    const { source, userLut: _lut, ...state } = snapshot;
    source.full.toBlob((blob) => {
      // Bản lưu cũ encode xong muộn không được đè trạng thái mới (vd sau Đặt lại).
      if (!blob || seq !== draftSaveSeq) return;
      void saveDraft({
        id: 'latest',
        savedAt: Date.now(),
        fileName: source.fileName,
        mimeType: 'image/png',
        imageBlob: blob,
        stateJson: serializeEditState(state),
      }).catch(() => undefined);
    }, 'image/png');
  }, 800);
}

export const useEditorStore = create<EditorStore>((set, get) => ({
  screen: 'home',
  activeTool: null,
  panelCollapsed: false,
  snapshot: null,
  originalSource: null,
  canUndo: false,
  canRedo: false,
  selectedLayerId: null,
  faces: null,
  facesStatus: 'idle',
  pose: null,
  poseStatus: 'idle',
  personMask: null,
  compare: false,
  busy: null,
  toasts: [],
  settingsOpen: false,
  guidedStep: null,
  guidedGate: false,
  lookTemplate: null,

  async openFile(file, fileName) {
    const name = fileName ?? (file instanceof File ? file.name : 'anh');
    set({ busy: { message: 'Đang mở ảnh…' } });
    try {
      const loaded = await loadImageFromBlob(file, name);
      const full = bitmapToCanvas(loaded.bitmap);
      loaded.bitmap.close();
      get().openCanvas(full, loaded.fileName, loaded.mimeType);
    } catch (error) {
      get().toast(error instanceof Error ? error.message : 'Không mở được ảnh.', 'error');
    } finally {
      set({ busy: null });
    }
  },

  openCanvas(canvas, fileName, mimeType = 'image/png') {
    const limit = 8192;
    let full = canvas;
    if (Math.max(canvas.width, canvas.height) > limit) {
      const size = fitWithin(canvas.width, canvas.height, limit);
      full = bitmapToCanvas(canvas, size.width, size.height);
      get().toast(`Ảnh rất lớn đã thu về ${size.width}×${size.height} để chỉnh cho mượt.`, 'info');
    }
    const snapshot = freshSnapshot(makeSource(full, fileName, mimeType));
    history = new History<EditSnapshot | null>(snapshot, HISTORY_DEPTH);
    pendingBase = undefined;
    set({
      snapshot,
      originalSource: snapshot.source,
      screen: 'editor',
      activeTool: null,
      selectedLayerId: null,
      faces: null,
      facesStatus: 'idle',
      pose: null,
      poseStatus: 'idle',
      personMask: null,
      canUndo: false,
      canRedo: false,
      compare: false,
      guidedStep: null,
      guidedGate: !hasSeenGuide(),
    });
    scheduleDraftSave(snapshot);
  },

  async restoreDraft() {
    try {
      const draft = await loadDraft();
      if (!draft) return false;
      const loaded = await loadImageFromBlob(draft.imageBlob, draft.fileName);
      const full = bitmapToCanvas(loaded.bitmap);
      loaded.bitmap.close();
      get().openCanvas(full, draft.fileName, draft.mimeType);
      const state = parseEditState(draft.stateJson) as Partial<EditSnapshot> | null;
      if (state && get().snapshot) {
        const { source: _s, ...rest } = state;
        const next: EditSnapshot = {
          ...get().snapshot!,
          ...rest,
          body: { ...defaultBodySettings(), ...(rest.body ?? {}) },
          userLut: null,
        };
        history = new History<EditSnapshot | null>(next, HISTORY_DEPTH);
        set({ snapshot: next, guidedGate: false });
      }
      get().toast('Đã khôi phục ảnh đang chỉnh lần trước.', 'success');
      return true;
    } catch {
      return false;
    }
  },

  async clearDraft() {
    await deleteDraft().catch(() => undefined);
    get().toast('Đã xoá bản nháp đã lưu.', 'success');
  },

  goHome() {
    history = new History<EditSnapshot | null>(null, HISTORY_DEPTH);
    pendingBase = undefined;
    set({
      screen: 'home',
      snapshot: null,
      originalSource: null,
      activeTool: null,
      selectedLayerId: null,
      faces: null,
      facesStatus: 'idle',
      pose: null,
      poseStatus: 'idle',
      personMask: null,
      canUndo: false,
      canRedo: false,
      guidedStep: null,
      guidedGate: false,
    });
  },

  setScreen(screen) {
    set({ screen });
  },

  setTool(tool) {
    set({
      activeTool: tool,
      panelCollapsed: false,
      selectedLayerId:
        tool === 'text' || tool === 'stickers' || tool === 'layers' ? get().selectedLayerId : null,
    });
  },

  setPanelCollapsed(collapsed) {
    set({ panelCollapsed: collapsed });
  },

  updateLive(patch) {
    const present = history.present;
    if (!present) return;
    if (pendingBase === undefined) pendingBase = present;
    const next = { ...present, ...patch };
    history.replace(next);
    set({ snapshot: next });
  },

  commit(patch) {
    const live = history.present;
    if (!live) return;
    const base = pendingBase === undefined ? live : pendingBase;
    const next = { ...live, ...patch };
    history.replace(base);
    history.push(next);
    pendingBase = undefined;
    set({ snapshot: next, canUndo: history.canUndo, canRedo: history.canRedo });
    scheduleDraftSave(next);
  },

  commitSource(full, options) {
    const present = history.present;
    if (!present) return;
    const source = makeSource(
      full,
      options?.fileName ?? present.source.fileName,
      options?.mimeType ?? present.source.mimeType,
    );
    const next: EditSnapshot = {
      ...present,
      source,
      overlays: options?.keepOverlays ? present.overlays : [],
      ...(options?.resetLook
        ? {
            adjustments: defaultAdjustments(),
            filter: null,
            effect: null,
            portrait: defaultPortraitSettings(),
            body: defaultBodySettings(),
          }
        : {}),
    };
    history.replace(pendingBase === undefined ? present : pendingBase);
    history.push(next);
    pendingBase = undefined;
    set({
      snapshot: next,
      canUndo: history.canUndo,
      canRedo: history.canRedo,
      faces: null,
      facesStatus: 'idle',
      pose: null,
      poseStatus: 'idle',
      personMask: null,
      selectedLayerId: null,
    });
    scheduleDraftSave(next);
  },

  saveLookTemplate() {
    const present = history.present;
    if (!present) return;
    set({
      lookTemplate: {
        adjustments: present.adjustments,
        filter: present.filter,
        effect: present.effect,
      },
    });
  },

  undo() {
    pendingBase = undefined;
    const previous = history.present;
    const next = history.undo();
    if (next === previous) return;
    const sourceChanged = previous?.source !== next?.source;
    set({
      snapshot: next,
      canUndo: history.canUndo,
      canRedo: history.canRedo,
      ...(sourceChanged
        ? {
            faces: null,
            facesStatus: 'idle' as const,
            pose: null,
            poseStatus: 'idle' as const,
            personMask: null,
          }
        : {}),
    });
    if (next) scheduleDraftSave(next);
  },

  redo() {
    pendingBase = undefined;
    const previous = history.present;
    const next = history.redo();
    if (next === previous) return;
    const sourceChanged = previous?.source !== next?.source;
    set({
      snapshot: next,
      canUndo: history.canUndo,
      canRedo: history.canRedo,
      ...(sourceChanged
        ? {
            faces: null,
            facesStatus: 'idle' as const,
            pose: null,
            poseStatus: 'idle' as const,
            personMask: null,
          }
        : {}),
    });
    if (next) scheduleDraftSave(next);
  },

  resetEdits() {
    const present = history.present;
    if (!present) return false;
    const { originalSource } = get();
    if (!hasEdits(present, originalSource)) {
      get().toast('Ảnh đang ở trạng thái gốc, chưa có chỉnh sửa nào để đặt lại.', 'info');
      return false;
    }
    const sourceChanged = originalSource !== null && present.source !== originalSource;
    get().commit(resetPatch(originalSource));
    set({
      selectedLayerId: null,
      compare: false,
      ...(sourceChanged
        ? {
            faces: null,
            facesStatus: 'idle' as const,
            pose: null,
            poseStatus: 'idle' as const,
            personMask: null,
          }
        : {}),
    });
    get().toast('Đã đặt lại về ảnh gốc. Hoàn tác nếu bạn đổi ý.', 'success');
    return true;
  },

  selectLayer(id) {
    set({ selectedLayerId: id });
  },

  addLayer(layer, select = true) {
    const present = history.present;
    if (!present) return;
    get().commit({ overlays: [...present.overlays, layer] });
    if (select) set({ selectedLayerId: layer.id });
  },

  updateLayer(id, patch, live = false) {
    const present = history.present;
    if (!present) return;
    const overlays = present.overlays.map((l) =>
      l.id === id ? ({ ...l, ...patch } as OverlayLayer) : l,
    );
    if (live) get().updateLive({ overlays });
    else get().commit({ overlays });
  },

  removeLayer(id) {
    const present = history.present;
    if (!present) return;
    get().commit({ overlays: present.overlays.filter((l) => l.id !== id) });
    if (get().selectedLayerId === id) set({ selectedLayerId: null });
  },

  moveLayer(id, direction) {
    const present = history.present;
    if (!present) return;
    const overlays = [...present.overlays];
    const index = overlays.findIndex((l) => l.id === id);
    const target = direction === 'up' ? index + 1 : index - 1;
    if (index < 0 || target < 0 || target >= overlays.length) return;
    const [layer] = overlays.splice(index, 1);
    overlays.splice(target, 0, layer!);
    get().commit({ overlays });
  },

  setCompare(on) {
    set({ compare: on });
  },

  setBusy(busy) {
    set({ busy });
  },

  toast(message, kind = 'info') {
    const id = ++toastCounter;
    set({ toasts: [...get().toasts, { id, kind, message }] });
    setTimeout(() => get().dismissToast(id), kind === 'error' ? 7000 : 3500);
  },

  dismissToast(id) {
    set({ toasts: get().toasts.filter((t) => t.id !== id) });
  },

  setSettingsOpen(open) {
    set({ settingsOpen: open });
  },

  setGuidedStep(step) {
    set({ guidedStep: step });
    if (step !== null) markGuideSeen();
  },

  setGuidedGate(open) {
    set({ guidedGate: open });
    if (!open) markGuideSeen();
  },

  async ensureFaces() {
    const { snapshot, facesStatus } = get();
    if (!snapshot || facesStatus === 'loading' || facesStatus === 'ready' || facesStatus === 'none')
      return;
    set({ facesStatus: 'loading' });
    try {
      const faces = await detectFaces(snapshot.source.preview);
      set({ faces, facesStatus: faces.length > 0 ? 'ready' : 'none' });
      if (faces.length === 0)
        get().toast(
          'Không thấy khuôn mặt trong ảnh này. Da/trang điểm/nắn mặt cần mặt rõ; bạn vẫn chỉnh màu, filter và kéo tay (liquify) được.',
          'info',
        );
    } catch (error) {
      set({ faces: null, facesStatus: 'error' });
      get().toast(error instanceof Error ? error.message : 'Nhận diện mặt thất bại.', 'error');
    }
  },

  async ensurePose() {
    const { snapshot, poseStatus } = get();
    if (!snapshot || poseStatus === 'loading' || poseStatus === 'ready' || poseStatus === 'none')
      return;
    set({ poseStatus: 'loading' });
    try {
      const [pose, mask] = await Promise.all([
        detectPose(snapshot.source.preview),
        detectPersonMask(snapshot.source.preview).catch(() => null),
      ]);
      set({ pose, personMask: mask, poseStatus: pose ? 'ready' : 'none' });
      if (!pose)
        get().toast(
          'Không thấy dáng người rõ trong ảnh này. Kéo chân/thon người cần ảnh thấy thân người; bạn vẫn dùng cọ kéo tay ở mục Làm đẹp.',
          'info',
        );
    } catch (error) {
      set({ pose: null, poseStatus: 'error' });
      get().toast(error instanceof Error ? error.message : 'Nhận diện dáng thất bại.', 'error');
    }
  },
}));

/** Selector tiện ích: snapshot hiện tại hoặc ném lỗi (dùng trong editor). */
export function useSnapshot(): EditSnapshot {
  const snapshot = useEditorStore((s) => s.snapshot);
  if (!snapshot) throw new Error('Chưa mở ảnh nào.');
  return snapshot;
}
