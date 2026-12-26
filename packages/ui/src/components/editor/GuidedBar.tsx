import { useEditorStore } from '../../store/editorStore';
import type { ToolId } from '../../store/types';
import { Button } from '../common/Button';

/** Các bước dẫn từng bước cho người mới. */
export const GUIDED_STEPS: { title: string; hint: string; tool: ToolId | null }[] = [
  {
    title: 'Chọn preset',
    hint: 'Chạm một preset để đẹp nhanh, mặc định Tự nhiên là nhẹ nhất.',
    tool: 'presets',
  },
  {
    title: 'Da & mặt',
    hint: 'Kéo nhẹ slider da/mặt/trang điểm. Ít thôi là đẹp tự nhiên.',
    tool: 'beauty',
  },
  {
    title: 'Dáng người',
    hint: 'Kéo chân, thon eo/người nếu ảnh thấy dáng. Không thấy dáng thì bỏ qua.',
    tool: 'body',
  },
  { title: 'Màu sắc', hint: 'Thêm bộ lọc hoặc chỉnh sáng/màu theo ý bạn.', tool: 'filters' },
  { title: 'Lưu ảnh', hint: 'Bấm Lưu ảnh ở góc trên để tải về hoặc chia sẻ.', tool: null },
];

/** Thanh dẫn từng bước + cổng chọn dẫn/tự chỉnh cho lần mở đầu. */
export function GuidedBar() {
  const guidedStep = useEditorStore((s) => s.guidedStep);
  const guidedGate = useEditorStore((s) => s.guidedGate);
  const setGuidedStep = useEditorStore((s) => s.setGuidedStep);
  const setGuidedGate = useEditorStore((s) => s.setGuidedGate);
  const setTool = useEditorStore((s) => s.setTool);

  if (guidedGate) {
    return (
      <div
        className="shrink-0 border-b border-border bg-surface px-4 py-3"
        data-testid="guided-gate"
      >
        <div className="font-semibold text-sm mb-1">Bạn muốn chỉnh theo cách nào?</div>
        <div className="text-xs text-muted mb-2">
          Dẫn từng bước hợp với người mới; tự chỉnh mở toàn bộ công cụ ngay.
        </div>
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="primary"
            onClick={() => {
              setGuidedGate(false);
              setGuidedStep(0);
              setTool(GUIDED_STEPS[0]!.tool);
            }}
          >
            Dẫn từng bước
          </Button>
          <Button
            size="sm"
            onClick={() => {
              setGuidedGate(false);
              setGuidedStep(null);
            }}
          >
            Tự chỉnh
          </Button>
        </div>
      </div>
    );
  }
  if (guidedStep === null) return null;
  const step = GUIDED_STEPS[guidedStep]!;
  const go = (next: number | null): void => {
    setGuidedStep(next);
    if (next !== null) setTool(GUIDED_STEPS[next]!.tool);
  };
  return (
    <div
      className="shrink-0 border-b border-border bg-surface px-3 py-1.5"
      data-testid="guided-bar"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="font-semibold text-sm">
            Bước {guidedStep + 1}/{GUIDED_STEPS.length}: {step.title}
          </div>
          <div className="hidden min-[420px]:block text-xs text-muted truncate">{step.hint}</div>
        </div>
        <div className="flex gap-1 shrink-0">
          {guidedStep > 0 && (
            <Button size="sm" variant="ghost" onClick={() => go(guidedStep - 1)}>
              Trước
            </Button>
          )}
          {guidedStep < GUIDED_STEPS.length - 1 ? (
            <Button size="sm" variant="primary" onClick={() => go(guidedStep + 1)}>
              Tiếp
            </Button>
          ) : (
            <Button size="sm" variant="primary" onClick={() => go(null)}>
              Xong
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={() => go(null)}>
            Thoát
          </Button>
        </div>
      </div>
    </div>
  );
}
