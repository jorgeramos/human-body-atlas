import { describe, expect, it } from 'vitest';
import {
  attachmentKind,
  canonicalFeatureIds,
  createNote,
  dateRange,
  DEFAULT_TOPICS,
  facets,
  filterNotes,
  groupByDay,
  isoDay,
  makeBundle,
  normalizeTag,
  normalizeTags,
  parseBundle,
  sortNotes,
  SOURCE_KINDS,
  updateNote,
  type Attachment,
  type Note,
} from '../../../src/core/model/notes';

const NOW = new Date(2026, 2, 5, 10, 30); // 5 Mar 2026, local time
const LATER = new Date(2026, 2, 6, 9, 0);
let counter = 0;
const ids = () => `id-${++counter}`;

const att = (name: string, over: Partial<Attachment> = {}): Attachment => ({
  id: name,
  kind: 'file',
  name,
  createdAt: NOW.toISOString(),
  ...over,
});

describe('notes: constants & helpers', () => {
  it('exposes subjects and source kinds', () => {
    expect(DEFAULT_TOPICS).toContain('Anatomy');
    expect(SOURCE_KINDS.map((s) => s.id)).toEqual(['class', 'book', 'article', 'video', 'website', 'other']);
  });

  it('isoDay pads month and day', () => {
    expect(isoDay(new Date(2026, 0, 7))).toBe('2026-01-07');
    expect(isoDay(new Date(2026, 10, 23))).toBe('2026-11-23');
  });

  it('normalizeTag / normalizeTags', () => {
    expect(normalizeTag('  #Heart Failure  ')).toBe('heart-failure');
    expect(normalizeTag('a   b\tc')).toBe('a-b-c');
    expect(normalizeTags(['#ECG', 'ecg', ' ', '', 'Heart  Sounds', 'heart-sounds', 'x'])).toEqual(['ecg', 'heart-sounds', 'x']);
  });
});

describe('createNote / updateNote', () => {
  it('fills defaults', () => {
    const n = createNote({}, NOW, () => 'gen');
    expect(n).toEqual({
      id: 'gen',
      title: 'Untitled note',
      body: '',
      topic: '',
      source: undefined,
      tags: [],
      features: [],
      attachments: [],
      studiedOn: '2026-03-05',
      createdAt: NOW.toISOString(),
      updatedAt: NOW.toISOString(),
    });
  });

  it('keeps and normalises provided values', () => {
    const a = att('x.png');
    const n = createNote(
      {
        id: 'given',
        title: '  Murmurs  ',
        body: 'body',
        topic: ' Physiology ',
        source: { kind: 'book', title: 'Guyton', detail: 'ch 9' },
        tags: ['#Valves', 'valves', 'S1 S2'],
        features: ['cv.heart', 'cv.heart', 'cv.lv'],
        attachments: [a],
        studiedOn: '2026-01-01',
        createdAt: '2025-12-31T00:00:00.000Z',
      },
      NOW,
      () => {
        throw new Error('should not be called');
      },
    );
    expect(n.id).toBe('given');
    expect(n.title).toBe('Murmurs');
    expect(n.topic).toBe('Physiology');
    expect(n.tags).toEqual(['valves', 's1-s2']);
    expect(n.features).toEqual(['cv.heart', 'cv.lv']);
    expect(n.attachments).toEqual([a]);
    expect(n.studiedOn).toBe('2026-01-01');
    expect(n.createdAt).toBe('2025-12-31T00:00:00.000Z');
    expect(n.updatedAt).toBe(NOW.toISOString());
    expect(createNote({ title: '   ' }, NOW, ids).title).toBe('Untitled note');
  });

  it('updateNote keeps id and createdAt, bumps updatedAt', () => {
    const n = createNote({ title: 'A', tags: ['x'] }, NOW, () => 'n1');
    const u = updateNote(n, { title: 'B', tags: ['#Y'] }, LATER);
    expect(u.id).toBe('n1');
    expect(u.createdAt).toBe(NOW.toISOString());
    expect(u.updatedAt).toBe(LATER.toISOString());
    expect(u.title).toBe('B');
    expect(u.tags).toEqual(['y']);
    expect(u.studiedOn).toBe(n.studiedOn);
    // Patch attempting to override id/createdAt is ignored.
    const sneaky = updateNote(n, { id: 'other', createdAt: 'x' } as Partial<Note>, LATER);
    expect(sneaky.id).toBe('n1');
    expect(sneaky.createdAt).toBe(NOW.toISOString());
  });

  it('updateNote falls back to the id generator only for a malformed note without id', () => {
    // With a well-typed Note the generator is never called (id is always passed through).
    const broken = { ...createNote({}, NOW, () => 'x'), id: undefined } as unknown as Note;
    expect(updateNote(broken, {}, LATER).id).toBeUndefined();
  });
});

describe('attachmentKind', () => {
  it.each([
    ['image/png', 'a.bin', 'image'],
    ['IMAGE/JPEG', 'a', 'image'],
    ['audio/mpeg', 'a', 'audio'],
    ['video/mp4', 'a', 'video'],
    ['application/pdf', 'a', 'pdf'],
    ['application/zip', 'a.zip', 'file'],
    ['model/gltf-binary', 'a', 'model3d'],
  ] as const)('by mime %s', (mime, name, kind) => {
    expect(attachmentKind(mime, name)).toBe(kind);
  });

  it.each([
    ...['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'heic'].map((e) => [e, 'image']),
    ...['mp3', 'm4a', 'wav', 'ogg', 'aac'].map((e) => [e, 'audio']),
    ...['mp4', 'mov', 'webm', 'mkv'].map((e) => [e, 'video']),
    ['pdf', 'pdf'],
    ['glb', 'model3d'],
    ['gltf', 'model3d'],
    ['docx', 'file'],
  ])('by extension .%s', (ext, kind) => {
    expect(attachmentKind(undefined, `File.Name.${ext!.toUpperCase()}`)).toBe(kind);
  });

  it('falls back to file with no extension or mime', () => {
    expect(attachmentKind(undefined, 'README')).toBe('file');
    expect(attachmentKind('', '')).toBe('file');
  });
});

describe('filterNotes / sortNotes / groupByDay / facets', () => {
  const mk = (p: Partial<Note>, at = NOW) => createNote(p, at, ids);
  const a = mk({
    title: 'Cardiac cycle',
    body: 'Wiggers diagram',
    topic: 'Physiology',
    source: { kind: 'class', title: 'Lecture 4', detail: 'Dr Smith' },
    tags: ['cycle', 'exam'],
    features: ['cv.left-ventricle'],
    studiedOn: '2026-03-05',
  });
  const b = mk({
    title: 'Coronaries',
    topic: 'Anatomy',
    source: { kind: 'book', title: 'Netter' },
    tags: ['exam'],
    features: ['cv.lad'],
    attachments: [att('lad-diagram.png', { kind: 'image' })],
    studiedOn: '2026-03-01',
  });
  const c = mk({ title: 'Misc', topic: 'Anatomy', studiedOn: '2026-03-05' }, LATER);
  const all = [b, a, c];
  const titles = (ns: Note[]) => ns.map((n) => n.title);

  it('empty filter returns all', () => {
    expect(filterNotes(all, {})).toHaveLength(3);
  });

  it('filters by subject, source kind, dates and media', () => {
    expect(titles(filterNotes(all, { topic: 'Anatomy' }))).toEqual(['Coronaries', 'Misc']);
    expect(titles(filterNotes(all, { sourceKind: 'book' }))).toEqual(['Coronaries']);
    expect(titles(filterNotes(all, { from: '2026-03-02' }))).toEqual(['Cardiac cycle', 'Misc']);
    expect(titles(filterNotes(all, { to: '2026-03-04' }))).toEqual(['Coronaries']);
    expect(titles(filterNotes(all, { from: '2026-03-01', to: '2026-03-01' }))).toEqual(['Coronaries']);
    expect(titles(filterNotes(all, { hasMedia: true }))).toEqual(['Coronaries']);
    expect(filterNotes(all, { hasMedia: false })).toHaveLength(3);
  });

  it('filters by tags (all required, normalised)', () => {
    expect(titles(filterNotes(all, { tags: ['#Exam'] }))).toEqual(['Coronaries', 'Cardiac cycle']);
    expect(titles(filterNotes(all, { tags: ['exam', 'cycle'] }))).toEqual(['Cardiac cycle']);
    expect(filterNotes(all, { tags: ['nope'] })).toEqual([]);
  });

  it('filters by feature, with optional expansion', () => {
    expect(titles(filterNotes(all, { feature: 'cv.lad' }))).toEqual(['Coronaries']);
    expect(filterNotes(all, { feature: 'cv.coronaries' })).toEqual([]);
    const expand = (f: string) => (f === 'cv.coronaries' ? ['cv.coronaries', 'cv.lad', 'cv.rca'] : [f]);
    expect(titles(filterNotes(all, { feature: 'cv.coronaries' }, expand))).toEqual(['Coronaries']);
  });

  it('filters by free text over title, body, subject, source, tags, attachment names', () => {
    expect(titles(filterNotes(all, { text: '  WIGGERS ' }))).toEqual(['Cardiac cycle']);
    expect(titles(filterNotes(all, { text: 'dr smith' }))).toEqual(['Cardiac cycle']);
    expect(titles(filterNotes(all, { text: 'netter' }))).toEqual(['Coronaries']);
    expect(titles(filterNotes(all, { text: 'diagram.png' }))).toEqual(['Coronaries']);
    expect(titles(filterNotes(all, { text: 'anatomy' }))).toEqual(['Coronaries', 'Misc']);
    expect(titles(filterNotes(all, { text: 'cycle' }))).toEqual(['Cardiac cycle']);
    expect(filterNotes(all, { text: 'zzz' })).toEqual([]);
    expect(filterNotes(all, { text: '   ' })).toHaveLength(3);
  });

  it('sortNotes: newest study day, then latest edit; non-mutating', () => {
    const sorted = sortNotes(all);
    expect(titles(sorted)).toEqual(['Misc', 'Cardiac cycle', 'Coronaries']);
    expect(titles(all)).toEqual(['Coronaries', 'Cardiac cycle', 'Misc']);
  });

  it('groupByDay', () => {
    expect(groupByDay(all).map((g) => [g.day, titles(g.notes)])).toEqual([
      ['2026-03-05', ['Misc', 'Cardiac cycle']],
      ['2026-03-01', ['Coronaries']],
    ]);
    expect(groupByDay([])).toEqual([]);
  });

  it('facets count and sort by count then value, skipping blanks', () => {
    const f = facets(all);
    expect(f.topics).toEqual([
      { value: 'Anatomy', count: 2 },
      { value: 'Physiology', count: 1 },
    ]);
    expect(f.tags).toEqual([
      { value: 'exam', count: 2 },
      { value: 'cycle', count: 1 },
    ]);
    expect(f.features).toEqual([
      { value: 'cv.lad', count: 1 },
      { value: 'cv.left-ventricle', count: 1 },
    ]);
    expect(f.sources).toEqual([
      { value: 'Lecture 4', count: 1 },
      { value: 'Netter', count: 1 },
    ]);
  });
});

describe('dateRange', () => {
  const today = new Date(2026, 2, 5, 15, 0);
  it.each([
    ['all', {}],
    ['today', { from: '2026-03-05', to: '2026-03-05' }],
    ['week', { from: '2026-02-27', to: '2026-03-05' }],
    ['month', { from: '2026-02-04', to: '2026-03-05' }],
    ['year', { from: '2025-03-06', to: '2026-03-05' }],
  ] as const)('%s', (preset, expected) => {
    expect(dateRange(preset, today)).toEqual(expected);
  });

  it('does not mutate the input date', () => {
    const d = new Date(2026, 2, 5);
    dateRange('year', d);
    expect(isoDay(d)).toBe('2026-03-05');
  });
});

describe('bundles', () => {
  const note = createNote({ title: 'N', context: { module: 'mod_x' } }, NOW, () => 'n1');

  it('makeBundle → parseBundle round-trips (v2)', () => {
    const bundle = makeBundle([note], { m1: 'data:,x' }, NOW);
    expect(bundle).toEqual({ format: 'study-hub-notes', version: 2, exportedAt: NOW.toISOString(), notes: [note], media: { m1: 'data:,x' } });
    expect(parseBundle(JSON.stringify(bundle))).toEqual(bundle);
  });

  it('rejects invalid JSON', () => {
    expect(() => parseBundle('{nope')).toThrow('Not a valid JSON file');
  });

  it.each([
    ['null', 'null'],
    ['wrong format', JSON.stringify({ format: 'x', version: 1, notes: [] })],
    ['missing format', JSON.stringify({ version: 1, notes: [] })],
    ['unknown version', JSON.stringify({ format: 'study-hub-notes', version: 3, notes: [] })],
    ['notes not an array', JSON.stringify({ format: 'human-body-notes', version: 1, notes: {} })],
  ])('rejects %s', (_label, raw) => {
    expect(() => parseBundle(raw)).toThrow('Not a Study Hub notes backup');
  });

  it('reads legacy v1 backups: subject → topic, canonical features, context inferred', () => {
    const legacy = { id: 'L', title: 'Old', body: '', subject: 'Physiology', tags: ['x'], features: ['VH_M_aortic_arch'], attachments: [], studiedOn: '2026-12-10', createdAt: 't', updatedAt: 't' };
    const raw = JSON.stringify({ format: 'human-body-notes', version: 1, notes: [legacy, null, { id: 1, title: 'x' }, { id: 'ok', title: 2 }, { id: 'ok2', title: 'T' }] });
    const infer = (c: { module?: string } | undefined, f: string[]) => c ?? (f.some((x) => x.startsWith('HRA_')) ? { module: 'mod_cv' } : undefined);
    const b = parseBundle(raw, infer, { module: 'mod_default' });
    expect(b.notes.map((n) => n.id)).toEqual(['L', 'ok2']);
    const l = b.notes[0]!;
    expect(l.topic).toBe('Physiology');
    expect('subject' in l).toBe(false);
    expect(l.features).toEqual(['HRA_aortic_arch']);
    expect(l.context).toEqual({ module: 'mod_cv' });
    // no features → fallback context; missing arrays defaulted
    expect(b.notes[1]).toMatchObject({ topic: '', tags: [], attachments: [], features: [], context: { module: 'mod_default' } });
    expect(b.exportedAt).toBe('');
    expect(b.media).toEqual({});
  });

  it('default inference keeps existing context; stringifies exportedAt', () => {
    const raw = JSON.stringify({ format: 'study-hub-notes', version: 2, exportedAt: 123, notes: [note] });
    const b = parseBundle(raw);
    expect(b.exportedAt).toBe('123');
    expect(b.notes[0]!.context).toEqual({ module: 'mod_x' });
  });
});

describe('module filter', () => {
  it('filters by (alias-resolved) module id', () => {
    const a = createNote({ context: { module: 'old' } }, NOW, () => 'a');
    const b = createNote({ context: { subject: 'sub_x' } }, NOW, () => 'b');
    expect(filterNotes([a, b], { module: 'new' }, undefined, (id) => (id === 'old' ? 'new' : id)).map((n) => n.id)).toEqual(['a']);
    expect(filterNotes([a, b], { module: 'old' }).map((n) => n.id)).toEqual(['a']);
  });
});

describe('canonicalFeatureIds', () => {
  it('maps legacy sex-specific HRA ids to canonical ones and de-duplicates', () => {
    expect(canonicalFeatureIds(['VH_M_aortic_arch', 'VH_F_aortic_arch', 'cv.wall', 'HRA_x'])).toEqual(['HRA_aortic_arch', 'cv.wall', 'HRA_x']);
  });
});

import { backupStatus } from '../../../src/core/model/notes';

describe('backupStatus', () => {
  const n = (updatedAt: string) => ({ ...createNote({}, new Date(updatedAt), () => updatedAt), updatedAt });
  const now = new Date('2026-12-20T00:00:00Z');
  it('classifies backup freshness', () => {
    expect(backupStatus([], null, now)).toBe('none-needed');
    expect(backupStatus([n('2026-12-01T00:00:00Z')], null, now)).toBe('never');
    expect(backupStatus([n('2026-12-05T00:00:00Z')], '2026-12-10T00:00:00Z', now)).toBe('ok');
    expect(backupStatus([n('2026-12-15T00:00:00Z')], '2026-12-10T00:00:00Z', now)).toBe('stale');
    expect(backupStatus([n('2026-12-15T00:00:00Z')], '2026-12-14T00:00:00Z', now)).toBe('ok');
  });
});

import { planImport } from '../../../src/core/model/notes';

describe('planImport', () => {
  it('writes new and strictly newer notes, skips same-age or older', () => {
    const mk = (id: string, updatedAt: string) => ({ ...createNote({ title: id }, NOW, () => id), updatedAt });
    const local = [mk('a', '2026-01-02'), mk('b', '2026-01-02')];
    const plan = planImport(local, [mk('a', '2026-01-01'), mk('b', '2026-01-03'), mk('c', '2026-01-01'), mk('a2', '2026-01-02')]);
    expect(plan.write.map((n) => n.id)).toEqual(['b', 'c', 'a2']);
    expect(plan.added).toBe(2);
    expect(plan.skipped.map((n) => n.id)).toEqual(['a']);
    expect(plan.deletedHere).toEqual([]);
    expect(planImport(local, [mk('a', '2026-01-02')]).skipped).toHaveLength(1);
  });
});

import { selectAllState, toggleAllVisible } from '../../../src/core/model/notes';

describe('bulk selection', () => {
  it('computes tri-state and toggles all visible', () => {
    expect(selectAllState(['a', 'b'], new Set())).toBe('none');
    expect(selectAllState(['a', 'b'], new Set(['a', 'z']))).toBe('some');
    expect(selectAllState(['a', 'b'], new Set(['a', 'b']))).toBe('all');
    expect([...toggleAllVisible(['a', 'b'], new Set(['z']))].sort()).toEqual(['a', 'b', 'z']);
    expect([...toggleAllVisible(['a', 'b'], new Set(['a', 'b', 'z']))]).toEqual(['z']);
    expect([...toggleAllVisible([], new Set(['z']))]).toEqual(['z']);
  });
});

import { isDeleted, liveNotes, orphanedMedia, tombstone } from '../../../src/core/model/notes';

describe('deletion records', () => {
  const att = (mediaId?: string) => ({ id: `a-${mediaId}`, kind: 'image' as const, name: 'x', mediaId, createdAt: 't' });
  it('tombstone wipes content, keeps identity/context, stamps deletedAt = updatedAt', () => {
    const n = createNote({ title: 'T', body: 'B', topic: 'P', tags: ['x'], features: ['f'], attachments: [att('m1')], context: { module: 'mod_x' } }, NOW, () => 'n');
    const t = tombstone(n, LATER);
    expect(t).toEqual({
      id: 'n', title: '', body: '', topic: '', tags: [], features: [], attachments: [],
      context: { module: 'mod_x' }, studiedOn: n.studiedOn, createdAt: n.createdAt,
      updatedAt: LATER.toISOString(), deletedAt: LATER.toISOString(),
    });
    expect(isDeleted(t)).toBe(true);
    expect(isDeleted(n)).toBe(false);
    expect(liveNotes([n, t])).toEqual([n]);
  });

  it('newest wins between a deletion and an edit', () => {
    const n = createNote({ title: 'T' }, NOW, () => 'n');
    const del = tombstone(n, LATER);
    expect(planImport([n], [del]).write).toEqual([del]); // newer deletion applies
    expect(planImport([del], [n]).skipped).toEqual([n]); // older copy can't resurrect
    const edited = { ...n, title: 'edited later', updatedAt: new Date(LATER.getTime() + 1000).toISOString() };
    expect(planImport([del], [edited]).write).toEqual([edited]); // edit after deletion wins
  });

  it('finds media orphaned by a replacement', () => {
    expect(orphanedMedia({ attachments: [att('m1'), att('m2'), att(undefined)] }, { attachments: [att('m2')] })).toEqual(['m1']);
    expect(orphanedMedia(undefined, { attachments: [] })).toEqual([]);
  });
});

import { expiredTrash, isTrashed, moveToTrash, restoreFromTrash, TRASH_DAYS, trashDaysLeft, trashedNotes } from '../../../src/core/model/notes';

describe('trash', () => {
  const day = 86_400_000;
  const base = createNote({ title: 'T' }, NOW, () => 'n');
  it('moving to trash hides from live, keeps content, bumps updatedAt; restore reverses', () => {
    const t = moveToTrash(base, LATER);
    expect(t).toMatchObject({ title: 'T', trashedAt: LATER.toISOString(), updatedAt: LATER.toISOString() });
    expect(isTrashed(t)).toBe(true);
    expect(liveNotes([base, t])).toEqual([base]);
    const later2 = new Date(LATER.getTime() + 1000);
    const r = restoreFromTrash(t, later2);
    expect('trashedAt' in r).toBe(false);
    expect(r.updatedAt).toBe(later2.toISOString());
    expect(isTrashed(r)).toBe(false);
    expect(isTrashed(tombstone(t, later2))).toBe(false);
    expect(planImport([t], [r]).write).toEqual([r]); // a restore elsewhere wins over the older trash state
  });

  it('days left and expiry after the grace period', () => {
    const t = moveToTrash(base, NOW);
    expect(trashDaysLeft(t, NOW)).toBe(TRASH_DAYS);
    expect(trashDaysLeft(t, new Date(NOW.getTime() + 29.5 * day))).toBe(1);
    expect(trashDaysLeft(t, new Date(NOW.getTime() + 40 * day))).toBe(0);
    expect(trashDaysLeft(base, NOW)).toBe(TRASH_DAYS);
    expect(expiredTrash([t, base], new Date(NOW.getTime() + 29 * day))).toEqual([]);
    expect(expiredTrash([t, base], new Date(NOW.getTime() + 30 * day))).toEqual([t]);
  });

  it('lists trashed notes newest first, excluding live and deleted', () => {
    const a = moveToTrash({ ...base, id: 'a' }, NOW);
    const b = moveToTrash({ ...base, id: 'b' }, LATER);
    expect(trashedNotes([a, base, b, tombstone(base, LATER)]).map((n) => n.id)).toEqual(['b', 'a']);
  });
});

import { reviveNote } from '../../../src/core/model/notes';

describe('deleted here → restore anyway', () => {
  it('classifies backup copies blocked by a newer local deletion, and revives them as newest', () => {
    const n = createNote({ title: 'Keep me' }, NOW, () => 'n');
    const localDeleted = tombstone(n, LATER);
    const plan = planImport([localDeleted], [n, tombstone(n, NOW)]);
    expect(plan.write).toEqual([]);
    expect(plan.deletedHere).toEqual([n]); // the backup's deletion record isn't listed as restorable
    const later = new Date(LATER.getTime() + 5000);
    const revived = reviveNote({ ...moveToTrash(n, NOW) }, later);
    expect(revived).toMatchObject({ title: 'Keep me', updatedAt: later.toISOString() });
    expect('trashedAt' in revived || 'deletedAt' in revived).toBe(false);
    expect(planImport([localDeleted], [revived]).write).toEqual([revived]);
  });
});
