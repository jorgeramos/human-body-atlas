import { useAtomValue } from 'jotai';
import { useSelector } from '@xstate/react';
import { EyeOff, Focus, ScanSearch, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { selectedAtom, wallExplodeAtom } from '@/core/state/atoms';
import { useAtom } from 'jotai';
import { Slider } from '@/components/ui/slider';
import { structureById, structureForNode } from '@/modules/catalog';
import { cn } from '@/lib/utils';
import { useEngine } from './useEngine';
import { CARDIOVASCULAR } from '@/modules/cardiovascular/content';
import { filterNotes, sortNotes } from '@/core/model/notes';
import { NotePlus } from './notes/NotePlus';
import { NoteCard } from './notes/NotesBrowser';
import { useAllNotes, useFeatureExpander } from './notes/useNotes';
import { useMachines } from './machines';
import { useIsolateToggle } from './useIsolateToggle';

const O2 = { oxygenated: ['O₂-rich', 'bg-red-500/20 text-red-600 dark:text-red-300'], deoxygenated: ['O₂-poor', 'bg-blue-500/20 text-blue-600 dark:text-blue-300'], mixed: ['Mixed', 'bg-violet-500/20 text-violet-600 dark:text-violet-300'] } as const;

/** Reference study notes for the selected structure (separate from personal notes). */
export function StudyView() {
  const engine = useEngine();
  const { isolate } = useMachines();
  const selected = useAtomValue(selectedAtom);
  const toggleIsolate = useIsolateToggle();
  const isolated = useSelector(isolate, (s) => s.matches('isolated') && s.context.target === selected);
  const info = selected ? engine.nodeInfo(selected) : null;

  if (!info) {
    return (
      <div className="p-3 text-xs text-muted-foreground">
        <p className="font-medium text-foreground">Explore</p>
        <ul className="mt-1 list-disc space-y-0.5 pl-4">
          <li>Drag to rotate · scroll to zoom · right-drag to pan</li>
          <li>Click a structure or hotspot to select it; double-click to zoom</li>
          <li>Isolate toggles: click again to restore the previous view</li>
          <li>Open “My notes” to write your own notes and link them to structures</li>
        </ul>
        <div className="mt-4 space-y-2 text-foreground">
          <p className="font-medium">{CARDIOVASCULAR.name}</p>
          {CARDIOVASCULAR.overview.split('\n\n').map((p) => (
            <p key={p} className="leading-relaxed text-muted-foreground">
              {p}
            </p>
          ))}
        </div>
      </div>
    );
  }
  const { node, path } = info;
  const structure = structureForNode(node.id, [...path].reverse().map((p) => p.id));
  const o2 = structure?.oxygenation ? O2[structure.oxygenation] : null;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-start gap-2 border-b p-3">
        {node.color && <span className="mt-1 size-3 shrink-0 rounded-full" style={{ background: node.color }} />}
        <div className="min-w-0 flex-1">
          <p className="truncate text-[11px] text-muted-foreground">{path.map((p) => p.name).join(' › ')}</p>
          <h2 className="text-sm font-semibold leading-snug">{node.name}</h2>
          {structure && structure.name !== node.name && <p className="text-xs text-muted-foreground">Part of: {structure.name}</p>}
        </div>
        <Button size="icon" variant="ghost" className="size-7" onClick={() => engine.select(null)} aria-label="Close">
          <X className="size-4" />
        </Button>
      </div>
      <div className="flex gap-1.5 p-2">
        <Button size="sm" variant="secondary" className="h-7 flex-1 text-xs" onClick={() => engine.focus(node.id)}>
          <Focus className="size-3.5" /> Zoom
        </Button>
        <Button size="sm" variant={isolated ? 'default' : 'secondary'} className="h-7 flex-1 text-xs" onClick={() => toggleIsolate(node.id)}>
          <ScanSearch className="size-3.5" /> {isolated ? 'Exit isolate' : 'Isolate'}
        </Button>
        <Button size="sm" variant="secondary" className="h-7 flex-1 text-xs" onClick={() => engine.setVisible(node.id, false)}>
          <EyeOff className="size-3.5" /> Hide
        </Button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3 text-xs leading-relaxed">
        {!structure && (
          <div className="space-y-3">
            <p className="text-muted-foreground">No reference notes for this item yet.</p>
            <MyNotesOn nodeId={node.id} />
          </div>
        )}
        {structure && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-1">
              <Badge variant="secondary">{structure.category}</Badge>
              {structure.region && <Badge variant="outline">{structure.region}</Badge>}
              {o2 && <Badge className={cn('border-0', o2[1])}>{o2[0]}</Badge>}
            </div>
            {structure.aka?.length ? <p className="text-muted-foreground">Also: {structure.aka.join(', ')}</p> : null}
            {(node.id === 'cv.wall' || node.id.startsWith('cv.proc.wall')) && <WallControls />}
            <p>{structure.summary}</p>
            <Section title="High-yield facts" items={structure.facts} />
            {structure.clinical && <Section title="Clinical correlations" items={structure.clinical} accent />}
            <MyNotesOn nodeId={node.id} />
            {structure.flowsTo?.length ? (
              <div>
                <h3 className="mb-1 font-semibold">Flows to</h3>
                <div className="flex flex-wrap gap-1">
                  {structure.flowsTo.map((id) => (
                    <Badge key={id} variant="outline">
                      {structureById(id)?.name ?? id}
                    </Badge>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}

function Section({ title, items, accent }: { title: string; items: string[]; accent?: boolean }) {
  return (
    <div>
      <h3 className={cn('mb-1 font-semibold', accent && 'text-amber-600 dark:text-amber-300')}>{title}</h3>
      <ul className="list-disc space-y-1 pl-4">
        {items.map((f) => (
          <li key={f}>{f}</li>
        ))}
      </ul>
    </div>
  );
}

/** The user's own notes linked to this feature (or any of its parts). */
function MyNotesOn({ nodeId }: { nodeId: string }) {
  const notes = useAllNotes() ?? [];
  const expand = useFeatureExpander();
  const mine = sortNotes(filterNotes(notes, { feature: nodeId }, expand));
  return (
    <div className="rounded-lg border border-dashed p-2">
      <div className="mb-1 flex items-center">
        <h3 className="flex-1 font-semibold">My notes ({mine.length})</h3>
        <NotePlus features={[nodeId]} />
      </div>
      {mine.length === 0 && <p className="text-muted-foreground">No personal notes on this yet.</p>}
      <div className="space-y-1.5">
        {mine.map((n) => (
          <NoteCard key={n.id} note={n} compact />
        ))}
      </div>
    </div>
  );
}

/** Separate the magnified heart-wall layers. */
function WallControls() {
  const [explode, setExplode] = useAtom(wallExplodeAtom);
  return (
    <div className="rounded-lg border bg-background/40 p-2">
      <div className="mb-1.5 flex items-center justify-between">
        <span className="font-medium">Separate layers</span>
        <span className="text-muted-foreground tabular-nums">{Math.round(explode * 100)}%</span>
      </div>
      <Slider min={0} max={1} step={0.01} value={[explode]} onValueChange={([v]) => setExplode(v!)} />
      <p className="mt-1.5 text-[11px] text-muted-foreground">Magnified section of the left-ventricular wall — thicknesses exaggerated (real LV wall ≈ 1 cm).</p>
    </div>
  );
}
