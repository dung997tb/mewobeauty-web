import type {
  Adjustments,
  BodySettings,
  EffectSettings,
  FaceLandmarks,
  Lut3D,
  OverlayLayer,
  PersonMask,
  PortraitSettings,
  PoseLandmarks,
} from '@photoditor-buddy/core';

/** Công cụ trên thanh công cụ. */
export type ToolId =
  | 'presets'
  | 'adjust'
  | 'filters'
  | 'crop'
  | 'effects'
  | 'beauty'
  | 'body'
  | 'text'
  | 'stickers'
  | 'frames'
  | 'doodle'
  | 'mosaic'
  | 'watermark'
  | 'layers';

/** Màn hình cấp cao nhất. */
export type Screen = 'home' | 'editor' | 'collage' | 'batch';

/** Ảnh đang chỉnh: bản đầy đủ để xuất + bản preview giới hạn 1600px. */
export interface SourceImage {
  full: HTMLCanvasElement;
  preview: HTMLCanvasElement;
  fileName: string;
  mimeType: string;
}

/** Filter đang dùng + cường độ 0..100. */
export interface ActiveFilter {
  id: string;
  intensity: number;
}

/** Một trạng thái chỉnh sửa có undo. Bất biến: mỗi thay đổi tạo object mới. */
export interface EditSnapshot {
  source: SourceImage;
  adjustments: Adjustments;
  filter: ActiveFilter | null;
  effect: EffectSettings | null;
  overlays: OverlayLayer[];
  portrait: PortraitSettings;
  body: BodySettings;
  userLut: Lut3D | null;
}

export interface Toast {
  id: number;
  kind: 'info' | 'success' | 'error';
  message: string;
}

export interface BusyState {
  message: string;
  progress?: number;
  cancel?: () => void;
}

export type DetectStatus = 'idle' | 'loading' | 'ready' | 'none' | 'error';

/** Toàn bộ dữ liệu editor; actions ở editorStore.ts. */
export interface EditorData {
  screen: Screen;
  activeTool: ToolId | null;
  /** Panel công cụ mobile đang thu gọn để preview nở hết màn hình. */
  panelCollapsed: boolean;
  snapshot: EditSnapshot | null;
  /** Source lúc mới mở ảnh — đích của Đặt lại về ảnh gốc (kể cả sau cắt/xoá phông). */
  originalSource: SourceImage | null;
  canUndo: boolean;
  canRedo: boolean;
  selectedLayerId: string | null;
  faces: FaceLandmarks[] | null;
  facesStatus: DetectStatus;
  pose: PoseLandmarks | null;
  poseStatus: DetectStatus;
  personMask: PersonMask | null;
  compare: boolean;
  busy: BusyState | null;
  toasts: Toast[];
  settingsOpen: boolean;
  /** Bước dẫn từng bước hiện tại (null = tự chỉnh). */
  guidedStep: number | null;
  /** Đang hiện cổng chọn dẫn từng bước / tự chỉnh. */
  guidedGate: boolean;
  lookTemplate: Pick<EditSnapshot, 'adjustments' | 'filter' | 'effect'> | null;
}
