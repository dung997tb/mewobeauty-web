import { useEffect } from 'react';
import { useEditorStore } from './store/editorStore';
import { EditorShell } from './components/editor/EditorShell';
import { HomeScreen } from './screens/HomeScreen';
import { CollageScreen } from './screens/CollageScreen';
import { BatchScreen } from './screens/BatchScreen';
import { Toasts } from './components/common/Toasts';
import { BusyOverlay } from './components/common/BusyOverlay';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { SettingsDialog } from './panels/SettingsDialog';

/** Toàn bộ ứng dụng MewoBeauty. */
export function PhotoEditor() {
  const screen = useEditorStore((s) => s.screen);
  const settingsOpen = useEditorStore((s) => s.settingsOpen);
  const setSettingsOpen = useEditorStore((s) => s.setSettingsOpen);
  useKeyboardShortcuts();
  return (
    <div className="h-full w-full bg-bg text-text overflow-hidden" data-testid="mewobeauty">
      <ErrorBoundary>
        {screen === 'home' && <HomeScreen />}
        {screen === 'editor' && <EditorShell />}
        {screen === 'collage' && <CollageScreen />}
        {screen === 'batch' && <BatchScreen />}
      </ErrorBoundary>
      {screen !== 'editor' && (
        <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      )}
      <Toasts />
      <BusyOverlay />
    </div>
  );
}

/** Ctrl/Cmd+Z hoàn tác, Shift+Ctrl/Cmd+Z làm lại, Delete xoá lớp, Escape đóng công cụ. */
function useKeyboardShortcuts(): void {
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      )
        return;
      const s = useEditorStore.getState();
      if (s.screen !== 'editor') return;
      const meta = e.metaKey || e.ctrlKey;
      if (meta && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) s.redo();
        else s.undo();
      } else if ((e.key === 'Xoá' || e.key === 'Backspace') && s.selectedLayerId) {
        e.preventDefault();
        s.removeLayer(s.selectedLayerId);
      } else if (e.key === 'Escape') {
        s.setTool(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
