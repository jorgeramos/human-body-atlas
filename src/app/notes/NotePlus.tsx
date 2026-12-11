import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** "New note" button pre-linked to the given features. */
import { useNoteEditor } from './noteEditorContext';

export function NotePlus({ features }: { features: string[] }) {
  const noteEditor = useNoteEditor();
  return (
    <Button size="sm" variant="secondary" className="h-6 px-2 text-[11px]" onClick={() => noteEditor.send({ type: 'OPEN', noteId: null, features })}>
      <Plus className="size-3" /> Note
    </Button>
  );
}
