import Dexie, { liveQuery, type Table } from 'dexie';
import { canonicalFeatureIds, expiredTrash, makeBundle, moveToTrash, normalizeNote, orphanedMedia, parseBundle, planImport, restoreFromTrash, reviveNote, tombstone, type ContextInference, type Note, type NoteContext, type NotesBundle } from '../model/notes';

/**
 * Personal notes database (IndexedDB via Dexie).
 *  - notes: indexed by study day, subject, and multi-entry tags & linked features
 *  - media: attachment blobs (images, audio, PDFs…), keyed by attachment mediaId
 * The UI talks to the NotesRepository interface so a remote backend can replace this later.
 */
export interface MediaRow {
  id: string;
  blob: Blob;
}

export class NotesDb extends Dexie {
  notes!: Table<Note, string>;
  media!: Table<MediaRow, string>;

  constructor(name = 'human-body-notes', infer: ContextInference = (c) => c, fallback?: NoteContext) {
    super(name);
    this.version(1).stores({
      notes: 'id, studiedOn, subject, updatedAt, *tags, *features',
      media: 'id',
    });
    // v2: 3D node ids became sex-neutral (VH_M_x / VH_F_x → HRA_x) so notes work on every body.
    this.version(2)
      .stores({ notes: 'id, studiedOn, subject, updatedAt, *tags, *features', media: 'id' })
      .upgrade((tx) =>
        tx
          .table('notes')
          .toCollection()
          .modify((n: Note) => {
            n.features = canonicalFeatureIds(n.features);
          }),
      );
    // v3: `subject` → `topic`; every note gets a `context` of permanent hub ids; index by module.
    this.version(3)
      .stores({ notes: 'id, studiedOn, topic, updatedAt, context.module, *tags, *features', media: 'id' })
      .upgrade((tx) =>
        tx
          .table('notes')
          .toCollection()
          .modify((n: Note & { subject?: string }) => {
            const next = normalizeNote(n, infer, fallback);
            delete n.subject;
            Object.assign(n, next);
          }),
      );
  }
}

export interface NotesRepository {
  list(): Promise<Note[]>;
  /** Observable list (re-emits on any change, across tabs). */
  watch(fn: (notes: Note[]) => void): () => void;
  byFeature(featureIds: string[]): Promise<Note[]>;
  save(note: Note): Promise<void>;
  /** Move to Trash (restorable for TRASH_DAYS). */
  trash(id: string): Promise<void>;
  restore(id: string): Promise<void>;
  /** Permanently delete: replace with a contentless deletion record and remove media. */
  remove(id: string): Promise<void>;
  /** Permanently delete trashed notes whose grace period ended. Returns how many. */
  purgeExpired(now?: Date): Promise<number>;
  putMedia(id: string, blob: Blob): Promise<void>;
  getMedia(id: string): Promise<Blob | undefined>;
  removeMedia(id: string): Promise<void>;
}

export class DexieNotesRepository implements NotesRepository {
  constructor(readonly db = new NotesDb()) {}

  list() {
    return this.db.notes.toArray();
  }

  watch(fn: (notes: Note[]) => void) {
    const sub = liveQuery(() => this.db.notes.toArray()).subscribe({ next: fn });
    return () => sub.unsubscribe();
  }

  async byFeature(featureIds: string[]) {
    if (featureIds.length === 0) return [];
    return this.db.notes.where('features').anyOf(featureIds).distinct().toArray();
  }

  async save(note: Note) {
    await this.db.notes.put(note);
  }

  async trash(id: string) {
    const n = await this.db.notes.get(id);
    if (n && !n.deletedAt && !n.trashedAt) await this.db.notes.put(moveToTrash(n, new Date()));
  }

  async restore(id: string) {
    const n = await this.db.notes.get(id);
    if (n?.trashedAt && !n.deletedAt) await this.db.notes.put(restoreFromTrash(n, new Date()));
  }

  async purgeExpired(now = new Date()) {
    const due = expiredTrash(await this.db.notes.toArray(), now);
    for (const n of due) await this.remove(n.id);
    return due.length;
  }

  /** Permanent delete = replace with a deletion record (content wiped) and remove its media files. */
  async remove(id: string) {
    await this.db.transaction('rw', this.db.notes, this.db.media, async () => {
      const note = await this.db.notes.get(id);
      if (!note || note.deletedAt) return;
      const dead = tombstone(note, new Date());
      await this.db.media.bulkDelete(orphanedMedia(note, dead));
      await this.db.notes.put(dead);
    });
  }

  async putMedia(id: string, blob: Blob) {
    await this.db.media.put({ id, blob });
  }

  async getMedia(id: string) {
    return (await this.db.media.get(id))?.blob;
  }

  async removeMedia(id: string) {
    await this.db.media.delete(id);
  }
}

const blobToDataUrl = (b: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(b);
  });

/** Full backup including media as data URLs. */
export async function exportNotes(repo: NotesRepository, now = new Date()): Promise<NotesBundle> {
  const notes = await repo.list();
  const media: Record<string, string> = {};
  for (const n of notes) {
    for (const a of n.attachments) {
      if (!a.mediaId) continue;
      const blob = await repo.getMedia(a.mediaId);
      if (blob) media[a.mediaId] = await blobToDataUrl(blob);
    }
  }
  return makeBundle(notes, media, now);
}

export interface ImportSummary {
  added: number;
  updated: number;
  upToDate: number;
  /** Backup copies of notes deleted on this device after the backup (restorable with `restoreDeleted`). */
  deletedHere: Note[];
  /** Media from the backup (data URLs), needed to restore attachments of `deletedHere`. */
  media: Record<string, string>;
}

/** Merge a backup into the repository (newest wins). Deleted-here notes are reported, not restored. */
export async function importNotes(repo: NotesRepository, raw: string, infer?: ContextInference, fallback?: NoteContext): Promise<ImportSummary> {
  const bundle = parseBundle(raw, infer, fallback);
  // Newest edit wins: never overwrite a local note with an older copy from a backup.
  const local = await repo.list();
  const plan = planImport(local, bundle.notes);
  await writeWithMedia(repo, plan.write, bundle.media, local);
  return {
    added: plan.added,
    updated: plan.write.length - plan.added,
    upToDate: plan.skipped.length - plan.deletedHere.length,
    deletedHere: plan.deletedHere,
    media: bundle.media,
  };
}

/** Explicitly restore backup copies of notes that were deleted on this device. */
export async function restoreDeleted(repo: NotesRepository, notes: Note[], media: Record<string, string>): Promise<number> {
  const now = new Date();
  await writeWithMedia(repo, notes.map((n) => reviveNote(n, now)), media, await repo.list());
  return notes.length;
}

async function writeWithMedia(repo: NotesRepository, notes: Note[], media: Record<string, string>, local: Note[]): Promise<void> {
  const wanted = new Set(notes.flatMap((n) => n.attachments.map((x) => x.mediaId).filter(Boolean)));
  for (const [id, url] of Object.entries(media)) {
    if (wanted.has(id)) await repo.putMedia(id, await (await fetch(url)).blob());
  }
  const localById = new Map(local.map((n) => [n.id, n]));
  for (const n of notes) {
    // A replacement (or an imported deletion record) may drop files the local copy had.
    for (const m of orphanedMedia(localById.get(n.id), n)) await repo.removeMedia(m);
    await repo.save(n);
  }
}
