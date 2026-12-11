import { useAtom } from 'jotai';
import { useSelector } from '@xstate/react';
import { GraduationCap, Moon, NotebookPen, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { themeAtom } from '@/core/state/atoms';
import { NotesBrowser } from '@/app/notes/NotesBrowser';
import { NoteEditor } from '@/app/notes/NoteEditor';
import { BackupMenu } from '@/app/notes/BackupMenu';
import { NoteEditorProvider, useNoteEditor } from '@/app/notes/noteEditorContext';
import { MediaViewer } from '@/app/media/MediaViewer';
import { navigate } from './router';
import { HUB_NAME } from './state';

/**
 * Top-level "My notes": every personal note across subjects and modules. Browsing and
 * editing happen here; going into a module is always an explicit action
 * ("Open module" on a note, or a linked structure → "view in 3D").
 */
export function NotesPage() {
  return (
    <NoteEditorProvider>
      <NotesLayout />
    </NoteEditorProvider>
  );
}

function NotesLayout() {
  const [theme, setTheme] = useAtom(themeAtom);
  const editor = useNoteEditor();
  const editing = useSelector(editor, (s) => !s.matches('closed'));

  return (
    <div className="scene-backdrop relative flex h-full flex-col" style={{ '--left-inset': '0.75rem', '--right-inset': '0.75rem' } as React.CSSProperties}>
      <header className="mx-auto flex w-full max-w-6xl items-center gap-3 px-6 py-4">
        <button className="flex items-center gap-2" onClick={() => navigate('/')} title="Back to the hub">
          <GraduationCap className="size-6 text-primary" />
          <span className="text-lg font-semibold tracking-tight">{HUB_NAME}</span>
        </button>
        <span className="text-muted-foreground">/</span>
        <span className="flex items-center gap-1.5 text-sm font-medium">
          <NotebookPen className="size-4" /> My notes
        </span>
        <div className="flex-1" />
        <BackupMenu />
        <Button size="icon" variant="ghost" aria-label="Toggle theme" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
          {theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
        </Button>
      </header>
      <main className="mx-auto flex min-h-0 w-full max-w-6xl flex-1 gap-4 px-6 pb-6">
        <section className="flex min-h-0 w-full max-w-md flex-col overflow-hidden rounded-xl border bg-card/85 backdrop-blur-md">
          <NotesBrowser />
        </section>
        <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border bg-card/85 backdrop-blur-md">
          {editing ? (
            <NoteEditor />
          ) : (
            <div className="m-auto max-w-sm p-6 text-center text-sm text-muted-foreground">
              <NotebookPen className="mx-auto mb-3 size-8 opacity-60" />
              <p className="font-medium text-foreground">Select a note to read or edit it</p>
              <p className="mt-1">
                Use <span className="font-medium">Open module</span> on a note, or click a linked structure, to jump into the 3D module.
              </p>
            </div>
          )}
        </section>
      </main>
      <MediaViewer />
    </div>
  );
}
