import { useState, type ReactNode } from 'react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Download } from 'lucide-react';
import { useBackup } from './useBackup';

const CONFIRM_PHRASE = 'delete';

/**
 * Permanent deletion confirmation (single or bulk): the user must type "delete".
 * Offers a one-click backup right there.
 */
export function ConfirmDeleteDialog({ trigger, title, description, onConfirm }: { trigger: ReactNode; title: string; description: ReactNode; onConfirm: () => void }) {
  const [typed, setTyped] = useState('');
  const [backedUp, setBackedUp] = useState(false);
  const { exportNow } = useBackup();
  const ok = typed.trim().toLowerCase() === CONFIRM_PHRASE;
  return (
    <AlertDialog
      onOpenChange={(open) => {
        if (!open) {
          setTyped('');
          setBackedUp(false);
        }
      }}
    >
      <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description} This can’t be undone — unless you restore it from a backup.</AlertDialogDescription>
        </AlertDialogHeader>
        <Button
          variant="secondary"
          size="sm"
          className="w-fit"
          onClick={async () => {
            const r = await exportNow();
            if (r !== 'cancelled') setBackedUp(true);
          }}
        >
          <Download className="size-3.5" /> {backedUp ? 'Backup saved' : 'Back up first'}
        </Button>
        <label className="space-y-1.5 text-sm">
          <span className="text-muted-foreground">
            Type <span className="font-mono font-semibold text-foreground">{CONFIRM_PHRASE}</span> to confirm
          </span>
          <Input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={CONFIRM_PHRASE} autoComplete="off" autoFocus aria-label="Type delete to confirm" />
        </label>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm} variant="destructive" disabled={!ok}>
            Delete permanently
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
