import { describe, expect, it } from 'vitest';
import { formatMm, percentShares } from '../../../src/core/model/numbers';

const sum = (xs: number[]) => Math.round(xs.reduce((a, b) => a + b, 0) * 1000) / 1000;

describe('percentShares', () => {
  it('always sums to exactly 100', () => {
    for (const vals of [[1, 1, 1], [0.8, 0.05, 0.5, 1, 10, 0.1], [2, 3, 5], [1, 2]]) expect(sum(percentShares(vals))).toBe(100);
    expect(percentShares([1, 1, 1])).toEqual([33.4, 33.3, 33.3]);
    expect(percentShares([1, 1, 1], 0)).toEqual([34, 33, 33]);
  });

  it('handles empty and zero totals', () => {
    expect(percentShares([])).toEqual([]);
    expect(percentShares([0, 0])).toEqual([0, 0]);
  });
});

describe('formatMm', () => {
  it('uses mm for ≥ 1 mm and µm below', () => {
    expect(formatMm(10)).toBe('10 mm');
    expect(formatMm(1.25)).toBe('1.3 mm');
    expect(formatMm(0.05)).toBe('50 µm');
  });
});
