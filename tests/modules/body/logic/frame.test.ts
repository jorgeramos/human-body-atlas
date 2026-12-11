import { describe, expect, it } from 'vitest';
import { mapAll, mapPoint } from '../../../../src/modules/body/logic/frame';

const A = { min: [0, 0, 0], max: [2, 4, 8] };
const B = { min: [10, 10, 10], max: [11, 12, 14] };

describe('frame mapping', () => {
  it('maps points proportionally within boxes', () => {
    expect(mapPoint([1, 2, 4], A, B)).toEqual([10.5, 11, 12]);
    expect(mapPoint([0, 4, 8], A, B)).toEqual([10, 12, 14]);
  });

  it('degenerate source axis maps to the centre', () => {
    expect(mapPoint([5, 5, 5], { min: [1, 1, 1], max: [1, 1, 1] }, B)).toEqual([10.5, 11, 12]);
  });

  it('maps a record of landmarks', () => {
    expect(mapAll({ a: [0, 0, 0] as const, b: [2, 4, 8] as const }, A, B)).toEqual({ a: [10, 10, 10], b: [11, 12, 14] });
  });
});
