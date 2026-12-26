import { useEffect } from 'react';
import { Loader2, RefreshCw, Scissors } from 'lucide-react';
import {
  BODY_DEFINITIONS,
  assessPose,
  defaultBodySettings,
  detectPersonMask,
  type BodySettings,
} from '@photoditor-buddy/core';
import { useEditorStore, useSnapshot } from '../store/editorStore';
import { isDefaultBody } from '../store/reset';
import { Button } from '../components/common/Button';
import { Slider } from '../components/common/Slider';
import { PanelHeader, Hint } from '../components/common/Section';

/**
 * Dáng người kiểu Xingtu: kéo chân, thon eo/người, hông, tay, vai bằng slider
 * tự động theo pose (MediaPipe Pose + mask bảo vệ nền, chạy tại máy).
 * Thiếu vùng dáng nào thì slider đó bị chặn kèm lý do tiếng Việt.
 */
export function BodyPanel() {
  const snapshot = useSnapshot();
  const pose = useEditorStore((s) => s.pose);
  const poseStatus = useEditorStore((s) => s.poseStatus);
  const ensurePose = useEditorStore((s) => s.ensurePose);
  const updateLive = useEditorStore((s) => s.updateLive);
  const commit = useEditorStore((s) => s.commit);
  const commitSource = useEditorStore((s) => s.commitSource);
  const toast = useEditorStore((s) => s.toast);
  const setBusy = useEditorStore((s) => s.setBusy);
  const setTool = useEditorStore((s) => s.setTool);
  const body = snapshot.body;

  useEffect(() => {
    void ensurePose();
  }, [ensurePose]);

  const patch = (key: keyof BodySettings, value: number, live: boolean): void => {
    const next = { ...body, [key]: value };
    if (live) updateLive({ body: next });
    else commit({ body: next });
  };

  const assess = assessPose(pose);
  const enabled: Record<keyof BodySettings, boolean> = {
    legLength: assess.hasLegs,
    waistSlim: assess.hasWaist,
    hipShape: assess.hasHips,
    armSlim: assess.hasArms,
    shoulderShape: assess.hasShoulders,
    overallSlim: assess.hasWaist || assess.hasHips,
  };

  /** Xoá phông tại máy: mask người -> ảnh nền trong suốt (PNG). */
  const removeBackground = async (): Promise<void> => {
    setBusy({ message: 'Đang tách người khỏi nền…' });
    try {
      const mask = await detectPersonMask(snapshot.source.full);
      if (!mask) {
        toast('Không tách được người khỏi nền trong ảnh này. Thử ảnh rõ người hơn.', 'error');
        return;
      }
      const { full } = snapshot.source;
      const canvas = document.createElement('canvas');
      canvas.width = full.width;
      canvas.height = full.height;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(full, 0, 0);
      const img = ctx.getImageData(0, 0, full.width, full.height);
      for (let y = 0; y < full.height; y++) {
        const my = Math.min(mask.height - 1, Math.floor((y / full.height) * mask.height));
        for (let x = 0; x < full.width; x++) {
          const mx = Math.min(mask.width - 1, Math.floor((x / full.width) * mask.width));
          const a = mask.data[my * mask.width + mx]!;
          img.data[(y * full.width + x) * 4 + 3] = Math.round(Math.min(1, Math.max(0, a)) * 255);
        }
      }
      ctx.putImageData(img, 0, 0);
      commitSource(canvas, { mimeType: 'image/png', keepOverlays: true });
      toast('Đã xoá phông. Lưu dạng PNG để giữ nền trong suốt.', 'success');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Xoá phông thất bại.', 'error');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div data-testid="body-panel">
      <PanelHeader
        title="Dáng người"
        right={
          <Button
            size="sm"
            variant="ghost"
            data-testid="reset-body"
            onClick={() => {
              if (isDefaultBody(snapshot)) {
                toast('Dáng người đang ở mặc định, chưa có gì để đặt lại.', 'info');
                return;
              }
              commit({ body: defaultBodySettings() });
              toast('Đã đặt lại dáng người về mặc định.', 'success');
            }}
          >
            Đặt lại
          </Button>
        }
      />
      {poseStatus === 'loading' && (
        <div className="flex items-center gap-2 text-xs text-muted py-2">
          <Loader2 size={14} className="animate-spin" /> Đang nhận diện dáng người (lần đầu tải
          model khoảng 6 MB từ chính trang này)…
        </div>
      )}
      {(poseStatus === 'none' || poseStatus === 'error') && (
        <div className="text-xs text-muted py-2 flex items-center justify-between gap-2">
          <span>
            {poseStatus === 'none'
              ? 'Không thấy dáng người rõ. Kéo chân/thon người cần ảnh thấy thân người.'
              : 'Nhận diện dáng thất bại.'}
          </span>
          <Button size="sm" variant="primary" onClick={() => setTool('beauty')}>
            Sang Làm đẹp
          </Button>
          <Button
            size="sm"
            icon={<RefreshCw size={12} />}
            onClick={() => {
              useEditorStore.setState({ poseStatus: 'idle' });
              void ensurePose();
            }}
          >
            Thử lại
          </Button>
        </div>
      )}
      {poseStatus === 'ready' && assess.reason && (
        <div className="text-[11px] text-muted mb-1 line-clamp-2">{assess.reason}</div>
      )}
      {BODY_DEFINITIONS.filter((d) => enabled[d.key]).map((d) => (
        <Slider
          key={d.key}
          label={d.label}
          description={d.description}
          min={d.min}
          max={d.max}
          value={body[d.key]}
          onChange={(v) => patch(d.key, v, true)}
          onCommit={(v) => patch(d.key, v, false)}
        />
      ))}
      {poseStatus === 'ready' && BODY_DEFINITIONS.some((d) => !enabled[d.key]) && (
        <div className="mt-1 rounded-lg bg-surface-2 px-2.5 py-2">
          <div className="text-[11px] text-muted">
            Chưa dùng được:{' '}
            {BODY_DEFINITIONS.filter((d) => !enabled[d.key])
              .map((d) => d.label.toLowerCase())
              .join(', ')}{' '}
            — ảnh chưa thấy rõ vùng này. Ảnh toàn thân sẽ mở đủ.
          </div>
          <div className="flex gap-2 mt-1.5">
            <Button size="sm" variant="primary" onClick={() => setTool('beauty')}>
              Sang Làm đẹp
            </Button>
            <Button size="sm" onClick={() => setTool('presets')}>
              Sang Preset
            </Button>
          </div>
        </div>
      )}
      <div className="mt-2">
        <Button size="sm" icon={<Scissors size={14} />} onClick={() => void removeBackground()}>
          Xoá phông (nền trong suốt)
        </Button>
      </div>
      <Hint>
        Kéo nhẹ tay thôi: mặc định MewoBeauty giữ mức tự nhiên, trần kéo chân +12% và nền được bảo
        vệ để đường thẳng không cong. Mọi xử lý chạy trên máy của bạn.
      </Hint>
    </div>
  );
}
