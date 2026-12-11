import { describe, expect, it } from 'vitest';
import { filterModules, moduleLevelsLabel, MODULES, sortModules, SUBJECTS, validateCatalog, type LearningModule } from '../../../src/hub/model/catalog';

const mod = (o: Partial<LearningModule>): LearningModule => ({ id: 'm', subject: 'medicine', title: 'T', summary: 's', levels: ['g9'], status: 'planned', ...o });

describe('catalog', () => {
  it('the shipped catalogue is valid and has the atlas available', () => {
    expect(validateCatalog(SUBJECTS, MODULES)).toEqual([]);
    const atlas = MODULES.find((m) => m.id === 'anatomy.cardiovascular')!;
    expect(atlas.status).toBe('available');
    expect(moduleLevelsLabel(atlas)).toBe('College Y1–Y4 · Medical school');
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
});
