import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import {
  BEAUTY_PRESETS,
  defaultAdjustments,
  defaultBodySettings,
  defaultPortraitSettings,
  deleteUserPreset,
  loadUserPresets,
  saveUserPreset,
  type BeautyPreset,
  type UserPreset,
} from '@photoditor-buddy/core';
import { useEditorStore, useSnapshot } from '../store/editorStore';
import type { EditSnapshot } from '../store/types';
import { Button } from '../components/common/Button';
import { PanelHeader, Hint } from '../components/common/Section';
import { hasEdits } from '../store/reset';

/** Map thông số preset tự tạo sang snapshot thật của editor. */
export function applyBeautyPreset(
  snapshot: EditSnapshot,
  preset: BeautyPreset,
): Partial<EditSnapshot> {
  const adj = { ...snapshot.adjustments } as Record<string, unknown>;
  for (const [k, v] of Object.entries(preset.adjustments)) {
    if (k in adj && typeof adj[k] === 'number') adj[k] = v;
  }
  const portrait = structuredClone(snapshot.portrait);
  portrait.skin.smooth = preset.skin.smooth;
  portrait.skin.whiten = Math.min(100, preset.skin.whiten + preset.skin.evenTone / 2);
  portrait.skin.teeth = preset.skin.teeth;
  portrait.skin.eyes = preset.skin.eyes;
  const reshapeMap: Record<string, keyof typeof portrait.reshape> = {
    faceSlim: 'faceSlim',
    jawSlim: 'jaw',
    chin: 'chin',
    noseSlim: 'noseWidth',
    forehead: 'forehead',
    lipFull: 'mouthSize',
  };
  for (const [k, v] of Object.entries(preset.reshape)) {
    const target = reshapeMap[k];
    if (target) portrait.reshape[target] = v;
  }
  for (const key of [
    'lipstick',
    'blush',
    'eyeshadow',
    'eyeliner',
    'eyebrows',
    'contacts',
  ] as const) {
    const layer = preset.makeup[key];
    if (layer) portrait.makeup[key] = { color: layer.color, opacity: layer.opacity };
  }
  const body = { ...snapshot.body };
  if (preset.body.waistSlim !== undefined) body.waistSlim = preset.body.waistSlim;
  if (preset.body.legLength !== undefined) body.legLength = preset.body.legLength;
  if (preset.body.shoulder !== undefined) body.shoulderShape = preset.body.shoulder;
  return {
    adjustments: adj as unknown as EditSnapshot['adjustments'],
    portrait,
    body,
    filter: null,
  };
}

/** Preset một chạm tự tạo + preset người dùng tự lưu (localStorage). */
export function PresetsPanel() {
  const snapshot = useSnapshot();
  const commit = useEditorStore((s) => s.commit);
  const ensureFaces = useEditorStore((s) => s.ensureFaces);
  const toast = useEditorStore((s) => s.toast);
  const [userPresets, setUserPresets] = useState<UserPreset[]>(() => loadUserPresets());
  const [name, setName] = useState('');

  useEffect(() => {
    void ensureFaces();
  }, [ensureFaces]);

  const apply = (preset: BeautyPreset): void => {
    commit(applyBeautyPreset(snapshot, preset));
    toast(`Đã áp preset “${preset.name}”. Kéo slider để chỉnh thêm theo ý bạn.`, 'success');
  };

  const saveCurrent = (): void => {
    const trimmed = name.trim();
    if (!trimmed) {
      toast('Đặt tên cho preset của bạn trước đã.', 'error');
      return;
    }
    const p = snapshot.portrait;
    const preset: BeautyPreset = {
      id: `user-${Date.now()}`,
      name: trimmed,
      description: 'Preset bạn tự lưu.',
      adjustments: {
        brightness: snapshot.adjustments.brightness,
        contrast: snapshot.adjustments.contrast,
        saturation: snapshot.adjustments.saturation,
        temperature: snapshot.adjustments.temperature,
      },
      skin: {
        smooth: p.skin.smooth,
        whiten: p.skin.whiten,
        evenTone: 0,
        glow: 0,
        rosy: 0,
        teeth: p.skin.teeth,
        eyes: p.skin.eyes,
      },
      reshape: { faceSlim: p.reshape.faceSlim, jawSlim: p.reshape.jaw, chin: p.reshape.chin },
      makeup: {
        lipstick: { ...p.makeup.lipstick },
        blush: { ...p.makeup.blush },
      },
      body: { waistSlim: snapshot.body.waistSlim, legLength: snapshot.body.legLength },
    };
    setUserPresets(saveUserPreset(preset));
    setName('');
    toast(`Đã lưu preset “${trimmed}” trên máy này.`, 'success');
  };

  const card = (preset: BeautyPreset, removable: boolean) => (
    <div key={preset.id} className="rounded-xl border border-border bg-surface p-3">
      <button type="button" className="w-full text-left" onClick={() => apply(preset)}>
        <div className="font-semibold text-sm">{preset.name}</div>
        <div className="text-xs text-muted mt-0.5">{preset.description}</div>
      </button>
      {removable && (
        <Button
          size="sm"
          variant="ghost"
          icon={<Trash2 size={12} />}
          onClick={() => {
            deleteUserPreset(preset.id);
            setUserPresets(loadUserPresets());
          }}
        >
          Xoá
        </Button>
      )}
    </div>
  );

  return (
    <div data-testid="presets-panel">
      <PanelHeader
        title="Preset một chạm"
        right={
          <Button
            size="sm"
            variant="ghost"
            data-testid="reset-preset"
            onClick={() => {
              if (!hasEdits(snapshot, snapshot.source)) {
                toast('Ảnh đang ở trạng thái gốc, chưa có preset nào để đặt lại.', 'info');
                return;
              }
              commit({
                adjustments: defaultAdjustments(),
                portrait: defaultPortraitSettings(),
                body: defaultBodySettings(),
                filter: null,
                userLut: null,
              });
              toast('Đã đặt lại preset về ảnh gốc.', 'success');
            }}
          >
            Đặt lại
          </Button>
        }
      />
      <div className="grid gap-2">{BEAUTY_PRESETS.map((p) => card(p, false))}</div>
      <h3 className="text-[11px] uppercase tracking-wider text-muted font-semibold mt-4 mb-2">
        Preset của bạn
      </h3>
      {userPresets.length === 0 ? (
        <Hint>Chưa có preset tự lưu. Chỉnh ưng ý rồi lưu lại để dùng cho ảnh sau.</Hint>
      ) : (
        <div className="grid gap-2">{userPresets.map((p) => card(p, true))}</div>
      )}
      <div className="flex gap-2 mt-3">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Tên preset của bạn"
          className="flex-1 min-w-0 rounded-lg border border-border bg-bg px-3 py-2 text-sm"
        />
        <Button size="sm" icon={<Plus size={14} />} onClick={saveCurrent}>
          Lưu
        </Button>
      </div>
      <Hint>
        Preset mặc định “Tự nhiên” cố ý nhẹ (≤0,35) để giữ nét thật. Mọi preset đều là thông số
        chỉnh sửa, áp xong vẫn kéo slider sửa tiếp được.
      </Hint>
    </div>
  );
}
