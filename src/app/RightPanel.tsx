import { useEffect } from 'react';
import { useAtom } from 'jotai';
import { useSelector } from '@xstate/react';
import { BookOpen, NotebookPen } from 'lucide-react';
import { rightTabAtom } from '@/core/state/atoms';
import { cn } from '@/lib/utils';
import { StudyView } from './InfoPanel';
import { NotesBrowser } from './notes/NotesBrowser';
import { NoteEditor } from './notes/NoteEditor';
import { useMachines } from './machines';

/** Right column: reference study notes vs. the user's personal notes. */
export function RightPanel() {
  const [tab, setTab] = useAtom(rightTabAtom);
  const { noteEditor } = useMachines();
  const editing = useSelector(noteEditor, (s) => !s.matches('closed'));
  useEffect(() => {
    if (editing) setTab('notes');
  }, [editing, setTab]);

  return (
    <div className="absolute right-3 top-3 bottom-3 flex w-96 flex-col overflow-hidden rounded-xl border bg-card/85 text-card-foreground shadow-xl backdrop-blur-md">
      <div className="flex shrink-0 gap-1 border-b p-1">
        <TabBtn active={tab === 'study'} onClick={() => setTab('study')}>
          <BookOpen className="size-3.5" /> Study guide
        </TabBtn>
        <TabBtn active={tab === 'notes'} onClick={() => setTab('notes')}>
          <NotebookPen className="size-3.5" /> My notes
        </TabBtn>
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
