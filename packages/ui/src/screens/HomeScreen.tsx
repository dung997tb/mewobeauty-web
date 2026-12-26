import { useEffect, useRef, useState } from 'react';
import { Grid2x2, History, ImagePlus, Images, Settings, Wand2 } from 'lucide-react';
import { hasDraft } from '@photoditor-buddy/core';
import { useEditorStore } from '../store/editorStore';
import { createSampleImage } from '../engine/sampleImage';
import { Button } from '../components/common/Button';

const HIGHLIGHTS: { title: string; text: string }[] = [
  { title: 'Preset một chạm', text: '9 preset tự tạo, mặc định Tự nhiên nhẹ nhàng giữ nét thật.' },
  {
    title: 'Da, mặt, trang điểm',
    text: 'Mịn da giữ texture, nắn mặt, son/má/mắt — nhận diện ngay trên máy.',
  },
  {
    title: 'Dáng người',
    text: 'Kéo chân, thon eo/người, hông, tay, vai theo dáng thật trong ảnh.',
  },
  { title: '200+ bộ lọc màu', text: 'Phim, Hàn, Nhật, điện ảnh… mỗi bộ lọc chỉnh được cường độ.' },
  {
    title: 'Photobooth & ghép ảnh',
    text: 'Khung photobooth tự thiết kế, ghép lưới 1–9 ảnh, xuất in được.',
  },
  {
    title: 'Miễn phí & riêng tư',
    text: 'Không tài khoản, không quảng cáo, không watermark, ảnh không tải lên đâu cả.',
  },
];

/** Trang chủ: mở ảnh, ảnh mẫu tự vẽ, chỉnh tiếp bản nháp, photobooth/ghép, hàng loạt. */
export function HomeScreen() {
  const openFile = useEditorStore((s) => s.openFile);
  const openCanvas = useEditorStore((s) => s.openCanvas);
  const setScreen = useEditorStore((s) => s.setScreen);
  const setSettingsOpen = useEditorStore((s) => s.setSettingsOpen);
  const restoreDraft = useEditorStore((s) => s.restoreDraft);
  const fileRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [draftExists, setDraftExists] = useState(false);

  useEffect(() => {
    void hasDraft()
      .then(setDraftExists)
      .catch(() => setDraftExists(false));
    const onPaste = (e: ClipboardEvent): void => {
      const file = Array.from(e.clipboardData?.files ?? []).find((f) =>
        f.type.startsWith('image/'),
      );
      if (file) void openFile(file, file.name || 'anh-dan.png');
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [openFile]);

  const onDrop = (e: React.DragEvent): void => {
    e.preventDefault();
    setDragging(false);
    const file = Array.from(e.dataTransfer.files).find((f) => f.type.startsWith('image/'));
    if (file) void openFile(file);
  };

  return (
    <div
      className={`h-full overflow-y-auto ${dragging ? 'bg-accent/10' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
      data-testid="home"
    >
      <input
        ref={fileRef}
        type="file"
        accept="image/*,.heic,.heif"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void openFile(f);
          e.target.value = '';
        }}
        data-testid="open-file-input"
      />
      <div className="max-w-3xl mx-auto px-5 py-10 sm:py-16">
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-2">
            <span className="h-9 w-9 rounded-xl bg-accent text-accent-contrast flex items-center justify-center font-black">
              M
            </span>
            <span className="font-semibold text-lg">MewoBeauty</span>
          </div>
          <Button
            variant="ghost"
            size="sm"
            icon={<Settings size={16} />}
            onClick={() => setSettingsOpen(true)}
            data-testid="home-settings"
          >
            Cài đặt
          </Button>
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold leading-tight mb-2">
          Chỉnh ảnh làm đẹp miễn phí, ngay trên máy của bạn.
        </h1>
        <p className="text-muted mb-8 max-w-xl">
          Không cài đặt, không tài khoản, không tải ảnh lên máy chủ. Da, mặt, dáng người, kéo chân,
          filter và photobooth — xử lý 100% trong trình duyệt.
        </p>
        <div className="grid sm:grid-cols-2 gap-3 mb-10">
          <button
            type="button"
            data-testid="open-photo"
            className="rounded-2xl border-2 border-dashed border-border hover:border-accent bg-surface p-6 text-left transition"
            onClick={() => fileRef.current?.click()}
          >
            <ImagePlus className="text-accent mb-2" />
            <div className="font-semibold">Mở ảnh</div>
            <div className="text-xs text-muted">Chạm để chọn, kéo thả, hoặc dán ảnh vào trang.</div>
          </button>
          {draftExists && (
            <button
              type="button"
              data-testid="restore-draft"
              className="rounded-2xl border border-accent bg-surface p-6 text-left transition"
              onClick={() => void restoreDraft()}
            >
              <History className="text-accent mb-2" />
              <div className="font-semibold">Chỉnh tiếp ảnh lần trước</div>
              <div className="text-xs text-muted">Bản nháp lưu trên máy này, chưa gửi đi đâu.</div>
            </button>
          )}
          <button
            type="button"
            data-testid="open-sample"
            className="rounded-2xl border border-border hover:border-accent bg-surface p-6 text-left transition"
            onClick={() => openCanvas(createSampleImage(), 'anh-mau.jpg', 'image/jpeg')}
          >
            <Wand2 className="text-accent mb-2" />
            <div className="font-semibold">Thử ảnh mẫu</div>
            <div className="text-xs text-muted">
              Ảnh mẫu tự vẽ sẵn, thử mọi công cụ không cần ảnh thật.
            </div>
          </button>
          <button
            type="button"
            data-testid="open-collage"
            className="rounded-2xl border border-border hover:border-accent bg-surface p-6 text-left transition"
            onClick={() => setScreen('collage')}
          >
            <Grid2x2 className="text-accent mb-2" />
            <div className="font-semibold">Photobooth & ghép ảnh</div>
            <div className="text-xs text-muted">Khung photobooth, ghép lưới, nối ảnh dài.</div>
          </button>
          <button
            type="button"
            data-testid="open-batch"
            className="rounded-2xl border border-border hover:border-accent bg-surface p-6 text-left transition"
            onClick={() => setScreen('batch')}
          >
            <Images className="text-accent mb-2" />
            <div className="font-semibold">Chỉnh hàng loạt</div>
            <div className="text-xs text-muted">Áp một bộ lọc cho nhiều ảnh, tải về dạng ZIP.</div>
          </button>
        </div>
        <h2 className="text-sm uppercase tracking-wider text-muted font-semibold mb-3">
          Có gì bên trong
        </h2>
        <div className="grid sm:grid-cols-2 gap-2">
          {HIGHLIGHTS.map((h) => (
            <div key={h.title} className="rounded-xl bg-surface border border-border p-3">
              <div className="font-semibold text-sm">{h.title}</div>
              <div className="text-xs text-muted mt-0.5">{h.text}</div>
            </div>
          ))}
        </div>
        <p className="text-[11px] text-muted mt-8">
          Mã nguồn mở, miễn phí vĩnh viễn. Ảnh của bạn không rời khỏi máy này.
        </p>
      </div>
    </div>
  );
}
