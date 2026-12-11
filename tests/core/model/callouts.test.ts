import { describe, expect, it } from 'vitest';
import { stackCallouts } from '../../../src/core/model/callouts';

describe('stackCallouts', () => {
  it('keeps labels at their anchor when there is room', () => {
    expect(stackCallouts([{ id: 'a', y: 100, h: 20 }, { id: 'b', y: 200, h: 20 }], 0, 500)).toEqual({ a: 100, b: 200 });
  });

  it('pushes overlapping labels apart in anchor order', () => {
    const r = stackCallouts([{ id: 'b', y: 105, h: 20 }, { id: 'a', y: 100, h: 20 }], 0, 500, 4);
    expect(r.a).toBe(100);
    expect(r.b).toBe(124);
  });

  it('respects the top and bottom edges', () => {
    const r = stackCallouts([{ id: 'a', y: -50, h: 20 }, { id: 'b', y: 1000, h: 20 }, { id: 'c', y: 990, h: 20 }], 0, 300, 0);
    expect(r.a).toBe(10);
    expect(r.c).toBe(270);
    expect(r.b).toBe(290);
  });

  it('handles an empty list', () => {
    expect(stackCallouts([], 0, 100)).toEqual({});
  });
});
