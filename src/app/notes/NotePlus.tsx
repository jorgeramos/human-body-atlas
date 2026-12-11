import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useMachines } from '../machines';

/** "New note" button pre-linked to the given features. */
export function NotePlus({ features }: { features: string[] }) {
  const { noteEditor } = useMachines();
  return (
    <Button size="sm" variant="secondary" className="h-6 px-2 text-[11px]" onClick={() => noteEditor.send({ type: 'OPEN', noteId: null, features })}>
      <Plus className="size-3" /> Note
    </Button>
  );
}
