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

export interface Note {
  id: string;
  title: string;
  /** Markdown-flavoured plain text. */
  body: string;
  /** e.g. Anatomy, Physiology, Pathology, Pharmacology. */
  subject: string;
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
}

export const DEFAULT_SUBJECTS = ['Anatomy', 'Physiology', 'Pathology', 'Pharmacology', 'Histology', 'Embryology', 'Clinical'];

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
    subject: partial.subject?.trim() ?? '',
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
  subject?: string;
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

export function filterNotes(notes: Note[], f: NoteFilter, expand: (feature: string) => string[] = (x) => [x]): Note[] {
  const q = f.text?.trim().toLowerCase();
  const tags = normalizeTags(f.tags ?? []);
  const features = f.feature ? new Set(expand(f.feature)) : null;
  return notes.filter((n) => {
    if (f.subject && n.subject !== f.subject) return false;
    if (f.sourceKind && n.source?.kind !== f.sourceKind) return false;
    if (f.from && n.studiedOn < f.from) return false;
    if (f.to && n.studiedOn > f.to) return false;
    if (f.hasMedia && n.attachments.length === 0) return false;
    if (tags.some((t) => !n.tags.includes(t))) return false;
    if (features && !n.features.some((x) => features.has(x))) return false;
    if (q) {
      const hay = [n.title, n.body, n.subject, n.source?.title ?? '', n.source?.detail ?? '', ...n.tags, ...n.attachments.map((a) => a.name)]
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
    subjects: count(notes.map((n) => n.subject)),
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
export interface NotesBundle {
  format: 'human-body-notes';
  version: 1;
  exportedAt: string;
  notes: Note[];
  media: Record<string, string>;
}

export function makeBundle(notes: Note[], media: Record<string, string>, now: Date): NotesBundle {
  return { format: 'human-body-notes', version: 1, exportedAt: now.toISOString(), notes, media };
}

export function parseBundle(raw: string): NotesBundle {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new Error('Not a valid JSON file');
  }
  const b = data as Partial<NotesBundle>;
  if (!b || b.format !== 'human-body-notes' || b.version !== 1 || !Array.isArray(b.notes)) {
    throw new Error('Not a Human Body notes backup');
  }
  const notes = b.notes.filter((n): n is Note => !!n && typeof n.id === 'string' && typeof n.title === 'string');
  return { format: 'human-body-notes', version: 1, exportedAt: String(b.exportedAt ?? ''), notes, media: b.media ?? {} };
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
