import { lazy, StrictMode, Suspense, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider, useAtomValue } from 'jotai';
import '@/styles/globals.css';
import { TooltipProvider } from '@/components/ui/tooltip';
import { appStore, themeAtom } from '@/core/state/atoms';
import { Landing } from '@/hub/Landing';
import { ImportResultDialog } from '@/app/notes/ImportResultDialog';
import { HUB_NAME } from '@/hub/state';
import { useHashRoute } from '@/hub/router';
import { MODULES, resolveRoute } from '@/hub/model/catalog';

// Each learning app is code-split: the landing page never downloads Three.js.
const AnatomyAtlas = lazy(() => import('@/app/App').then((m) => ({ default: m.App })));

const NotesPage = lazy(() => import('@/hub/NotesPage').then((m) => ({ default: m.NotesPage })));

const APPS: Record<string, React.ComponentType> = {
  '/anatomy/cardiovascular': AnatomyAtlas,
  '/notes': NotesPage,
};

function ThemeSync() {
  const theme = useAtomValue(themeAtom);
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);
  return null;
}

function Root() {
  const route = useHashRoute();
  const resolved = resolveRoute(route);
  const App = APPS[resolved];
  const mod = MODULES.find((m) => m.route === resolved);
  useEffect(() => {
    document.title = mod ? `${mod.title} · ${HUB_NAME}` : resolved === '/notes' ? `My notes · ${HUB_NAME}` : HUB_NAME;
  }, [mod, resolved]);
  return (
    <>
      <ThemeSync />
      <ImportResultDialog />
      {App ? (
        <Suspense fallback={<div className="scene-backdrop grid h-full place-items-center text-sm text-muted-foreground">Loading…</div>}>
          <App />
        </Suspense>
      ) : (
        <Landing />
      )}
    </>
  );
}

// Dev-only test hook (stripped from production builds): lets automated end-to-end checks read
// the exact backup bundle the app would export, since native "Save as" dialogs can't be automated.
if (import.meta.env.DEV) {
  void Promise.all([import('@/core/storage/notes-db'), import('@/app/notes/useNotes')]).then(([db, notes]) => {
    (window as unknown as Record<string, unknown>).__studyHub = { exportBundle: async () => JSON.stringify(await db.exportNotes(notes.notesRepo)) };
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Provider store={appStore}>
      <TooltipProvider delayDuration={300}>
        <Root />
      </TooltipProvider>
    </Provider>
  </StrictMode>,
);
