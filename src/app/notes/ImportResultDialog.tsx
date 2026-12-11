import { useState } from 'react';
import { useAtom } from 'jotai';
import { CheckCircle2, RotateCcw } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { importResultAtom } from '@/core/state/atoms';
import { restoreDeleted } from '@/core/storage/notes-db';
import { notesRepo } from './useNotes';

/** Global summary after importing a backup, with an explicit "restore anyway" for notes deleted here. */
export function ImportResultDialog() {
  const [result, setResult] = useAtom(importResultAtom);
  const [restored, setRestored] = useState<number | null>(null);
  const close = () => {
    setResult(null);
    setRestored(null);
  };
  if (!result) return null;
  const n = (k: number, word = 'note') => `${k} ${word}${k === 1 ? '' : 's'}`;
  const nothing = result.added + result.updated === 0;
  return (
    <AlertDialog open onOpenChange={(o) => !o && close()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <CheckCircle2 className="size-5 text-emerald-500" /> Backup imported
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <ul className="space-y-1 text-sm">
              <li>
                <b className="text-foreground">{n(result.added)}</b> added
              </li>
              <li>
                <b className="text-foreground">{n(result.updated)}</b> updated with newer versions
              </li>
              <li>
                <b className="text-foreground">{n(result.upToDate)}</b> already up to date (your copy is the same or newer)
              </li>
              {nothing && result.deletedHere.length === 0 && <li className="pt-1">Nothing changed — this device already had everything in the backup.</li>}
            </ul>
          </AlertDialogDescription>
        </AlertDialogHeader>
        {result.deletedHere.length > 0 && (
          <div className="space-y-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
            <p className="font-medium">
              {n(result.deletedHere.length)} in the backup {result.deletedHere.length === 1 ? 'was' : 'were'} deleted on this device after the backup was made:
            </p>
            <ul className="list-disc space-y-0.5 pl-5 text-muted-foreground">
              {result.deletedHere.slice(0, 8).map((x) => (
                <li key={x.id}>{x.title || 'Untitled note'}</li>
              ))}
              {result.deletedHere.length > 8 && <li>…and {result.deletedHere.length - 8} more</li>}
            </ul>
            {restored === null ? (
              <Button
                size="sm"
                variant="secondary"
                onClick={async () => setRestored(await restoreDeleted(notesRepo, result.deletedHere, result.media))}
              >
                <RotateCcw className="size-3.5" /> Restore {result.deletedHere.length === 1 ? 'it' : 'these'} anyway
              </Button>
            ) : (
              <p className="font-medium text-emerald-600 dark:text-emerald-300">Restored {n(restored)}.</p>
            )}
          </div>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel onClick={close}>Done</AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
