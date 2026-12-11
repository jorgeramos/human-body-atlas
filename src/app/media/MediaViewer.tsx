import { useEffect, useRef, useState } from 'react';
import { useAtom } from 'jotai';
import { Box, NotebookPen, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Slider } from '@/components/ui/slider';
import { MiniViewer } from '@/core/render/mini-viewer';
import type { ExhibitHotspot, ExhibitParam } from '@/core/render/exhibit';
import { mediaViewAtom } from '@/core/state/atoms';
import { EXHIBITS } from '@/modules/exhibits';
import { structureForNode } from '@/modules/catalog';
import { newId } from '../notes/useNotes';
import { useMachines } from '../machines';

/**
 * Floating media viewer for interactive 3D exhibits and 3D model attachments.
 * Separate from the body scene by design: supplemental material, not anatomy-in-place.
 */
export function MediaViewer() {
  const [view, setView] = useAtom(mediaViewAtom);
  const { noteEditor } = useMachines();
  const hostRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<MiniViewer | null>(null);
  const [params, setParams] = useState<ExhibitParam[]>([]);
  const [hotspot, setHotspot] = useState<ExhibitHotspot | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!view || !hostRef.current) return;
    const viewer = new MiniViewer(hostRef.current);
    viewerRef.current = viewer;
    viewer.onSelect = setHotspot;
    setHotspot(null);
    setError(null);
    if (view.kind === 'exhibit') {
      const factory = EXHIBITS[view.exhibitId];
      if (factory) {
        const ex = factory();
        viewer.show(ex);
        setParams(ex.params ?? []);
      } else setError(`Unknown exhibit "${view.exhibitId}"`);
    } else {
      setParams([]);
      viewer.showModel(view.url).catch((e: unknown) => setError(`Could not load model: ${String(e)}`));
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setView(null);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      viewer.dispose();
      viewerRef.current = null;
    };
  }, [view, setView]);

  if (!view) return null;
  const structure = hotspot ? structureForNode(hotspot.id) : undefined;

  return (
    <div className="absolute bottom-3 left-[21.5rem] right-[25.5rem] top-16 z-20 flex min-w-[520px] flex-col overflow-hidden rounded-xl border bg-card/95 shadow-2xl backdrop-blur-md">
      <div className="flex shrink-0 items-center gap-2 border-b px-3 py-2">
        <Box className="size-4 text-primary" />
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
          <p className="pointer-events-none absolute bottom-2 left-3 text-[10px] text-muted-foreground">Drag to rotate · scroll to zoom · click a part</p>
        </div>
        <aside className="flex w-64 shrink-0 flex-col gap-3 overflow-y-auto border-l p-3 text-xs leading-relaxed">
          {view.kind === 'exhibit' && view.caption && <p className="text-muted-foreground">{view.caption}</p>}
          {params.map((p) => (
            <ParamSlider key={p.id} param={p} onChange={(v) => viewerRef.current?.setParam(p.id, v)} />
          ))}
          {!hotspot && <p className="text-muted-foreground">Click a part or its label to see notes.</p>}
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
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

function ParamSlider({ param, onChange }: { param: ExhibitParam; onChange: (v: number) => void }) {
  const [v, setV] = useState(param.value);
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
        onValueChange={([x]) => {
          setV(x!);
          onChange(x!);
        }}
      />
      {param.hint && <p className="mt-1.5 text-[11px] text-muted-foreground">{param.hint}</p>}
    </div>
  );
}
