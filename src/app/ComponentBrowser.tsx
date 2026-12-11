import { useMemo, useState } from 'react';
import { useAtomValue, useSetAtom } from 'jotai';
import { useSelector } from '@xstate/react';
import { ChevronRight, Eye, EyeOff, Home, LocateFixed, PanelLeftClose, Search, Spotlight } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { navigate } from '@/hub/router';
import { matchesQuery, type TreeNode } from '@/core/model/tree';
import { hiddenAtom, hoveredAtom, leftPanelOpenAtom, selectedAtom } from '@/core/state/atoms';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useEngine } from './useEngine';
import { useMachines } from './machines';
import { useIsolateToggle } from './useIsolateToggle';

export function ComponentBrowser() {
  const engine = useEngine();
  const { isolate } = useMachines();
  const [query, setQuery] = useState('');
  const setLeftOpen = useSetAtom(leftPanelOpenAtom);
  const q = query.trim().toLowerCase();
  const roots = useMemo(() => (q ? engine.tree.filter((n) => matchesQuery(n, q)) : engine.tree), [engine, q]);

  return (
    <aside className="absolute left-3 top-3 bottom-3 flex w-80 flex-col rounded-xl border bg-card/85 text-card-foreground shadow-xl backdrop-blur-md">
      <div className="space-y-2 border-b p-3">
        <div className="flex items-start gap-2">
          <Button size="icon" variant="ghost" className="size-8" onClick={() => navigate('/')} aria-label="Back to the hub" title="Back to the hub">
            <Home className="size-4" />
          </Button>
          <div className="min-w-0 flex-1">
            <h1 className="text-sm font-semibold tracking-tight">Human Body Atlas</h1>
            <p className="text-xs text-muted-foreground">Cardiovascular system · study mode</p>
          </div>
          <Button size="icon" variant="ghost" className="size-8" onClick={() => setLeftOpen(false)} aria-label="Collapse browser" title="Collapse browser">
            <PanelLeftClose className="size-4" />
          </Button>
        </div>
        <div className="relative">
          <Search className="absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search structures…" className="h-8 pl-7 text-xs" />
        </div>
      </div>
      <ScrollArea className="min-h-0 flex-1">
        <div className="p-1.5">
          {roots.map((n) => (
            <Row key={n.id} node={n} depth={0} query={q} defaultOpen={n.id === 'heart'} />
          ))}
        </div>
      </ScrollArea>
      <div className="flex gap-1.5 border-t p-2">
        <Button
          size="sm"
          variant="secondary"
          className="h-7 flex-1 text-xs"
          onClick={() => {
            isolate.send({ type: 'EXIT' });
            engine.showAll();
          }}
        >
          Show all
        </Button>
        <Button size="sm" variant="secondary" className="h-7 flex-1 text-xs" onClick={() => engine.resetView()}>
          Reset view
        </Button>
      </div>
      <p className="px-3 pb-2 text-[10px] leading-tight text-muted-foreground">
        3D models:{' '}
        <a className="underline" href="https://hubmapconsortium.github.io/ccf/pages/ccf-3d-reference-library.html" target="_blank" rel="noreferrer">
          HuBMAP Human Reference Atlas
        </a>{' '}
        (CC BY 4.0). Limb/neck vessels & conduction system are schematic.
      </p>
    </aside>
  );
}

function Row({ node, depth, query, defaultOpen }: { node: TreeNode; depth: number; query: string; defaultOpen?: boolean }) {
  const engine = useEngine();
  const { isolate } = useMachines();
  const [open, setOpen] = useState(!!defaultOpen);
  const hiddenSelf = !!useAtomValue(hiddenAtom)[node.id];
  const selected = useAtomValue(selectedAtom) === node.id;
  const hovered = useAtomValue(hoveredAtom) === node.id;
  const isolated = useSelector(isolate, (s) => s.matches('isolated') && s.context.target === node.id);
  const toggleIsolate = useIsolateToggle();
  const hasKids = node.children.length > 0;
  const kids = query ? node.children.filter((c) => matchesQuery(c, query)) : node.children;
  const expanded = open || (!!query && hasKids);

  return (
    <div>
      <div
        className={cn(
          'group flex h-7 items-center gap-1 rounded-md pr-1 text-xs transition-colors',
          selected ? 'bg-primary/20 text-foreground' : hovered ? 'bg-accent/70' : 'hover:bg-accent/50',
          hiddenSelf && 'opacity-45',
        )}
        style={{ paddingLeft: 4 + depth * 12 }}
        onMouseEnter={() => engine.hover(node.id)}
        onMouseLeave={() => engine.hover(null)}
      >
        <button
          className={cn('grid size-4 shrink-0 place-items-center text-muted-foreground', !hasKids && 'invisible')}
          onClick={() => setOpen(!open)}
          aria-label={expanded ? 'Collapse' : 'Expand'}
        >
          <ChevronRight className={cn('size-3.5 transition-transform', expanded && 'rotate-90')} />
        </button>
        {node.color && <span className="size-2.5 shrink-0 rounded-full" style={{ background: node.color }} />}
        <button className="min-w-0 flex-1 truncate text-left" onClick={() => engine.select(selected ? null : node.id)} onDoubleClick={() => engine.focus(node.id)}>
          {node.name}
        </button>
        <IconBtn label="Zoom to this" onClick={() => { engine.select(node.id); engine.focus(node.id); }}>
          <LocateFixed className="size-3.5" />
        </IconBtn>
        <IconBtn label={isolated ? 'Exit isolate (show everything again)' : 'Isolate — show only this'} onClick={() => toggleIsolate(node.id)} persistent={isolated} active={isolated}>
          <Spotlight className="size-3.5" />
        </IconBtn>
        <IconBtn label={hiddenSelf ? 'Show' : 'Hide'} onClick={() => engine.setVisible(node.id, hiddenSelf)} persistent={hiddenSelf}>
          {hiddenSelf ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
        </IconBtn>
      </div>
      {hasKids && expanded && kids.map((c) => <Row key={c.id} node={c} depth={depth + 1} query={query} />)}
    </div>
  );
}

function IconBtn({
  children,
  label,
  onClick,
  persistent,
  active,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
  persistent?: boolean;
  active?: boolean;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          aria-label={label}
          onClick={(e) => {
            e.stopPropagation();
            onClick();
          }}
          className={cn(
            'grid size-6 shrink-0 place-items-center rounded text-muted-foreground hover:bg-background/60 hover:text-foreground',
            !persistent && 'opacity-0 group-hover:opacity-100',
            active && 'bg-primary/25 text-foreground',
          )}
        >
          {children}
        </button>
      </TooltipTrigger>
      <TooltipContent side="top">{label}</TooltipContent>
    </Tooltip>
  );
}
