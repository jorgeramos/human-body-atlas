/**
 * Personal study notes — the user's own notes from class, books and other
 * resources. Deliberately separate from the module's reference content.
 *
 * Pure model: creation, normalisation, filtering, grouping, facets and
 * (de)serialisation. Persistence lives in core/storage.
 */

/** `model3d` = user-supplied glTF/GLB file; `scene` = built-in interactive 3D exhibit. */
export type AttachmentKind = 'image' | 'audio' | 'video' | 'pdf' | 'model3d' | 'scene' | 'file' | 'link';

export interface Attachment {
  id: string;
  kind: AttachmentKind;
  name: string;
  mime?: string;
  size?: number;
  /** For `link` attachments. */
  url?: string;
  /** Key of the stored blob (media store) for file attachments. */
  mediaId?: string;
  /** Built-in exhibit id (kind `scene`). */
  sceneId?: string;
  createdAt: string;
}

export type SourceKind = 'class' | 'book' | 'article' | 'video' | 'website' | 'other';

export const SOURCE_KINDS: { id: SourceKind; label: string }[] = [
  { id: 'class', label: 'Class / lecture' },
  { id: 'book', label: 'Book' },
  { id: 'article', label: 'Article / paper' },
  { id: 'video', label: 'Video' },
  { id: 'website', label: 'Website' },
  { id: 'other', label: 'Other' },
];

export interface NoteSource {
  kind: SourceKind;
  /** e.g. "Guyton & Hall", "Cardio block — Lecture 4". */
  title: string;
  /** Chapter, page, timestamp, lecturer… */
  detail?: string;
}

/**
 * Where a note belongs, by PERMANENT opaque hub ids (never names):
 *  - `module` when the note was written in / about a module (its subject is derived from the module,
 *    so moving a module to another subject never makes notes stale);
 *  - `subject` only for subject-level notes with no module.
 */
export interface NoteContext {
  module?: string;
  subject?: string;
}

export interface Note {
  id: string;
  title: string;
  /** Markdown-flavoured plain text. */
  body: string;
  /** Free-text topic/discipline, e.g. Anatomy, Physiology, Pathology (was `subject` in v1). */
  topic: string;
  /**
   * Where the note belongs in the hub — PERMANENT ids (resolved through the catalogue's
   * aliases), never display names. Optional only for legacy data before normalisation.
   */
  context?: NoteContext;
  source?: NoteSource;
  /** Free labels, normalised to lowercase kebab-ish form. */
  tags: string[];
  /** Linked 3D feature ids (structure / node ids). */
  features: string[];
  attachments: Attachment[];
  /** The day it was studied (YYYY-MM-DD), defaults to creation day. */
  studiedOn: string;
  createdAt: string;
  updatedAt: string;
  /**
   * Deletion record ("tombstone"): set when the note is deleted. Content is wiped, but the record
   * stays (and is exported) so deletions propagate through imports/sync with newest-wins.
   */
  deletedAt?: string;
  /** In the Trash since this time (content kept, restorable until purged after TRASH_DAYS). */
  trashedAt?: string;
}

export const DEFAULT_TOPICS = ['Anatomy', 'Physiology', 'Pathology', 'Pharmacology', 'Histology', 'Embryology', 'Clinical'];

export type IdGen = () => string;

export const isoDay = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function normalizeTag(tag: string): string {
  return tag
    .trim()
    .replace(/^#/, '')
    .toLowerCase()
    .replace(/\s+/g, '-');
}

export function normalizeTags(tags: string[]): string[] {
  const out: string[] = [];
  for (const t of tags) {
    const n = normalizeTag(t);
    if (n && !out.includes(n)) out.push(n);
  }
  return out;
}

const uniq = (xs: string[]) => [...new Set(xs)];

export function createNote(partial: Partial<Note>, now: Date, id: IdGen): Note {
  const ts = now.toISOString();
  return {
    id: partial.id ?? id(),
    title: partial.title?.trim() || 'Untitled note',
    body: partial.body ?? '',
    topic: partial.topic?.trim() ?? '',
    context: partial.context,
    source: partial.source,
    tags: normalizeTags(partial.tags ?? []),
    features: uniq(partial.features ?? []),
    attachments: partial.attachments ?? [],
    studiedOn: partial.studiedOn ?? isoDay(now),
    createdAt: partial.createdAt ?? ts,
    updatedAt: ts,
  };
}

export function updateNote(note: Note, patch: Partial<Omit<Note, 'id' | 'createdAt'>>, now: Date): Note {
  return createNote({ ...note, ...patch, id: note.id, createdAt: note.createdAt }, now, () => note.id);
}

export function attachmentKind(mime: string | undefined, name: string): AttachmentKind {
  const m = (mime ?? '').toLowerCase();
  const lower = name.toLowerCase();
  const ext = lower.slice(lower.lastIndexOf('.') + 1);
  if (m.startsWith('image/') || ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'heic'].includes(ext)) return 'image';
  if (m.startsWith('audio/') || ['mp3', 'm4a', 'wav', 'ogg', 'aac'].includes(ext)) return 'audio';
  if (m.startsWith('video/') || ['mp4', 'mov', 'webm', 'mkv'].includes(ext)) return 'video';
  if (m === 'application/pdf' || ext === 'pdf') return 'pdf';
  if (m.startsWith('model/gltf') || ['glb', 'gltf'].includes(ext)) return 'model3d';
  return 'file';
}

export interface NoteFilter {
  text?: string;
  topic?: string;
  /** Hub module id (already alias-resolved by the caller). */
  module?: string;
  /** Note must carry every tag listed. */
  tags?: string[];
  /** Note must be linked to this feature (or, with `expand`, any of its equivalents/descendants). */
  feature?: string;
  sourceKind?: SourceKind;
  /** Inclusive YYYY-MM-DD bounds on `studiedOn`. */
  from?: string;
  to?: string;
  hasMedia?: boolean;
}

export function filterNotes(
  notes: Note[],
  f: NoteFilter,
  expand: (feature: string) => string[] = (x) => [x],
  resolveModule: (id: string) => string = (x) => x,
): Note[] {
  const q = f.text?.trim().toLowerCase();
  const tags = normalizeTags(f.tags ?? []);
  const features = f.feature ? new Set(expand(f.feature)) : null;
  return notes.filter((n) => {
    if (f.topic && n.topic !== f.topic) return false;
    if (f.module && (!n.context?.module || resolveModule(n.context.module) !== f.module)) return false;
    if (f.sourceKind && n.source?.kind !== f.sourceKind) return false;
    if (f.from && n.studiedOn < f.from) return false;
    if (f.to && n.studiedOn > f.to) return false;
    if (f.hasMedia && n.attachments.length === 0) return false;
    if (tags.some((t) => !n.tags.includes(t))) return false;
    if (features && !n.features.some((x) => features.has(x))) return false;
    if (q) {
      const hay = [n.title, n.body, n.topic, n.source?.title ?? '', n.source?.detail ?? '', ...n.tags, ...n.attachments.map((a) => a.name)]
        .join('\n')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

/** Newest first by study day, then by last edit. */
export function sortNotes(notes: Note[]): Note[] {
  return [...notes].sort((a, b) => b.studiedOn.localeCompare(a.studiedOn) || b.updatedAt.localeCompare(a.updatedAt));
}

export function groupByDay(notes: Note[]): { day: string; notes: Note[] }[] {
  const groups: { day: string; notes: Note[] }[] = [];
  for (const n of sortNotes(notes)) {
    const last = groups[groups.length - 1];
    if (last && last.day === n.studiedOn) last.notes.push(n);
    else groups.push({ day: n.studiedOn, notes: [n] });
  }
  return groups;
}

export type Facet = { value: string; count: number };

function count(values: string[]): Facet[] {
  const m = new Map<string, number>();
  for (const v of values) if (v) m.set(v, (m.get(v) ?? 0) + 1);
  return [...m].map(([value, c]) => ({ value, count: c })).sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
}

export function facets(notes: Note[]) {
  return {
    topics: count(notes.map((n) => n.topic)),
    modules: count(notes.map((n) => n.context?.module ?? '')),
    tags: count(notes.flatMap((n) => n.tags)),
    features: count(notes.flatMap((n) => n.features)),
    sources: count(notes.map((n) => n.source?.title ?? '')),
  };
}

export type DatePreset = 'all' | 'today' | 'week' | 'month' | 'year';

export function dateRange(preset: DatePreset, today: Date): { from?: string; to?: string } {
  if (preset === 'all') return {};
  const to = isoDay(today);
  const d = new Date(today);
  if (preset === 'week') d.setDate(d.getDate() - 6);
  else if (preset === 'month') d.setDate(d.getDate() - 29);
  else if (preset === 'year') d.setDate(d.getDate() - 364);
  return { from: isoDay(d), to };
}

/** Portable backup format. Media blobs are carried as data URLs. */
export const BUNDLE_FORMAT = 'study-hub-notes';
/** Formats we can read (the first is the legacy name). */
const READABLE_FORMATS = ['human-body-notes', BUNDLE_FORMAT];

export interface NotesBundle {
  format: typeof BUNDLE_FORMAT;
  version: 2;
  exportedAt: string;
  notes: Note[];
  media: Record<string, string>;
}

export function makeBundle(notes: Note[], media: Record<string, string>, now: Date): NotesBundle {
  return { format: BUNDLE_FORMAT, version: 2, exportedAt: now.toISOString(), notes, media };
}

/**
 * Normalise a note's context (resolve retired ids through aliases, or infer it from linked
 * features). Supplied by the hub catalogue so this model stays independent of it.
 */
export type ContextInference = (existing: NoteContext | undefined, features: string[]) => NoteContext | undefined;

/**
 * Bring any stored/imported note (v1 or v2 shape) to the current shape:
 * `subject` → `topic`, canonical feature ids, and a `context` (inferred if missing).
 */
export function normalizeNote(raw: Note & { subject?: string }, infer: ContextInference, fallback?: NoteContext): Note {
  // v1 notes used `subject` for the free-text topic.
  const { subject, ...rest } = raw;
  const features = canonicalFeatureIds(rest.features ?? []);
  return {
    ...rest,
    topic: rest.topic ?? subject ?? '',
    tags: rest.tags ?? [],
    attachments: rest.attachments ?? [],
    features,
    context: infer(rest.context, features) ?? fallback,
  };
}

/** Parse a backup (v1 "human-body-notes" or v2 "study-hub-notes"), normalising every note. */
export function parseBundle(raw: string, infer: ContextInference = (c) => c, fallback?: NoteContext): NotesBundle {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new Error('Not a valid JSON file');
  }
  const b = data as { format?: string; version?: number; notes?: unknown; exportedAt?: string; media?: Record<string, string> };
  if (!b || !READABLE_FORMATS.includes(b.format ?? '') || (b.version !== 1 && b.version !== 2) || !Array.isArray(b.notes)) {
    throw new Error('Not a Study Hub notes backup');
  }
  const notes = (b.notes as (Note & { subject?: string })[])
    .filter((n) => !!n && typeof n.id === 'string' && typeof n.title === 'string')
    .map((n) => normalizeNote(n, infer, fallback));
  return { format: BUNDLE_FORMAT, version: 2, exportedAt: String(b.exportedAt ?? ''), notes, media: b.media ?? {} };
}

/** Legacy sex-specific HRA node ids (VH_M_x / VH_F_x) → canonical HRA_x, de-duplicated. */
export function canonicalFeatureIds(features: string[]): string[] {
  return [...new Set(features.map((f) => f.replace(/^VH_[MF]_/, 'HRA_')))];
}

export type BackupStatus = 'none-needed' | 'never' | 'stale' | 'ok';

/**
 * Should we nudge the user to export a backup?
 *  - none-needed: no notes yet
 *  - never: notes exist but no export recorded
 *  - stale: notes changed since the last export AND the export is older than `days`
 *  - ok otherwise
 */
export function backupStatus(notes: Note[], lastExport: string | null, now: Date, days = 7): BackupStatus {
  if (notes.length === 0) return 'none-needed';
  if (!lastExport) return 'never';
  const changed = notes.some((n) => n.updatedAt > lastExport);
  const ageDays = (now.getTime() - new Date(lastExport).getTime()) / 86_400_000;
  return changed && ageDays >= days ? 'stale' : 'ok';
}

export interface ImportPlan {
  /** Notes to write (new, or newer than the local copy). */
  write: Note[];
  /** Notes skipped because the local copy is the same age or newer. */
  skipped: Note[];
  /** Subset of `skipped`: deleted on this device after the backup copy was made (restorable on request). */
  deletedHere: Note[];
  /** How many of `write` are new on this device (the rest update existing notes). */
  added: number;
}

/** Merge rule for imports/sync: a note is written only if it's new or strictly newer (`updatedAt`). */
export function planImport(local: readonly Note[], incoming: readonly Note[]): ImportPlan {
  const byId = new Map(local.map((n) => [n.id, n]));
  const write: Note[] = [];
  const skipped: Note[] = [];
  const deletedHere: Note[] = [];
  let added = 0;
  for (const n of incoming) {
    const existing = byId.get(n.id);
    if (!existing || n.updatedAt > existing.updatedAt) {
      write.push(n);
      if (!existing) added++;
    } else {
      skipped.push(n);
      if (existing.deletedAt && !n.deletedAt) deletedHere.push(n);
    }
  }
  return { write, skipped, deletedHere, added };
}

/**
 * Explicitly bring back notes from a backup that were deleted on this device: the backup copy
 * becomes the newest version (so the restore wins everywhere), out of Trash.
 */
export function reviveNote(n: Note, now: Date): Note {
  const { deletedAt: _d, trashedAt: _t, ...rest } = n;
  return { ...rest, updatedAt: now.toISOString() };
}

export type SelectAllState = 'none' | 'some' | 'all';

/** Tri-state of a "select all shown" checkbox. */
export function selectAllState(visible: readonly string[], selected: ReadonlySet<string>): SelectAllState {
  const n = visible.filter((id) => selected.has(id)).length;
  return n === 0 ? 'none' : n === visible.length ? 'all' : 'some';
}

/** Toggle "select all shown": if all visible are selected, unselect them; otherwise select them all. */
export function toggleAllVisible(visible: readonly string[], selected: ReadonlySet<string>): Set<string> {
  const next = new Set(selected);
  if (visible.length > 0 && selectAllState(visible, selected) === 'all') for (const id of visible) next.delete(id);
  else for (const id of visible) next.add(id);
  return next;
}

export const isDeleted = (n: Pick<Note, 'deletedAt'>): boolean => !!n.deletedAt;

/** Notes that are neither in the Trash nor deletion records. */
export function liveNotes<T extends Pick<Note, 'deletedAt' | 'trashedAt'>>(notes: readonly T[]): T[] {
  return notes.filter((n) => !n.deletedAt && !n.trashedAt);
}

// ── Trash (30-day grace period) ───────────────────────────────────────────────

export const TRASH_DAYS = 30;
const DAY = 86_400_000;

export const isTrashed = (n: Pick<Note, 'deletedAt' | 'trashedAt'>): boolean => !!n.trashedAt && !n.deletedAt;

/** Notes currently in the Trash, most recently trashed first. */
export function trashedNotes(notes: readonly Note[]): Note[] {
  return notes.filter(isTrashed).sort((a, b) => b.trashedAt!.localeCompare(a.trashedAt!));
}

export function moveToTrash(n: Note, now: Date): Note {
  const ts = now.toISOString();
  return { ...n, trashedAt: ts, updatedAt: ts };
}

export function restoreFromTrash(n: Note, now: Date): Note {
  const { trashedAt: _gone, ...rest } = n;
  return { ...rest, updatedAt: now.toISOString() };
}

/** Whole days left before a trashed note is permanently deleted (0 = due now). */
export function trashDaysLeft(n: Pick<Note, 'trashedAt'>, now: Date, days = TRASH_DAYS): number {
  if (!n.trashedAt) return days;
  const left = (new Date(n.trashedAt).getTime() + days * DAY - now.getTime()) / DAY;
  return Math.max(0, Math.ceil(left));
}

/** Trashed notes whose grace period has ended (to be turned into deletion records). */
export function expiredTrash(notes: readonly Note[], now: Date, days = TRASH_DAYS): Note[] {
  return notes.filter((n) => isTrashed(n) && now.getTime() - new Date(n.trashedAt!).getTime() >= days * DAY);
}

/**
 * Turn a note into a deletion record: content, links and attachments are wiped (privacy),
 * identity, context and timestamps are kept so the deletion wins over older copies.
 */
export function tombstone(n: Note, now: Date): Note {
  const ts = now.toISOString();
  return {
    id: n.id,
    title: '',
    body: '',
    topic: '',
    tags: [],
    features: [],
    attachments: [],
    context: n.context,
    studiedOn: n.studiedOn,
    createdAt: n.createdAt,
    updatedAt: ts,
    deletedAt: ts,
  };
}

/** Media ids referenced by `before` but not by `after` (to remove when a note is replaced/deleted). */
export function orphanedMedia(before: Pick<Note, 'attachments'> | undefined, after: Pick<Note, 'attachments'>): string[] {
  const keep = new Set(after.attachments.map((a) => a.mediaId).filter(Boolean));
  return (before?.attachments ?? []).map((a) => a.mediaId).filter((m): m is string => !!m && !keep.has(m));
}
