import { describe, expect, it } from 'vitest';
import { allTags, filterModules, moduleLevelsLabel, MODULES, sortModules, SUBJECTS, toggleFavorite, validateCatalog, type LearningModule } from '../../../src/hub/model/catalog';

const mod = (o: Partial<LearningModule>): LearningModule => ({ id: 'm', subject: 'medicine', title: 'T', summary: 's', levels: ['g9'], status: 'planned', ...o });

describe('catalog', () => {
  it('the shipped catalogue is valid and has the atlas available', () => {
    expect(validateCatalog(SUBJECTS, MODULES)).toEqual([]);
    const atlas = MODULES.find((m) => m.id === 'anatomy.cardiovascular')!;
    expect(atlas.status).toBe('available');
    expect(moduleLevelsLabel(atlas)).toBe('Grades 9–12 · College Y1–Y4 · Medical school');
    expect(atlas.levels).toContain('g9');
  });

  it('filters by level, subject and text', () => {
    const ms = [mod({ id: 'a', levels: ['g9'], subject: 'math', title: 'Algebra', tags: ['equations'] }), mod({ id: 'b', levels: ['c1'], subject: 'science', title: 'Cells' })];
    expect(filterModules(ms, {}).map((m) => m.id)).toEqual(['a', 'b']);
    expect(filterModules(ms, { level: 'c1' }).map((m) => m.id)).toEqual(['b']);
    expect(filterModules(ms, { subject: 'math' }).map((m) => m.id)).toEqual(['a']);
    expect(filterModules(ms, { text: 'EQUATIONS' }).map((m) => m.id)).toEqual(['a']);
    expect(filterModules(ms, { text: '  ' })).toHaveLength(2);
  });

  it('sorts available first then by title', () => {
    const ms = [mod({ id: 'z', title: 'Zeta' }), mod({ id: 'b', title: 'Beta', status: 'available', route: '/b' }), mod({ id: 'a', title: 'Alpha' })];
    expect(sortModules(ms).map((m) => m.id)).toEqual(['b', 'a', 'z']);
    expect(sortModules([mod({ id: 'p' }), mod({ id: 'q', status: 'available', route: '/q' })]).map((m) => m.id)).toEqual(['q', 'p']);
  });

  it('validation reports every problem', () => {
    const errors = validateCatalog(
      [SUBJECTS[0]!, SUBJECTS[0]!],
      [
        mod({ id: 'x', subject: 'nope', levels: [] }),
        mod({ id: 'x', levels: ['bad'], status: 'available' }),
        mod({ id: 'r1', route: 'no-slash' }),
        mod({ id: 'r2', route: '/dup' }),
        mod({ id: 'r3', route: '/dup' }),
      ],
    );
    expect(errors).toEqual([
      'duplicate subject "medicine"',
      'module "x" has unknown subject "nope"',
      'module "x" has no levels',
      'duplicate module "x"',
      'module "x" has unknown level "bad"',
      'module "x" is available but has no route',
      'module "r1" route must start with "/"',
      'duplicate route "/dup"',
    ]);
  });

  it('filters by status, tag and favourites', () => {
    const ms = [mod({ id: 'a', status: 'available', route: '/a', tags: ['3D'] }), mod({ id: 'b', tags: ['notes'] }), mod({ id: 'c' })];
    expect(filterModules(ms, { status: 'planned' }).map((m) => m.id)).toEqual(['b', 'c']);
    expect(filterModules(ms, { tag: '3D' }).map((m) => m.id)).toEqual(['a']);
    expect(filterModules(ms, { favorites: new Set(['c']) }).map((m) => m.id)).toEqual(['c']);
  });

  it('sorts by title, subject, and recommended with favourites first', () => {
    const ms = [
      mod({ id: 'h', title: 'History mod', subject: 'history' }),
      mod({ id: 'm', title: 'Math mod', subject: 'math' }),
      mod({ id: 'a', title: 'Anatomy', subject: 'medicine', status: 'available', route: '/x' }),
      mod({ id: 'u', title: 'Unknown', subject: 'zzz' }),
    ];
    expect(sortModules(ms, 'title').map((m) => m.id)).toEqual(['a', 'h', 'm', 'u']);
    expect(sortModules(ms, 'subject').map((m) => m.id)).toEqual(['a', 'm', 'h', 'u']);
    expect(sortModules([ms[3]!, ms[0]!], 'subject').map((m) => m.id)).toEqual(['h', 'u']);
    expect(sortModules([ms[0]!, ms[3]!], 'subject').map((m) => m.id)).toEqual(['h', 'u']);
    const u2 = mod({ id: 'u2', title: 'Another unknown', subject: 'qqq' });
    expect(sortModules([ms[3]!, u2], 'subject').map((m) => m.id)).toEqual(['u2', 'u']);
    expect(sortModules(ms, 'recommended', new Set(['m'])).map((m) => m.id)).toEqual(['m', 'a', 'h', 'u']);
  });

  it('collects tags by frequency and toggles favourites', () => {
    expect(allTags([mod({ tags: ['b', 'a'] }), mod({ tags: ['a'] }), mod({})])).toEqual(['a', 'b']);
    expect(allTags([mod({ tags: ['z'] }), mod({ tags: ['y'] })])).toEqual(['y', 'z']);
    expect(toggleFavorite(['x'], 'y')).toEqual(['x', 'y']);
    expect(toggleFavorite(['x', 'y'], 'x')).toEqual(['y']);
  });
});
