import { useEffect } from 'react';
import { useAtom, useSetAtom } from 'jotai';
import { useSelector } from '@xstate/react';
import { BookOpen, NotebookPen, PanelRightClose } from 'lucide-react';
import { rightPanelOpenAtom, rightTabAtom } from '@/core/state/atoms';
import { cn } from '@/lib/utils';
import { StudyView } from './InfoPanel';
import { NotesBrowser } from './notes/NotesBrowser';
import { NoteEditor } from './notes/NoteEditor';

/** Right column: reference study notes vs. the user's personal notes. */
import { useNoteEditor } from './notes/noteEditorContext';

export function RightPanel() {
  const [tab, setTab] = useAtom(rightTabAtom);
  const setRightOpen = useSetAtom(rightPanelOpenAtom);
  const noteEditor = useNoteEditor();
  const editing = useSelector(noteEditor, (s) => !s.matches('closed'));
  useEffect(() => {
    if (editing) setTab('notes');
  }, [editing, setTab]);

  return (
    <div className="absolute right-3 top-3 bottom-3 flex w-96 flex-col overflow-hidden rounded-xl border bg-card/85 text-card-foreground shadow-xl backdrop-blur-md">
      <div className="flex shrink-0 items-center gap-1 border-b p-1">
        <TabBtn active={tab === 'study'} onClick={() => setTab('study')}>
          <BookOpen className="size-3.5" /> Study guide
        </TabBtn>
        <TabBtn active={tab === 'notes'} onClick={() => setTab('notes')}>
          <NotebookPen className="size-3.5" /> My notes
        </TabBtn>
        <button
          onClick={() => setRightOpen(false)}
          aria-label="Collapse study panel"
          title="Collapse study panel"
          className="grid size-8 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-accent/50 hover:text-foreground"
        >
          <PanelRightClose className="size-4" />
        </button>
      </div>
      {tab === 'study' && <StudyView />}
      {tab === 'notes' && (editing ? <NoteEditor /> : <NotesBrowser />)}
    </div>
  );
}

function TabBtn({ active, children, onClick }: { active: boolean; children: React.ReactNode; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'flex flex-1 items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition-colors',
        active ? 'bg-primary/20 text-foreground' : 'text-muted-foreground hover:bg-accent/50',
      )}
    >
      {children}
    </button>
  );
}
