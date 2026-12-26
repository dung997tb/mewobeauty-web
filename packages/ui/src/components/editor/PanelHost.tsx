import { lazy, Suspense, useRef, type ReactNode } from 'react';
import { ChevronDown, ChevronUp, X } from 'lucide-react';
import { TOOLS } from '../../tools';
import { useEditorStore } from '../../store/editorStore';
import { useIsDesktop } from '../../hooks/useMediaQuery';
import { ErrorBoundary } from '../common/ErrorBoundary';
import type { ToolId } from '../../store/types';

const panels: Record<ToolId, React.LazyExoticComponent<() => ReactNode>> = {
  adjust: lazy(() => import('../../panels/AdjustPanel').then((m) => ({ default: m.AdjustPanel }))),
  filters: lazy(() =>
    import('../../panels/FiltersPanel').then((m) => ({ default: m.FiltersPanel })),
  ),
  crop: lazy(() => import('../../panels/CropPanel').then((m) => ({ default: m.CropPanel }))),
  effects: lazy(() =>
    import('../../panels/EffectsPanel').then((m) => ({ default: m.EffectsPanel })),
  ),
  beauty: lazy(() => import('../../panels/BeautyPanel').then((m) => ({ default: m.BeautyPanel }))),
  presets: lazy(() =>
    import('../../panels/PresetsPanel').then((m) => ({ default: m.PresetsPanel })),
  ),
  body: lazy(() => import('../../panels/BodyPanel').then((m) => ({ default: m.BodyPanel }))),
  text: lazy(() => import('../../panels/TextPanel').then((m) => ({ default: m.TextPanel }))),
  stickers: lazy(() =>
    import('../../panels/StickersPanel').then((m) => ({ default: m.StickersPanel })),
  ),
  frames: lazy(() => import('../../panels/FramesPanel').then((m) => ({ default: m.FramesPanel }))),
  doodle: lazy(() => import('../../panels/DoodlePanel').then((m) => ({ default: m.DoodlePanel }))),
  mosaic: lazy(() => import('../../panels/MosaicPanel').then((m) => ({ default: m.MosaicPanel }))),
  watermark: lazy(() =>
    import('../../panels/WatermarkPanel').then((m) => ({ default: m.WatermarkPanel })),
  ),
  layers: lazy(() => import('../../panels/LayersPanel').then((m) => ({ default: m.LayersPanel }))),
};

/** Hosts the active tool's panel: a right sidebar on desktop, a collapsible bottom sheet on phones. */
export function PanelHost() {
  const activeTool = useEditorStore((s) => s.activeTool);
  const setTool = useEditorStore((s) => s.setTool);
  const collapsed = useEditorStore((s) => s.panelCollapsed);
  const setCollapsed = useEditorStore((s) => s.setPanelCollapsed);
  const desktop = useIsDesktop();
  const dragStartY = useRef<number | null>(null);
  if (!activeTool) return null;
  const Panel = panels[activeTool];
  const label = TOOLS.find((t) => t.id === activeTool)?.label ?? '';
  if (desktop) {
    return (
      <aside
        className="w-[340px] shrink-0 border-l border-border bg-surface flex flex-col min-h-0"
        data-testid={`panel-${activeTool}`}
      >
        <div className="flex-1 min-h-0 overflow-y-auto px-3 pb-3 pt-1">
          <ErrorBoundary>
            <Suspense fallback={<div className="text-xs text-muted p-3">Đang tải…</div>}>
              <Panel />
            </Suspense>
          </ErrorBoundary>
        </div>
      </aside>
    );
  }
  return (
    <aside
      className="relative shrink-0 border-t border-border bg-surface flex flex-col transition-[max-height] duration-200"
      style={{ maxHeight: collapsed ? 40 : '36dvh' }}
      data-testid={`panel-${activeTool}`}
      data-collapsed={collapsed || undefined}
    >
      <div
        className="shrink-0 h-10 flex items-center gap-2 px-3 cursor-pointer select-none touch-none"
        role="button"
        aria-expanded={!collapsed}
        aria-label={collapsed ? `Mở panel ${label}` : `Thu gọn panel ${label}`}
        data-testid="panel-handle"
        onPointerDown={(e) => {
          dragStartY.current = e.clientY;
        }}
        onPointerUp={(e) => {
          const start = dragStartY.current;
          dragStartY.current = null;
          if (start === null) return;
          const dy = e.clientY - start;
          if (dy > 24) setCollapsed(true);
          else if (dy < -24) setCollapsed(false);
          else setCollapsed(!collapsed);
        }}
      >
        <span className="mx-auto absolute left-1/2 top-1.5 h-1 w-10 -translate-x-1/2 rounded-full bg-border" />
        <span className="text-[13px] font-semibold pt-1">{label}</span>
        <span className="flex-1" />
        {collapsed ? (
          <ChevronUp size={16} className="text-muted" />
        ) : (
          <ChevronDown size={16} className="text-muted" />
        )}
        <button
          type="button"
          aria-label="Đóng panel"
          className="h-7 w-7 inline-flex items-center justify-center rounded text-muted hover:text-text"
          onPointerDown={(e) => e.stopPropagation()}
          onPointerUp={(e) => e.stopPropagation()}
          onClick={() => setTool(null)}
        >
          <X size={16} />
        </button>
      </div>
      {!collapsed && (
        <div className="flex-1 min-h-0 overflow-y-auto px-3 pb-3">
          <ErrorBoundary>
            <Suspense fallback={<div className="text-xs text-muted p-3">Đang tải…</div>}>
              <Panel />
            </Suspense>
          </ErrorBoundary>
        </div>
      )}
    </aside>
  );
}
