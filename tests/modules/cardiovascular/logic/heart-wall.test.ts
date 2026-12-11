import { describe, expect, it } from 'vitest';
import { CV_MESH_MAP } from '../../../../src/modules/cardiovascular/content/mesh-map';
import {
  WALL_EXPLODE_GAP,
  WALL_INNER_RADIUS,
  WALL_LAYERS,
  wallBands,
  wallThickness,
  type WallLayerSpec,
} from '../../../../src/modules/cardiovascular/logic/heart-wall';

describe('heart wall', () => {
  it('layers are ordered inside → outside with unique procedural ids', () => {
    expect(WALL_LAYERS.map((l) => l.name)[0]).toBe('Endocardium');
    expect(WALL_LAYERS.at(-1)!.name).toBe('Fibrous pericardium');
    const ids = WALL_LAYERS.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const l of WALL_LAYERS) {
      expect(l.id).toMatch(/^cv\.proc\.wall-/);
      expect(l.thickness).toBeGreaterThan(0);
    }
  });

  it('every wall layer node is mapped to a structure', () => {
    const mapped = new Set(Object.values(CV_MESH_MAP).flat());
    for (const l of WALL_LAYERS) expect(mapped.has(l.id), l.id).toBe(true);
  });

  it('wallThickness sums layer thicknesses (default and custom)', () => {
    expect(wallThickness()).toBeCloseTo(WALL_LAYERS.reduce((a, l) => a + l.thickness, 0), 12);
    expect(wallThickness([])).toBe(0);
    expect(wallThickness([{ id: 'a', name: 'A', thickness: 1, color: '#000' }])).toBe(1);
  });

  it('bands are contiguous from the inner radius, with no offset when not exploded', () => {
    const bands = wallBands(0);
    expect(bands).toHaveLength(WALL_LAYERS.length);
    expect(bands[0]!.inner).toBe(WALL_INNER_RADIUS);
    bands.forEach((b, i) => {
      expect(b.outer - b.inner).toBeCloseTo(WALL_LAYERS[i]!.thickness, 12);
      expect(b.offset).toBe(0);
      expect(b.id).toBe(WALL_LAYERS[i]!.id);
      if (i > 0) expect(b.inner).toBe(bands[i - 1]!.outer);
    });
    expect(bands.at(-1)!.outer - WALL_INNER_RADIUS).toBeCloseTo(wallThickness(), 12);
  });

  it('explode offsets grow linearly with layer index and are clamped to 0..1', () => {
    const half = wallBands(0.5);
    half.forEach((b, i) => expect(b.offset).toBeCloseTo(i * 0.5 * WALL_EXPLODE_GAP, 12));
    expect(wallBands(5)).toEqual(wallBands(1));
    expect(wallBands(-3)).toEqual(wallBands(0));
    wallBands(1).forEach((b, i) => expect(b.offset).toBeCloseTo(i * WALL_EXPLODE_GAP, 12));
  });

  it('accepts custom layers and inner radius, preserving optional fields', () => {
    const layers: WallLayerSpec[] = [
      { id: 'a', name: 'A', thickness: 1, color: '#111', opacity: 0.5 },
      { id: 'b', name: 'B', thickness: 2, color: '#222' },
    ];
    expect(wallBands(1, layers, 10)).toEqual([
      { ...layers[0], inner: 10, outer: 11, offset: 0 },
      { ...layers[1], inner: 11, outer: 13, offset: WALL_EXPLODE_GAP },
    ]);
  });
});

import { wallComposition } from '../../../../src/modules/cardiovascular/logic/heart-wall';
import { percentShares } from '../../../../src/core/model/numbers';

describe('wall composition', () => {
  it('real thickness shares sum to exactly 100% with myocardium dominant', () => {
    const c = wallComposition(WALL_LAYERS, percentShares);
    expect(Math.round(c.reduce((a, x) => a + x.pct, 0) * 10) / 10).toBe(100);
    const myo = c.find((x) => x.id.endsWith('myocardium'))!;
    expect(myo.mm).toBe(10);
    expect(myo.pct).toBeGreaterThan(75);
    for (const x of c) expect(x.mm).toBeGreaterThan(0);
  });

  it('layers without a real thickness count as zero', () => {
    const c = wallComposition([{ id: 'a', name: 'A', thickness: 1, color: '#000' }, { id: 'b', name: 'B', thickness: 1, color: '#000', realMm: 2 }], percentShares);
    expect(c.map((x) => [x.mm, x.pct])).toEqual([[0, 0], [2, 100]]);
  });
});
