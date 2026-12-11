import { useEffect, useRef, useState } from 'react';
import { useAtom, useAtomValue } from 'jotai';
import { ArrowLeft, Asterisk, Box, NotebookPen, X } from 'lucide-react';
import { relatedMedia } from '@/core/model/media';
import { ALL_MEDIA_ITEMS, MediaList } from './MediaList';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Slider } from '@/components/ui/slider';
import { MiniViewer } from '@/core/render/mini-viewer';
import type { ExhibitHotspot, ExhibitParam } from '@/core/render/exhibit';
import { mediaViewAtom, navModeAtom } from '@/core/state/atoms';
import { viewportTarget } from '../viewport';
import { EXHIBITS } from '@/modules/exhibits';
import { structureForNode } from '@/modules/catalog';
import { newId } from '../notes/useNotes';
import { useMachinesOptional } from '../machines';
import { useNoteEditor } from '../notes/noteEditorContext';
import { useEngineOptional } from '../useEngine';

/**
 * Floating media viewer for interactive 3D exhibits and 3D model attachments.
 * Separate from the body scene by design: supplemental material, not anatomy-in-place.
 */
/** While media is open, suspend the body scene and pause the cardiac timeline; restore on close. */
function useSuspendBody(open: boolean) {
  const engine = useEngineOptional();
  const machines = useMachinesOptional();
  useEffect(() => {
    if (!open || !engine || !machines) return; // no 3D body behind us (e.g. hub notes page)
    const { playback } = machines;
    const wasPlaying = playback.getSnapshot().matches('playing');
    playback.send({ type: 'PAUSE' });
    engine.suspend();
    return () => {
      engine.resume();
      if (wasPlaying) playback.send({ type: 'PLAY' });
    };
  }, [open, engine, machines]);
}

export function MediaViewer() {
  const [view, setView] = useAtom(mediaViewAtom);
  const noteEditor = useNoteEditor();
  const hostRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<MiniViewer | null>(null);
  const [params, setParams] = useState<ExhibitParam[]>([]);
  const [hotspot, setHotspot] = useState<ExhibitHotspot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notes, setNotes] = useState<string[]>([]);
  const [values, setValues] = useState<Record<string, number>>({});
  const navMode = useAtomValue(navModeAtom);
  useSuspendBody(!!view);
  useEffect(() => viewerRef.current?.setNavMode(navMode), [navMode, view]);

  useEffect(() => {
    if (!view || !hostRef.current) return;
    const viewer = new MiniViewer(hostRef.current);
    viewerRef.current = viewer;
    viewer.onSelect = setHotspot;
    viewer.onParamChange = (id, v) => setValues((s) => ({ ...s, [id]: v }));
    viewportTarget.current = viewer;
    setHotspot(null);
    setError(null);
    if (view.kind === 'exhibit') {
      const factory = EXHIBITS[view.exhibitId];
      if (factory) {
        const ex = factory();
        viewer.show(ex);
        setParams(ex.params ?? []);
        setValues(Object.fromEntries((ex.params ?? []).map((p) => [p.id, p.value])));
        setNotes(ex.notes ?? []);
      } else setError(`Unknown exhibit "${view.exhibitId}"`);
    } else {
      setParams([]);
      setNotes([]);
      viewer.showModel(view.url).catch((e: unknown) => setError(`Could not load model: ${String(e)}`));
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setView(null);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      viewer.dispose();
      viewerRef.current = null;
      if (viewportTarget.current === viewer) viewportTarget.current = null;
    };
  }, [view, setView]);

  if (!view) return null;
  const structure = hotspot ? structureForNode(hotspot.id) : undefined;
  const current = view.kind === 'exhibit' ? ALL_MEDIA_ITEMS.find((m) => m.id === view.mediaId) : undefined;
  const related = current ? relatedMedia(ALL_MEDIA_ITEMS, current) : [];

  return (
    <div className="absolute bottom-3 left-[var(--left-inset)] right-[var(--right-inset)] top-16 z-20 flex min-w-[520px] flex-col overflow-hidden rounded-xl border bg-card/95 shadow-2xl backdrop-blur-md">
      <div className="flex shrink-0 items-center gap-2 border-b px-3 py-2">
        {view.prev ? (
          <Button size="icon" variant="ghost" className="size-7" onClick={() => setView(view.prev!)} aria-label={`Back to ${view.prev.title}`} title={`Back to ${view.prev.title}`}>
            <ArrowLeft className="size-4" />
          </Button>
        ) : (
          <Box className="size-4 text-primary" />
        )}
        <div className="min-w-0 flex-1">
          <p className="text-[11px] text-muted-foreground">{view.kind === 'exhibit' ? 'Interactive 3D exhibit' : '3D model'} · supplemental media</p>
          <h2 className="truncate text-sm font-semibold">{view.title}</h2>
        </div>
        {view.kind === 'exhibit' && (
          <Button
            size="sm"
            variant="secondary"
            className="h-7 text-xs"
            onClick={() =>
              noteEditor.send({
                type: 'OPEN',
                noteId: null,
                attachments: [{ id: newId(), kind: 'scene', sceneId: view.exhibitId, name: view.title, createdAt: new Date().toISOString() }],
              })
            }
          >
            <NotebookPen className="size-3.5" /> Add to my notes
          </Button>
        )}
        <Button size="icon" variant="ghost" className="size-7" onClick={() => setView(null)} aria-label="Close media viewer">
          <X className="size-4" />
        </Button>
      </div>
      <div className="flex min-h-0 flex-1">
        <div className="scene-backdrop relative min-w-0 flex-1">
          <div ref={hostRef} className="absolute inset-0 isolate" />
          {error && <p className="absolute inset-0 grid place-items-center text-xs text-destructive">{error}</p>}
          <p className="pointer-events-none absolute bottom-2 left-3 text-[10px] text-muted-foreground">Drag the stack up/down to separate · drag elsewhere to rotate · click a part</p>
        </div>
        <aside className="flex w-64 shrink-0 flex-col gap-3 overflow-y-auto border-l p-3 text-xs leading-relaxed">
          {view.kind === 'exhibit' && view.caption && <p className="text-muted-foreground">{view.caption}</p>}
          {params.map((p) => (
            <ParamSlider
              key={p.id}
              param={p}
              value={values[p.id] ?? p.value}
              onChange={(v) => {
                setValues((s) => ({ ...s, [p.id]: v }));
                viewerRef.current?.setParam(p.id, v);
              }}
            />
          ))}
          {!hotspot && <p className="text-muted-foreground">Click a part or its label to see notes.</p>}
          {!hotspot &&
            notes.map((n) => (
              <div key={n} className="flex gap-1.5 rounded-lg border border-dashed border-emerald-500/50 bg-emerald-500/5 p-2 text-[11px]">
                <Asterisk className="mt-0.5 size-3.5 shrink-0 text-rose-500" />
                <span>{n}</span>
              </div>
            ))}
          {!hotspot && related.length > 0 && <MediaList items={related} title="Related media" from={view} />}
          {hotspot && (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="size-2.5 rounded-full" style={{ background: hotspot.color }} />
                <h3 className="font-semibold">{structure?.name ?? hotspot.name}</h3>
              </div>
              {structure ? (
                <>
                  <Badge variant="secondary">{structure.category}</Badge>
                  <p>{structure.summary}</p>
                  <ul className="list-disc space-y-1 pl-4">
                    {structure.facts.map((f) => (
                      <li key={f}>{f}</li>
                    ))}
                  </ul>
                  {structure.clinical && (
                    <>
                      <p className="font-semibold text-amber-600 dark:text-amber-300">Clinical</p>
                      <ul className="list-disc space-y-1 pl-4">
                        {structure.clinical.map((f) => (
                          <li key={f}>{f}</li>
                        ))}
                      </ul>
                    </>
                  )}
                </>
              ) : (
                <p className="text-muted-foreground">No reference notes for this part.</p>
              )}
              {structure && <MediaList structureIds={[structure.id]} exclude={current ? [current.id] : []} title="See also" from={view} />}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

function ParamSlider({ param, value: v, onChange }: { param: ExhibitParam; value: number; onChange: (v: number) => void }) {
  return (
    <div className="rounded-lg border bg-background/40 p-2">
      <div className="mb-1.5 flex justify-between">
        <span className="font-medium">{param.label}</span>
        <span className="tabular-nums text-muted-foreground">{Math.round(((v - param.min) / (param.max - param.min)) * 100)}%</span>
      </div>
      <Slider
        min={param.min}
        max={param.max}
        step={param.step}
        value={[v]}
        onValueChange={([x]) => onChange(x!)}
      />
      {param.hint && <p className="mt-1.5 text-[11px] text-muted-foreground">{param.hint}</p>}
    </div>
  );
}
