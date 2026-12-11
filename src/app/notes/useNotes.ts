import { useEffect, useMemo, useState } from 'react';
import { DexieNotesRepository, NotesDb, type NotesRepository } from '@/core/storage/notes-db';
import { MODULE_IDS, noteContext } from '@/hub/model/catalog';
import { liveNotes, trashedNotes, type Note } from '@/core/model/notes';
import { findNode, subtreeIds } from '@/core/model/tree';
import { structureForNode } from '@/modules/catalog';
import { useEngineOptional } from '../useEngine';
import { prettyName } from '@/core/render/engine';

/** App-wide notes repository (IndexedDB). */
/** Module whose notes get written by default (the only note-taking module so far). */
export const DEFAULT_NOTE_CONTEXT = { module: MODULE_IDS.cardiovascular };

export const notesRepo: NotesRepository = new DexieNotesRepository(new NotesDb('human-body-notes', noteContext, DEFAULT_NOTE_CONTEXT));

// Trash grace period: permanently delete expired trashed notes once per app load.
void notesRepo.purgeExpired().catch(() => {});

export const newId = () => crypto.randomUUID();

/**
 * Live list of notes. Deletion records are hidden unless `includeDeleted` (backups/sync need them).
 */
export function useAllNotes(opts: { includeDeleted?: boolean } = {}): Note[] | undefined {
  const [notes, setNotes] = useState<Note[]>();
  useEffect(() => notesRepo.watch(setNotes), []);
  return useMemo(() => (notes && !opts.includeDeleted ? liveNotes(notes) : notes), [notes, opts.includeDeleted]);
}

/** Live list of notes in the Trash (newest first). */
export function useTrash(): Note[] | undefined {
  const all = useAllNotes({ includeDeleted: true });
  return useMemo(() => (all ? trashedNotes(all) : undefined), [all]);
}

/** Display name for a linked feature id (works outside a 3D module too). */
export function useFeatureName() {
  const engine = useEngineOptional();
  return (id: string) => {
    if (!engine) return structureForNode(id)?.name ?? prettyName(id);
    const info = engine.nodeInfo(id);
    if (!info) return `${structureForNode(id)?.name ?? prettyName(id)} (not on this body)`;
    const s = structureForNode(id, [...info.path].reverse().map((p) => p.id));
    return info.node.name || s?.name || id;
  };
}

/** Feature ids that count as "this feature" for filtering: the node and its subtree. */
export function useFeatureExpander() {
  const engine = useEngineOptional();
  return useMemo(
    () => (id: string) => {
      const n = engine ? findNode(engine.tree, id) : undefined;
      return n ? subtreeIds(n) : [id];
    },
    [engine],
  );
}

/** Object URL for a stored media blob (revoked on unmount). */
export function useMediaUrl(mediaId: string | undefined): string | undefined {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!mediaId) return;
    let u: string | undefined;
    let alive = true;
    notesRepo.getMedia(mediaId).then((blob) => {
      if (!alive || !blob) return;
      u = URL.createObjectURL(blob);
      setUrl(u);
    });
    return () => {
      alive = false;
      if (u) URL.revokeObjectURL(u);
    };
  }, [mediaId]);
  return url;
}
