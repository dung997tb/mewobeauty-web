import { useEditorStore } from '../../store/editorStore';
import { TOOLS } from '../../tools';
import { ICONS } from '../../icons';
import { useIsDesktop } from '../../hooks/useMediaQuery';

/** Resolves an icon from the registry by name with a safe fallback. */
export function LucideIcon({
  name,
  size = 20,
  className,
}: {
  name: string;
  size?: number;
  className?: string;
}) {
  const Icon = ICONS[name] ?? ICONS.Circle!;
  return <Icon size={size} className={className} />;
}

/** Vertical rail on desktop, horizontal dock on phones. Only tools allowed by the embed config show. */
export function ToolRail() {
  const activeTool = useEditorStore((s) => s.activeTool);
  const setTool = useEditorStore((s) => s.setTool);
  const desktop = useIsDesktop();
  const tools = TOOLS;
  return (
    <nav
      aria-label="Công cụ"
      className={
        desktop
          ? 'w-[76px] shrink-0 border-r border-border bg-surface overflow-y-auto py-1'
          : 'scroll-x shrink-0 border-t border-border bg-surface flex'
      }
      style={
        desktop
          ? undefined
          : {
              height: 'calc(var(--dock-height) + var(--safe-bottom))',
              paddingBottom: 'var(--safe-bottom)',
            }
      }
      data-testid="tool-rail"
    >
      {tools.map((tool) => {
        const active = activeTool === tool.id;
        return (
          <button
            key={tool.id}
            type="button"
            aria-pressed={active}
            data-testid={`tool-${tool.id}`}
            className={`relative flex flex-col items-center justify-center gap-0.5 transition ${desktop ? 'w-full h-16 text-[11px]' : 'w-16 h-full shrink-0 text-[10px]'} ${active ? 'text-accent' : 'text-muted hover:text-text'}`}
            onClick={() => setTool(active ? null : tool.id)}
          >
            <LucideIcon name={tool.icon} size={desktop ? 22 : 20} />
            <span className="whitespace-nowrap leading-none">{tool.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
