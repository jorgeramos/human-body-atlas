import { useEffect, useRef, useState } from 'react';
import { Provider, useAtomValue } from 'jotai';
import { cyclePanelOpenAtom } from '@/core/state/atoms';
import { CyclePanel } from './CyclePanel';
import { MediaViewer } from './media/MediaViewer';
import { Engine } from '@/core/render/engine';
import { appStore, themeAtom } from '@/core/state/atoms';
import { MODELS } from '@/modules/models';
import { CardioRuntime } from '@/modules/cardiovascular/render/runtime';
import { CardioContext, EngineContext } from './useEngine';
import { MachinesProvider } from './machines';
import { ComponentBrowser } from './ComponentBrowser';
import { RightPanel } from './RightPanel';
import { Toolbar } from './Toolbar';

function ThemeSync() {
  const theme = useAtomValue(themeAtom);
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);
  return null;
}

export function App() {
  const hostRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState<{ engine: Engine; cardio: CardioRuntime } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const engine = new Engine(hostRef.current!, appStore);
    let cancelled = false;
    let cardio: CardioRuntime | null = null;
    engine
      .load(MODELS)
      .then(() => {
        if (cancelled) return;
        cardio = new CardioRuntime(engine);
        setReady({ engine, cardio });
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
  }, []);

  return (
    <Provider store={appStore}>
      <ThemeSync />
      <div className="relative h-full w-full">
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
                <ComponentBrowser />
                <Toolbar />
                <RightPanel />
                <CycleDock />
                <MediaViewer />
              </MachinesProvider>
            </CardioContext.Provider>
          </EngineContext.Provider>
        )}
      </div>
    </Provider>
  );
}

function CycleDock() {
  const open = useAtomValue(cyclePanelOpenAtom);
  return open ? <CyclePanel /> : null;
}
