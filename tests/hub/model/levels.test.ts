import { describe, expect, it } from 'vitest';
import { BANDS, formatLevels, isLevel, LEVELS, levelRange } from '../../../src/hub/model/levels';

describe('levels', () => {
  it('covers K-12, college and graduate in order with known bands', () => {
    expect(LEVELS[0]!.id).toBe('k');
    expect(LEVELS.map((l) => l.id)).toContain('g12');
    expect(LEVELS.at(-1)!.id).toBe('med');
    const bands = new Set(BANDS.map((b) => b.id));
    for (const l of LEVELS) expect(bands.has(l.band)).toBe(true);
  });

  it('levelRange is inclusive and validates', () => {
    expect(levelRange('g9', 'g12')).toEqual(['g9', 'g10', 'g11', 'g12']);
    expect(levelRange('c4', 'grad')).toEqual(['c4', 'grad']);
    expect(() => levelRange('g12', 'g9')).toThrow();
    expect(() => levelRange('x', 'g9')).toThrow();
    expect(() => levelRange('g9', 'x')).toThrow();
    expect(isLevel('g3')).toBe(true);
    expect(isLevel('g13')).toBe(false);
  });

  it('formats compact ranges', () => {
    expect(formatLevels(['g12', 'g9', 'g10', 'g11'])).toBe('Grades 9–12');
    expect(formatLevels(['g9'])).toBe('Grade 9');
    expect(formatLevels(['k', 'g1'])).toBe('Grades K–1');
    expect(formatLevels(['g12', 'c1', 'c2'])).toBe('Grade 12 · College Y1–Y2');
    expect(formatLevels(['c3'])).toBe('College Y3');
    expect(formatLevels(['c1', 'c2', 'c3', 'c4', 'med'])).toBe('College Y1–Y4 · Medical school');
    expect(formatLevels(['grad', 'med'])).toBe('Graduate school · Medical school');
    expect(formatLevels(['g1', 'g3', 'nope', 'g3'])).toBe('Grade 1 · Grade 3');
    expect(formatLevels(['g8', 'g9'])).toBe('Grades 8–9');
    expect(formatLevels([])).toBe('');
  });
});
