import { describe, expect, it } from 'vitest';
import { createRng, pick, shuffle } from '../../../src/core/model/random';

describe('random', () => {
  it('createRng is deterministic and in [0,1)', () => {
    const a = createRng(42);
    const b = createRng(42);
    const xs = Array.from({ length: 50 }, () => a());
    const ys = Array.from({ length: 50 }, () => b());
    expect(xs).toEqual(ys);
    for (const x of xs) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
    expect(createRng(1)()).not.toBe(createRng(2)());
  });

  it('pick returns an element and throws on empty', () => {
    const rng = createRng(7);
    const items = ['a', 'b', 'c'];
    for (let i = 0; i < 20; i++) expect(items).toContain(pick(rng, items));
    expect(() => pick(rng, [])).toThrow('pick() from empty list');
  });

  it('shuffle returns a new permutation', () => {
    const rng = createRng(3);
    const items = [1, 2, 3, 4, 5, 6];
    const out = shuffle(rng, items);
    expect(out).not.toBe(items);
    expect([...out].sort()).toEqual(items);
    expect(items).toEqual([1, 2, 3, 4, 5, 6]);
    expect(shuffle(rng, [])).toEqual([]);
    expect(shuffle(createRng(3), items)).toEqual(out);
  });
});
