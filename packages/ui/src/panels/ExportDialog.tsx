import { useState } from 'react';
import { Download, Layers, Share2 } from 'lucide-react';
import { downloadBlob, fitWithin, type ExportFormat } from '@photoditor-buddy/core';
import { useEditorStore } from '../store/editorStore';
import { exportSnapshot } from '../engine/exportImage';
import { Modal } from '../components/common/Modal';
import { Button } from '../components/common/Button';
import { Chip, ChipRow } from '../components/common/Chip';
import { Slider } from '../components/common/Slider';
import { Section, Hint } from '../components/common/Section';

const SIZES: { id: number | 'original'; label: string }[] = [
  { id: 'original', label: 'Gốc' },
  { id: 3840, label: '4K' },
  { id: 2048, label: '2K' },
  { id: 1920, label: '1080p' },
  { id: 1280, label: '720p' },
];

/** Lưu ảnh: định dạng, chất lượng, kích thước, tên file, chia sẻ. Không watermark. */
export function ExportDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;
  return <ExportForm onClose={onClose} />;
}

function ExportForm({ onClose }: { onClose: () => void }) {
  const snapshot = useEditorStore((s) => s.snapshot);
  const faces = useEditorStore((s) => s.faces);
  const pose = useEditorStore((s) => s.pose);
  const personMask = useEditorStore((s) => s.personMask);
  const setBusy = useEditorStore((s) => s.setBusy);
  const toast = useEditorStore((s) => s.toast);
  const saveLookTemplate = useEditorStore((s) => s.saveLookTemplate);
  const setScreen = useEditorStore((s) => s.setScreen);
  const hasTransparency = snapshot?.source.mimeType === 'image/png';
  const [format, setFormat] = useState<ExportFormat>(hasTransparency ? 'image/png' : 'image/jpeg');
  const [quality, setQuality] = useState(95);
  const [maxEdge, setMaxEdge] = useState<number | 'original'>('original');
  const [name, setName] = useState(() => {
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    return `mewobeauty-${stamp}`;
  });
  if (!snapshot) return null;
  const full = snapshot.source.full;
  const outSize =
    maxEdge === 'original'
      ? { width: full.width, height: full.height }
      : fitWithin(full.width, full.height, maxEdge);
  const ext = format === 'image/png' ? 'png' : format === 'image/jpeg' ? 'jpg' : 'webp';

  const render = async () => {
    setBusy({ message: 'Đang xuất ảnh đầy đủ…' });
    try {
      return await exportSnapshot(
        snapshot,
        faces,
        { format, quality: quality / 100, maxEdge },
        pose,
        personMask,
      );
    } finally {
      setBusy(null);
    }
  };

  const doExport = async (): Promise<void> => {
    try {
      const result = await render();
      const fileName = `${name.trim() || 'mewobeauty'}.${ext}`;
      downloadBlob(result.blob, fileName);
      toast(`Đã lưu ${fileName} (${result.width}×${result.height}).`, 'success');
      onClose();
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Lưu ảnh thất bại.', 'error');
    }
  };

  const doShare = async (): Promise<void> => {
    try {
      const result = await render();
      const fileName = `${name.trim() || 'mewobeauty'}.${ext}`;
      const file = new File([result.blob], fileName, { type: format });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: 'MewoBeauty' });
        onClose();
      } else {
        downloadBlob(result.blob, fileName);
        toast('Trình duyệt chưa hỗ trợ chia sẻ file, MewoBeauty đã tải ảnh về thay thế.', 'info');
        onClose();
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      toast(error instanceof Error ? error.message : 'Chia sẻ thất bại.', 'error');
    }
  };

  return (
    <Modal
      open
      title="Lưu ảnh"
      onClose={onClose}
      footer={
        <>
          <Button
            variant="ghost"
            icon={<Layers size={16} />}
            onClick={() => {
              saveLookTemplate();
              onClose();
              setScreen('batch');
            }}
            title="Áp chỉnh sửa này cho nhiều ảnh"
          >
            Hàng loạt…
          </Button>
          <Button variant="ghost" icon={<Share2 size={16} />} onClick={() => void doShare()}>
            Chia sẻ
          </Button>
          <Button
            variant="primary"
            icon={<Download size={16} />}
            onClick={() => void doExport()}
            data-testid="export-confirm"
          >
            Lưu ảnh
          </Button>
        </>
      }
    >
      <Section title="Định dạng">
        <ChipRow>
          {(
            [
              ['image/jpeg', 'JPG'],
              ['image/png', 'PNG'],
              ['image/webp', 'WebP'],
            ] as [ExportFormat, string][]
          ).map(([id, label]) => (
            <Chip
              key={id}
              active={format === id}
              onClick={() => setFormat(id)}
              data-testid={`format-${label}`}
            >
              {label}
            </Chip>
          ))}
        </ChipRow>
        <Hint>
          {format === 'image/png'
            ? 'PNG giữ nền trong suốt và chất lượng tối đa; file lớn hơn.'
            : format === 'image/jpeg'
              ? 'JPG nhẹ nhất cho ảnh chụp, mở được ở mọi nơi.'
              : 'WebP nhẹ mà nét; trình duyệt hiện đại đều hỗ trợ.'}
        </Hint>
      </Section>
      {format !== 'image/png' && (
        <Slider
          label="Chất lượng"
          min={40}
          max={100}
          defaultValue={95}
          value={quality}
          onChange={setQuality}
          format={(v) => `${v}%`}
        />
      )}
      <Section title="Kích thước">
        <ChipRow>
          {SIZES.map((s) => (
            <Chip key={String(s.id)} active={maxEdge === s.id} onClick={() => setMaxEdge(s.id)}>
              {s.label}
            </Chip>
          ))}
        </ChipRow>
        <Hint>
          Ảnh xuất: {outSize.width} × {outSize.height} px. Không watermark.
        </Hint>
      </Section>
      <Section title="Tên file">
        <div className="flex items-center gap-1">
          <input
            className="flex-1 bg-surface-2 border border-border rounded-xl px-3 h-10 text-sm focus:outline-none focus:border-accent"
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-label="Tên file"
          />
          <span className="text-muted text-sm">.{ext}</span>
        </div>
      </Section>
    </Modal>
  );
}
