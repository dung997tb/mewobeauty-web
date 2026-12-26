import { ChevronLeft, Download, Eye, Redo2, RotateCcw, Settings, Undo2 } from 'lucide-react';
import { useEditorStore } from '../../store/editorStore';
import { hasEdits } from '../../store/reset';
import { IconButton } from '../common/IconButton';
import { Button } from '../common/Button';

interface TopBarProps {
  onExport: () => void;
  onOpenSettings: () => void;
}

/** Editor header: back, undo/redo, compare (press and hold), reset, settings, export. */
export function TopBar({ onExport, onOpenSettings }: TopBarProps) {
  const canUndo = useEditorStore((s) => s.canUndo);
  const canRedo = useEditorStore((s) => s.canRedo);
  const undo = useEditorStore((s) => s.undo);
  const redo = useEditorStore((s) => s.redo);
  const resetEdits = useEditorStore((s) => s.resetEdits);
  const snapshot = useEditorStore((s) => s.snapshot);
  const originalSource = useEditorStore((s) => s.originalSource);
  const edited = snapshot ? hasEdits(snapshot, originalSource) : false;
  const setCompare = useEditorStore((s) => s.setCompare);
  const goHome = useEditorStore((s) => s.goHome);
  const fileName = useEditorStore((s) => s.snapshot?.source.fileName ?? '');
  return (
    <header
      className="h-11 shrink-0 flex items-center gap-0.5 px-1.5 border-b border-border bg-surface"
      data-testid="topbar"
    >
      <IconButton
        label="Về trang chủ"
        icon={<ChevronLeft size={20} />}
        onClick={() => {
          if (
            window.confirm(
              'Rời ảnh này? Bản nháp đã lưu trên máy, bạn chỉnh tiếp được ở trang chủ.',
            )
          )
            goHome();
        }}
      />
      <div className="hidden sm:block text-xs text-muted truncate max-w-[160px]" title={fileName}>
        {fileName}
      </div>
      <div className="flex-1" />
      <IconButton
        label="Hoàn tác"
        icon={<Undo2 size={18} />}
        onClick={undo}
        disabled={!canUndo}
        data-testid="undo"
      />
      <IconButton
        label="Làm lại"
        icon={<Redo2 size={18} />}
        onClick={redo}
        disabled={!canRedo}
        data-testid="redo"
      />
      <IconButton
        label="Giữ để so với ảnh gốc"
        icon={<Eye size={18} />}
        onPointerDown={() => setCompare(true)}
        onPointerUp={() => setCompare(false)}
        onPointerLeave={() => setCompare(false)}
        onKeyDown={(e) => {
          if (e.key === ' ' || e.key === 'Enter') setCompare(true);
        }}
        onKeyUp={() => setCompare(false)}
        data-testid="compare"
      />
      <IconButton
        label="Đặt lại về ảnh gốc"
        icon={<RotateCcw size={18} />}
        onClick={() => {
          // Luôn phản hồi: chưa chỉnh gì thì toast báo đang ở ảnh gốc,
          // không disabled im lặng như trước (Dũng báo "không phản hồi").
          if (!edited) resetEdits();
          else if (window.confirm('Xoá mọi chỉnh sửa và bắt đầu lại từ ảnh gốc?')) resetEdits();
        }}
        data-testid="reset-edits"
      />
      <IconButton
        label="Cài đặt"
        icon={<Settings size={18} />}
        onClick={onOpenSettings}
        data-testid="open-settings"
      />
      <Button
        variant="primary"
        size="sm"
        icon={<Download size={16} />}
        onClick={onExport}
        className="ml-1 shrink-0"
        data-testid="export-button"
      >
        Lưu ảnh
      </Button>
    </header>
  );
}
