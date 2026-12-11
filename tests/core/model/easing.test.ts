import { describe, expect, it } from 'vitest';
import { clamp, easeInOutCubic, lerp, smooth } from '../../../src/core/model/easing';

describe('easing', () => {
  it('clamp uses 0..1 by default and custom bounds', () => {
    expect(clamp(-1)).toBe(0);
    expect(clamp(2)).toBe(1);
    expect(clamp(0.3)).toBe(0.3);
    expect(clamp(5, 1, 3)).toBe(3);
    expect(clamp(0, 1, 3)).toBe(1);
  });

  it('lerp interpolates', () => {
    expect(lerp(2, 4, 0)).toBe(2);
    expect(lerp(2, 4, 1)).toBe(4);
    expect(lerp(2, 4, 0.5)).toBe(3);
  });

  it('smooth is a clamped cosine ease', () => {
    expect(smooth(0)).toBeCloseTo(0);
    expect(smooth(1)).toBeCloseTo(1);
    expect(smooth(0.5)).toBeCloseTo(0.5);
    expect(smooth(-3)).toBeCloseTo(0);
    expect(smooth(9)).toBeCloseTo(1);
  });

  it('easeInOutCubic covers both halves', () => {
    expect(easeInOutCubic(0)).toBe(0);
    expect(easeInOutCubic(0.25)).toBeCloseTo(4 * 0.25 ** 3);
    expect(easeInOutCubic(0.5)).toBeCloseTo(0.5);
    expect(easeInOutCubic(0.75)).toBeCloseTo(1 - 0.5 ** 3 / 2);
    expect(easeInOutCubic(2)).toBe(1);
  });
});
