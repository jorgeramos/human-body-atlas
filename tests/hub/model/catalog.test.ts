import { describe, expect, it } from 'vitest';
import {
  allTags,
  filterModules,
  findModule,
  findSubject,
  ID_PATTERN,
  MODULE_ALIASES,
  MODULE_IDS,
  moduleForFeatures,
  moduleLevelsLabel,
  MODULES,
  noteContext,
  resolveModuleId,
  resolveRoute,
  resolveSubjectId,
  sortModules,
  SUBJECT_ALIASES,
  SUBJECT_IDS,
  SUBJECTS,
  toggleFavorite,
  validateCatalog,
  type LearningModule,
} from '../../../src/hub/model/catalog';

const ID = (c: string) => `mod_${c.repeat(14)}`;
const mod = (o: Partial<LearningModule>): LearningModule => ({ id: ID('A'), subject: SUBJECT_IDS.medicine, title: 'T', summary: 's', levels: ['g9'], status: 'planned', ...o });
const NO_ALIASES = { subjects: {}, modules: {}, routes: {} };

describe('catalog', () => {
  it('the shipped catalogue is valid, uses generated ids, and the atlas is available from grade 9', () => {
    expect(validateCatalog(SUBJECTS, MODULES)).toEqual([]);
    for (const s of SUBJECTS) expect(s.id).toMatch(ID_PATTERN.subject);
    for (const m of MODULES) expect(m.id).toMatch(ID_PATTERN.module);
    const atlas = findModule(MODULE_IDS.cardiovascular)!;
    expect(atlas.status).toBe('available');
    expect(atlas.levels).toContain('g9');
    expect(moduleLevelsLabel(atlas)).toBe('Grades 9–12 · College Y1–Y4 · Medical school');
  });

  it('legacy readable ids resolve to the generated ones (v0.1 data keeps working)', () => {
    expect(resolveModuleId('anatomy.cardiovascular')).toBe(MODULE_IDS.cardiovascular);
    expect(resolveSubjectId('medicine')).toBe(SUBJECT_IDS.medicine);
    expect(findModule('anatomy.cardiovascular')?.title).toBe('Cardiovascular system');
    expect(findSubject('medicine')?.name).toBe('Medicine & anatomy');
    expect(findModule('nope')).toBeUndefined();
    expect(findModule('x', MODULES, { x: MODULE_IDS.cell })?.title).toBe('The cell');
    expect(findSubject('y', SUBJECTS, { y: SUBJECT_IDS.math })?.name).toBe('Math');
    expect(Object.keys(MODULE_ALIASES)).toContain('anatomy.cardiovascular');
    expect(Object.keys(SUBJECT_ALIASES)).toContain('medicine');
  });

  it('routes resolve through route aliases', () => {
    expect(resolveRoute('/heart', { '/heart': '/anatomy/cardiovascular' })).toBe('/anatomy/cardiovascular');
    expect(resolveRoute('/x')).toBe('/x');
  });

  it('filters by level, subject, text, status, tag and favourites', () => {
    const ms = [
      mod({ id: ID('a'), levels: ['g9'], subject: SUBJECT_IDS.math, title: 'Algebra', tags: ['equations'], status: 'available', route: '/a' }),
      mod({ id: ID('b'), levels: ['c1'], subject: SUBJECT_IDS.science, title: 'Cells', tags: ['3D'] }),
    ];
    expect(filterModules(ms, {})).toHaveLength(2);
    expect(filterModules(ms, { level: 'c1' }).map((m) => m.title)).toEqual(['Cells']);
    expect(filterModules(ms, { subject: SUBJECT_IDS.math }).map((m) => m.title)).toEqual(['Algebra']);
    expect(filterModules(ms, { text: 'EQUATIONS' }).map((m) => m.title)).toEqual(['Algebra']);
    expect(filterModules(ms, { text: '  ' })).toHaveLength(2);
    expect(filterModules(ms, { status: 'planned' }).map((m) => m.title)).toEqual(['Cells']);
    expect(filterModules(ms, { tag: '3D' }).map((m) => m.title)).toEqual(['Cells']);
    expect(filterModules(ms, { favorites: new Set([ID('a')]) }).map((m) => m.title)).toEqual(['Algebra']);
    const untagged = mod({ title: 'Plain' });
    expect(filterModules([untagged], { tag: '3D' })).toEqual([]);
    expect(filterModules([untagged], { text: 'plain' })).toHaveLength(1);
  });

  it('sorts by title, subject order, and recommended (favourites, available, title)', () => {
    const ms = [
      mod({ id: ID('h'), title: 'History mod', subject: SUBJECT_IDS.history }),
      mod({ id: ID('m'), title: 'Math mod', subject: SUBJECT_IDS.math }),
      mod({ id: ID('a'), title: 'Anatomy', subject: SUBJECT_IDS.medicine, status: 'available', route: '/x' }),
      mod({ id: ID('u'), title: 'Unknown', subject: 'sub_zzzzzzzzzzzzzz' }),
    ];
    const t = (xs: LearningModule[]) => xs.map((m) => m.title);
    expect(t(sortModules(ms, 'title'))).toEqual(['Anatomy', 'History mod', 'Math mod', 'Unknown']);
    expect(t(sortModules(ms, 'subject'))).toEqual(['Anatomy', 'Math mod', 'History mod', 'Unknown']);
    expect(t(sortModules([ms[3]!, ms[0]!], 'subject'))).toEqual(['History mod', 'Unknown']);
    expect(t(sortModules([ms[0]!, ms[3]!], 'subject'))).toEqual(['History mod', 'Unknown']);
    const u2 = mod({ id: ID('v'), title: 'Another unknown', subject: 'sub_qqqqqqqqqqqqqq' });
    expect(t(sortModules([ms[3]!, u2], 'subject'))).toEqual(['Another unknown', 'Unknown']);
    expect(t(sortModules(ms, 'recommended', new Set([ID('m')])))).toEqual(['Math mod', 'Anatomy', 'History mod', 'Unknown']);
    expect(t(sortModules(ms))).toEqual(['Anatomy', 'History mod', 'Math mod', 'Unknown']);
    expect(t(sortModules([mod({ id: ID('p'), title: 'P' }), mod({ id: ID('q'), title: 'Q', status: 'available', route: '/q' })]))).toEqual(['Q', 'P']);
  });

  it('collects tags by frequency and toggles favourites', () => {
    expect(allTags([mod({ tags: ['b', 'a'] }), mod({ tags: ['a'] }), mod({})])).toEqual(['a', 'b']);
    expect(allTags([mod({ tags: ['z'] }), mod({ tags: ['y'] })])).toEqual(['y', 'z']);
    expect(toggleFavorite(['x'], 'y')).toEqual(['x', 'y']);
    expect(toggleFavorite(['x', 'y'], 'x')).toEqual(['y']);
  });

  it('infers the owning module from note feature ids', () => {
    expect(moduleForFeatures(['HRA_left_cardiac_atrium'])?.id).toBe(MODULE_IDS.cardiovascular);
    expect(moduleForFeatures(['unknown', 'cv.proc.wall-myocardium'])?.id).toBe(MODULE_IDS.cardiovascular);
    expect(moduleForFeatures(['unknown'])).toBeUndefined();
    expect(moduleForFeatures([])).toBeUndefined();
  });

  it('noteContext resolves retired ids, keeps subject-level notes, infers from features', () => {
    expect(noteContext({ module: 'anatomy.cardiovascular' }, [])).toEqual({ module: MODULE_IDS.cardiovascular });
    expect(noteContext({ subject: 'medicine' }, [])).toEqual({ subject: SUBJECT_IDS.medicine });
    expect(noteContext(undefined, ['HRA_mitral_valve'])).toEqual({ module: MODULE_IDS.cardiovascular });
    expect(noteContext({}, ['nothing'])).toBeUndefined();
  });

  it('validation reports every problem', () => {
    const errors = validateCatalog(
      [SUBJECTS[0]!, SUBJECTS[0]!, { ...SUBJECTS[1]!, id: 'science' }],
      [
        mod({ id: 'x', subject: 'nope', levels: [] }),
        mod({ id: ID('d'), levels: ['bad'], status: 'available' }),
        mod({ id: ID('d') }),
        mod({ id: ID('r'), route: 'no-slash' }),
        mod({ id: ID('s'), route: '/dup' }),
        mod({ id: ID('t'), route: '/dup' }),
      ],
      NO_ALIASES,
    );
    expect(errors).toEqual([
      `duplicate subject "${SUBJECT_IDS.medicine}"`,
      'subject "science" must be a generated sub_… id',
      'module "x" must be a generated mod_… id',
      'module "x" has unknown subject "nope"',
      'module "x" has no levels',
      `module "${ID('d')}" has unknown level "bad"`,
      `module "${ID('d')}" is available but has no route`,
      `duplicate module "${ID('d')}"`,
      `module "${ID('r')}" route must start with "/"`,
      'duplicate route "/dup"',
    ]);
  });

  it('validates alias tables (and accepts missing ones)', () => {
    const errors = validateCatalog(SUBJECTS, MODULES, {
      subjects: { [SUBJECT_IDS.medicine]: SUBJECT_IDS.science },
      modules: { 'gone.mod': 'missing' },
      routes: { '/old': '/anatomy/cardiovascular' },
    });
    expect(errors).toEqual([`subject alias "${SUBJECT_IDS.medicine}" is still a live id`, 'module alias "gone.mod" resolves to unknown "missing"']);
    expect(validateCatalog(SUBJECTS, MODULES, {})).toEqual([]);
  });
});
