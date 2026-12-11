import { useRef, useState } from 'react';
import { useSetAtom } from 'jotai';
import { Download, NotebookPen, ShieldCheck, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { rightPanelOpenAtom, rightTabAtom } from '@/core/state/atoms';
import { cn } from '@/lib/utils';
import { navigate } from '@/hub/router';
import { useBackup } from './useBackup';

const NOTES_ROUTE = '/anatomy/cardiovascular';

/**
 * Global "My notes" menu (landing page + app toolbars): count, backup status,
 * one-click export, import, and a shortcut to open the notes.
 */
export function BackupMenu({ compact }: { compact?: boolean }) {
  const { count, lastExport, status, persisted, exportNow, importFile, byModule } = useBackup();
  const setTab = useSetAtom(rightTabAtom);
  const setRightOpen = useSetAtom(rightPanelOpenAtom);
  const fileRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<string | null>(null);
  const due = status === 'never' || status === 'stale';

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="sm" variant="ghost" className={cn('relative h-8 gap-1.5 text-xs', compact && 'px-2')} aria-label="My notes and backups">
            <NotebookPen className="size-4" />
            {!compact && 'My notes'}
            {due && <span className="absolute right-1 top-1 size-2 rounded-full bg-amber-400 ring-2 ring-card" aria-label="Backup recommended" />}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-72">
          <DropdownMenuLabel className="space-y-1 font-normal">
            <p className="text-sm font-medium">
              {count} personal note{count === 1 ? '' : 's'}
            </p>
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              {persisted && <ShieldCheck className="size-3.5 text-emerald-500" />}
              Stored on this device{persisted ? ' · protected' : ''}
            </p>
            <p className={cn('text-xs', due ? 'text-amber-600 dark:text-amber-300' : 'text-muted-foreground')}>
              {lastExport ? `Last backup: ${new Date(lastExport).toLocaleString()}` : 'Never backed up'}
              {status === 'stale' && ' — new changes since'}
            </p>
            {byModule.length > 0 && (
              <ul className="space-y-0.5 pt-1 text-xs text-muted-foreground">
                {byModule.map((m) => (
                  <li key={m.title} className="flex justify-between gap-2">
                    <span className="truncate">{m.title}</span>
                    <span className="tabular-nums">{m.count}</span>
                  </li>
                ))}
              </ul>
            )}
            {message && <p className="text-xs text-emerald-600 dark:text-emerald-300">{message}</p>}
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            disabled={count === 0}
            onSelect={async () => {
              try {
                const r = await exportNow();
                setMessage(r === 'saved' ? 'Backup saved.' : r === 'downloaded' ? 'Backup downloaded — check your Downloads folder.' : null);
              } catch (err) {
                setMessage(null);
                alert(`Backup failed: ${err instanceof Error ? err.message : String(err)}`);
              }
            }}
          >
            <Download className="size-4" /> Export backup (.json)
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => fileRef.current?.click()}>
            <Upload className="size-4" /> Import backup…
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onSelect={() => {
              setTab('notes');
              setRightOpen(true);
              navigate(NOTES_ROUTE);
            }}
          >
            <NotebookPen className="size-4" /> Open my notes
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          try {
            const r = await importFile(file);
            setMessage(`Imported ${r.imported} note${r.imported === 1 ? '' : 's'}${r.skipped ? ` · ${r.skipped} already up to date` : ''}.`);
          } catch (err) {
            setMessage(null);
            alert(err instanceof Error ? err.message : String(err));
          }
        }}
      />
    </>
  );
}
