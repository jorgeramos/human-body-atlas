import { describe, expect, it } from 'vitest';
import { aliasErrors, resolveAlias } from '../../../src/core/model/ids';

describe('stable ids & aliases', () => {
  it('resolves chains and passes unknown ids through', () => {
    const a = { old: 'mid', mid: 'new' };
    expect(resolveAlias(a, 'old')).toBe('new');
    expect(resolveAlias(a, 'new')).toBe('new');
    expect(resolveAlias(a, 'other')).toBe('other');
    expect(resolveAlias({}, 'x')).toBe('x');
  });

  it('detects cycles', () => {
    expect(() => resolveAlias({ a: 'b', b: 'a' }, 'a')).toThrow(/cycle/);
  });

  it('validates alias tables', () => {
    const live = new Set(['new', 'kept']);
    expect(aliasErrors({ old: 'new' }, live, 'module')).toEqual([]);
    expect(aliasErrors({ kept: 'new', gone: 'nowhere', a: 'b', b: 'a' }, live, 'module')).toEqual([
      'module alias "kept" is still a live id',
      'module alias "gone" resolves to unknown "nowhere"',
      'module alias "a" is part of a cycle',
      'module alias "b" is part of a cycle',
    ]);
  });
});
