import { useEffect, useRef, useState } from 'react';
import { useAtom, useAtomValue } from 'jotai';
import { useSelector } from '@xstate/react';
import { BookOpen, PanelLeftOpen, PanelRightOpen } from 'lucide-react';
import { cyclePanelOpenAtom, leftPanelOpenAtom, rightPanelOpenAtom } from '@/core/state/atoms';
import { NavToolbar } from './NavToolbar';
import { CyclePanel } from './CyclePanel';
import { MediaViewer } from './media/MediaViewer';
import { Engine } from '@/core/render/engine';
import { appStore, pendingFocusAtom } from '@/core/state/atoms';
import { modelsFor } from '@/modules/models';
import { BODY_ASSETS } from '@/modules/body/profiles';
import { bodyProfileAtom } from '@/core/state/atoms';
import { CardioRuntime } from '@/modules/cardiovascular/render/runtime';
import { CardioContext, EngineContext } from './useEngine';
import { MachinesProvider } from './machines';
import { useNoteEditor } from './notes/noteEditorContext';
import { ComponentBrowser } from './ComponentBrowser';
import { RightPanel } from './RightPanel';
import { Toolbar } from './Toolbar';

/** The anatomy atlas (cardiovascular module). Rendered inside the hub's Jotai Provider. */
export function App() {
  return <Atlas />;
}

function Atlas() {
  const profileId = useAtomValue(bodyProfileAtom);
  const hostRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState<{ engine: Engine; cardio: CardioRuntime } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const assets = BODY_ASSETS[profileId] ?? BODY_ASSETS.male!;
    setReady(null);
    const engine = new Engine(hostRef.current!, appStore);
    let cancelled = false;
    let cardio: CardioRuntime | null = null;
    Promise.all([engine.load(modelsFor(assets.modelDir)), assets.centerlines()])
      .then(([, centerlines]) => {
        if (cancelled) return;
        cardio = new CardioRuntime(engine, { bbox: assets.bbox, limb: assets.limb, centerlines });
        setReady({ engine, cardio });
        // Came here from a note's "View in 3D": select & zoom to that structure.
        const pending = appStore.get(pendingFocusAtom);
        if (pending && engine.has(pending)) {
          appStore.set(pendingFocusAtom, null);
          engine.select(pending);
          requestAnimationFrame(() => engine.focus(pending));
        }
      })
      .catch((err: unknown) => {
        console.error(err);
        setError(String(err));
      });
    return () => {
      cancelled = true;
      cardio?.dispose();
      engine.dispose();
    };
  }, [profileId]);

  return (
    <>
      <Layout>
        <div className="scene-backdrop absolute inset-0" />
        <div ref={hostRef} className="absolute inset-0 isolate" />
        {!ready && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center text-sm text-muted-foreground">
            {error ?? 'Loading anatomy models…'}
          </div>
        )}
        {ready && (
          <EngineContext.Provider value={ready.engine}>
            <CardioContext.Provider value={ready.cardio}>
              <MachinesProvider>
                <Panels />
                <Toolbar />
                <NavToolbar />
                <CycleDock />
                <MediaViewer />
              </MachinesProvider>
            </CardioContext.Provider>
          </EngineContext.Provider>
        )}
      </Layout>
    </>
  );
}

function CycleDock() {
  const open = useAtomValue(cyclePanelOpenAtom);
  return open ? <CyclePanel /> : null;
}

/** Root layout; exposes panel insets as CSS variables so floating UI can avoid open panels. */
function Layout({ children }: { children: React.ReactNode }) {
  const left = useAtomValue(leftPanelOpenAtom);
  const right = useAtomValue(rightPanelOpenAtom);
  return (
    <div
      className="relative h-full w-full"
      style={{ '--left-inset': left ? '21.5rem' : '0.75rem', '--right-inset': right ? '25.5rem' : '0.75rem' } as React.CSSProperties}
    >
      {children}
    </div>
  );
}

function Panels() {
  const [left, setLeft] = useAtom(leftPanelOpenAtom);
  const [right, setRight] = useAtom(rightPanelOpenAtom);
  const noteEditor = useNoteEditor();
  const editing = useSelector(noteEditor, (s) => !s.matches('closed'));
  // Opening the note editor (e.g. "Add to my notes") must reveal the right panel.
  useEffect(() => {
    if (editing) setRight(true);
  }, [editing, setRight]);
  const edgeBtn = 'absolute top-3 z-30 flex h-10 items-center gap-1.5 rounded-xl border bg-card/90 px-3 text-xs font-medium shadow-lg backdrop-blur-md hover:bg-accent/60';
  return (
    <>
      {left ? (
        <ComponentBrowser />
      ) : (
        <button className={`${edgeBtn} left-3`} onClick={() => setLeft(true)} aria-label="Open browser" title="Open browser">
          <PanelLeftOpen className="size-4" /> Browser
        </button>
      )}
      {right ? (
        <RightPanel />
      ) : (
        <button className={`${edgeBtn} right-3`} onClick={() => setRight(true)} aria-label="Open study guide & notes" title="Open study guide & notes">
          <BookOpen className="size-4" /> Study & notes <PanelRightOpen className="size-4" />
        </button>
      )}
    </>
  );
}
