import { useCallback, useMemo } from 'react';
import { useAtom, useSetAtom } from 'jotai';
import { backupStatus, facets, liveNotes } from '@/core/model/notes';
import { importResultAtom, notesLastExportAtom } from '@/core/state/atoms';
import { exportNotes, importNotes } from '@/core/storage/notes-db';
import { DEFAULT_NOTE_CONTEXT, notesRepo, useAllNotes } from './useNotes';
import { findModule, noteContext } from '@/hub/model/catalog';
import { useStoragePersistence } from './useStoragePersistence';

export type ExportResult = 'saved' | 'downloaded' | 'cancelled';

/** Shared backup/restore actions for personal notes (used by the global menu and the notes panel). */
export function useBackup() {
  // Backup state includes deletion records: a deletion is a change worth backing up.
  const everything = useAllNotes({ includeDeleted: true });
  const notes = useMemo(() => (everything ? liveNotes(everything) : undefined), [everything]);
  const [lastExport, setLastExport] = useAtom(notesLastExportAtom);
  const count = notes?.length ?? 0;
  const persisted = useStoragePersistence(count > 0);
  const status = useMemo(() => backupStatus(everything ?? [], lastExport, new Date()), [everything, lastExport]);

  /**
   * Export a backup. Chromium: the native "Save as…" picker is opened synchronously inside the
   * click (keeps the user gesture), so the save is confirmed before we record it. Others: a
   * regular download (best effort). Only a completed save/download updates `lastExport`.
   */
  const exportNow = useCallback(async (): Promise<ExportResult> => {
    const filename = `study-hub-notes-${new Date().toISOString().slice(0, 10)}.json`;
    type Picker = (o: unknown) => Promise<{ createWritable(): Promise<{ write(d: Blob): Promise<void>; close(): Promise<void> }> }>;
    const picker = (window as unknown as { showSaveFilePicker?: Picker }).showSaveFilePicker;
    if (picker) {
      let handlePromise: ReturnType<Picker>;
      try {
        handlePromise = picker({ suggestedName: filename, types: [{ description: 'Study Hub notes backup', accept: { 'application/json': ['.json'] } }] });
      } catch {
        return downloadFallback(filename);
      }
      try {
        const [handle, bundle] = await Promise.all([handlePromise, exportNotes(notesRepo)]);
        const w = await handle.createWritable();
        await w.write(new Blob([JSON.stringify(bundle)], { type: 'application/json' }));
        await w.close();
        setLastExport(bundle.exportedAt);
        return 'saved';
      } catch (e) {
        if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled';
        throw e;
      }
    }
    return downloadFallback(filename);

    async function downloadFallback(name: string): Promise<ExportResult> {
      const bundle = await exportNotes(notesRepo);
      const url = URL.createObjectURL(new Blob([JSON.stringify(bundle)], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      setLastExport(bundle.exportedAt);
      return 'downloaded';
    }
  }, [setLastExport]);

  const setImportResult = useSetAtom(importResultAtom);
  const importFile = useCallback(
    async (file: File) => {
      const summary = await importNotes(notesRepo, await file.text(), noteContext, DEFAULT_NOTE_CONTEXT);
      setImportResult(summary);
      return summary;
    },
    [setImportResult],
  );

  /** Note counts per module (permanent ids resolved through aliases → current titles). */
  const byModule = useMemo(
    () => facets(notes ?? []).modules.map((f) => ({ title: findModule(f.value)?.title ?? 'Other', count: f.count })),
    [notes],
  );

  return { count, loaded: !!notes, lastExport, status, persisted, exportNow, importFile, byModule };
}
