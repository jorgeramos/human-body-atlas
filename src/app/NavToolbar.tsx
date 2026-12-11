import { useEffect, useRef } from 'react';
import { useAtom, useAtomValue } from 'jotai';
import { Hand, Maximize, Minus, PanelLeft, PanelRight, Plus, Rotate3d, ZoomIn } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Separator } from '@/components/ui/separator';
import { cyclePanelOpenAtom, leftPanelOpenAtom, mediaViewAtom, navModeAtom, rightPanelOpenAtom, type NavMode } from '@/core/state/atoms';
import { cn } from '@/lib/utils';
import { useEngine } from './useEngine';
import { viewportTarget } from './viewport';

const MODES: { id: NavMode; label: string; key: string; icon: typeof Hand }[] = [
  { id: 'orbit', label: 'Orbit — drag to rotate', key: 'R', icon: Rotate3d },
  { id: 'pan', label: 'Pan — drag to move (or hold Space)', key: 'H', icon: Hand },
  { id: 'zoom', label: 'Zoom — drag up/down', key: 'Z', icon: ZoomIn },
];

const typing = (e: KeyboardEvent) => {
  const t = e.target as HTMLElement | null;
  return !!t && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName));
};

/** Bottom navigation tools (like 3D apps): drag mode, zoom, fit, panel toggles. Touch friendly. */
export function NavToolbar() {
  const engine = useEngine();
  const [mode, setMode] = useAtom(navModeAtom);
  const [left, setLeft] = useAtom(leftPanelOpenAtom);
  const [right, setRight] = useAtom(rightPanelOpenAtom);
  const cycleOpen = useAtomValue(cyclePanelOpenAtom);
  const media = useAtomValue(mediaViewAtom);
  const spaceRestore = useRef<NavMode | null>(null);

  const zoom = (f: number) => (viewportTarget.current ? viewportTarget.current.zoomBy(f) : engine.zoomBy(f));
  const fit = () => (viewportTarget.current ? viewportTarget.current.fit() : engine.resetView());

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (typing(e) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        spaceRestore.current = mode;
        setMode('pan');
        return;
      }
      const k = e.key.toLowerCase();
      if (k === 'r') setMode('orbit');
      else if (k === 'h') setMode('pan');
      else if (k === 'z') setMode('zoom');
      else if (k === 'f') fit();
      else if (k === '=' || k === '+') zoom(0.8);
      else if (k === '-') zoom(1.25);
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === 'Space' && spaceRestore.current) {
        setMode(spaceRestore.current);
        spaceRestore.current = null;
      }
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  });

  const bottom = media ? '1.25rem' : cycleOpen ? 'calc(232px + 1.25rem)' : '0.75rem';
  const rightInset = media ? 'calc(var(--right-inset) + 16rem)' : 'var(--right-inset)';

  return (
    <div className="pointer-events-none absolute z-30 flex justify-center" style={{ left: 'var(--left-inset)', right: rightInset, bottom }}>
      <div className="pointer-events-auto flex items-center gap-0.5 rounded-xl border bg-card/90 p-1 shadow-lg backdrop-blur-md">
        <Tool label={left ? 'Hide browser' : 'Show browser'} onClick={() => setLeft(!left)} active={left}>
          <PanelLeft />
        </Tool>
        <Separator orientation="vertical" className="mx-1 h-6" />
        {MODES.map((m) => (
          <Tool key={m.id} label={`${m.label} (${m.key})`} onClick={() => setMode(m.id)} active={mode === m.id}>
            <m.icon />
          </Tool>
        ))}
        <Separator orientation="vertical" className="mx-1 h-6" />
        <Tool label="Zoom in (+)" onClick={() => zoom(0.8)}>
          <Plus />
        </Tool>
        <Tool label="Zoom out (−)" onClick={() => zoom(1.25)}>
          <Minus />
        </Tool>
        <Tool label="Fit view (F)" onClick={fit}>
          <Maximize />
        </Tool>
        <Separator orientation="vertical" className="mx-1 h-6" />
        <Tool label={right ? 'Hide study panel' : 'Show study panel'} onClick={() => setRight(!right)} active={right}>
          <PanelRight />
        </Tool>
      </div>
    </div>
  );
}

function Tool({ children, label, onClick, active }: { children: React.ReactNode; label: string; onClick: () => void; active?: boolean }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          aria-label={label}
          aria-pressed={active}
          onClick={onClick}
          className={cn(
            'grid size-9 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground [&_svg]:size-[18px]',
            active && 'bg-primary/20 text-foreground',
          )}
        >
          {children}
        </button>
      </TooltipTrigger>
      <TooltipContent side="top">{label}</TooltipContent>
    </Tooltip>
  );
}
