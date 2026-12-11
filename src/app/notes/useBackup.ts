import { useCallback, useMemo } from 'react';
import { useAtom } from 'jotai';
import { backupStatus } from '@/core/model/notes';
import { notesLastExportAtom } from '@/core/state/atoms';
import { exportNotes, importNotes } from '@/core/storage/notes-db';
import { notesRepo, useAllNotes } from './useNotes';
import { useStoragePersistence } from './useStoragePersistence';

/** Shared backup/restore actions for personal notes (used by the global menu and the notes panel). */
export function useBackup() {
  const notes = useAllNotes();
  const [lastExport, setLastExport] = useAtom(notesLastExportAtom);
  const count = notes?.length ?? 0;
  const persisted = useStoragePersistence(count > 0);
  const status = useMemo(() => backupStatus(notes ?? [], lastExport, new Date()), [notes, lastExport]);

  const exportNow = useCallback(async () => {
    const bundle = await exportNotes(notesRepo);
    const url = URL.createObjectURL(new Blob([JSON.stringify(bundle)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `study-hub-notes-${bundle.exportedAt.slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setLastExport(bundle.exportedAt);
  }, [setLastExport]);

  const importFile = useCallback(async (file: File) => importNotes(notesRepo, await file.text()), []);

  return { count, loaded: !!notes, lastExport, status, persisted, exportNow, importFile };
}
