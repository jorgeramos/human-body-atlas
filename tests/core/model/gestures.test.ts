import { describe, expect, it } from 'vitest';
import { classifyWheel, panDeltas, zoomFactor } from '../../../src/core/model/gestures';

const m = (o: Partial<Record<'ctrlKey' | 'shiftKey' | 'metaKey' | 'altKey', boolean>> = {}) => ({
  ctrlKey: false,
  shiftKey: false,
  metaKey: false,
  altKey: false,
  ...o,
});

describe('gestures', () => {
  it('classifies wheel events by modifier', () => {
    expect(classifyWheel(m())).toBe('default');
    expect(classifyWheel(m({ ctrlKey: true }))).toBe('zoom');
    expect(classifyWheel(m({ ctrlKey: true, shiftKey: true }))).toBe('zoom');
    expect(classifyWheel(m({ shiftKey: true }))).toBe('pan');
    expect(classifyWheel(m({ metaKey: true }))).toBe('pan');
    expect(classifyWheel(m({ altKey: true }))).toBe('orbit');
  });

  it('recovers vertical delta swapped onto X while Shift is held', () => {
    expect(panDeltas(0, 5, false)).toEqual([0, 5]);
    expect(panDeltas(7, 0, true)).toEqual([0, 7]);
    expect(panDeltas(3, 4, true)).toEqual([3, 4]);
    expect(panDeltas(0, 0, true)).toEqual([0, 0]);
  });

  it('zoom factor is exponential and stronger for pinch', () => {
    expect(zoomFactor(0, false)).toBe(1);
    expect(zoomFactor(100, false)).toBeCloseTo(Math.exp(0.2));
    expect(zoomFactor(-10, true)).toBeCloseTo(Math.exp(-0.1));
    expect(zoomFactor(10, true)).toBeGreaterThan(zoomFactor(10, false));
  });
});
