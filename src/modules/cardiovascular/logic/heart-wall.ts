/**
 * Magnified heart-wall section (inset). Pure layout maths: concentric bands of a
 * curved wedge of left-ventricular wall, inner → outer, with an "explode" factor
 * that pulls the layers apart radially. Thicknesses are exaggerated for legibility
 * (real LV: endocardium < 0.1 mm, myocardium 8–12 mm, epicardium ~1 mm + fat).
 */

export interface WallLayerSpec {
  /** Procedural node id. */
  id: string;
  name: string;
  /** One-line callout shown next to the layer in the exhibit. */
  description?: string;
  /** Sheet thickness in scene units (m) inside the magnified exhibit (exaggerated). */
  thickness: number;
  /** Typical real thickness in an adult LV wall (mm). */
  realMm?: number;
  color: string;
  opacity?: number;
}

/** Ordered from inside (blood side) to outside — the exhibit stacks them bottom → top. */
export const WALL_LAYERS: readonly WallLayerSpec[] = [
  { id: 'cv.proc.wall-endocardium', name: 'Endocardium', description: 'Smooth endothelial lining of chambers & valves', realMm: 0.1, thickness: 0.0035, color: '#d88a9e' },
  { id: 'cv.proc.wall-myocardium', name: 'Myocardium', description: 'Thick cardiac muscle that does the pumping', realMm: 10, thickness: 0.016, color: '#b8452f' },
  { id: 'cv.proc.wall-epicardium', name: 'Epicardium', description: 'Visceral pericardium; carries the coronary vessels', realMm: 1, thickness: 0.0042, color: '#c98bc6' },
  { id: 'cv.proc.wall-cavity', name: 'Pericardial cavity', description: 'Thin film of serous fluid that lets the heart glide', realMm: 0.5, thickness: 0.0036, color: '#9fc4ee', opacity: 0.72 },
  { id: 'cv.proc.wall-parietal', name: 'Parietal pericardium', description: 'Serous lining of the pericardial sac', realMm: 0.05, thickness: 0.0034, color: '#b39ad9' },
  { id: 'cv.proc.wall-fibrous', name: 'Fibrous pericardium', description: 'Tough outer sac that anchors & protects', realMm: 0.8, thickness: 0.0045, color: '#e9e5dc' },
];

/** Base offset of the innermost layer (radius for curved sections, 0 for a flat stack). */
export const WALL_INNER_RADIUS = 0.06;
/** Radial gap added between consecutive layers at explode = 1. */
export const WALL_EXPLODE_GAP = 0.016;

export interface WallBand extends WallLayerSpec {
  inner: number;
  outer: number;
  /** Radial displacement for the explode effect. */
  offset: number;
}

export function wallBands(explode: number, layers: readonly WallLayerSpec[] = WALL_LAYERS, innerRadius = WALL_INNER_RADIUS): WallBand[] {
  const e = Math.min(1, Math.max(0, explode));
  let r = innerRadius;
  return layers.map((l, i) => {
    const band = { ...l, inner: r, outer: r + l.thickness, offset: i * e * WALL_EXPLODE_GAP };
    r += l.thickness;
    return band;
  });
}

/** Total wall thickness (without explode gaps). */
export function wallThickness(layers: readonly WallLayerSpec[] = WALL_LAYERS): number {
  return layers.reduce((a, l) => a + l.thickness, 0);
}

export interface WallShare {
  id: string;
  name: string;
  mm: number;
  /** Share of the total real wall thickness (%, rounded; shares sum to 100). */
  pct: number;
}

/** Real-thickness composition of the wall (layers without `realMm` count as 0). */
export function wallComposition(layers: readonly WallLayerSpec[], shares: (v: number[]) => number[]): WallShare[] {
  const mm = layers.map((l) => l.realMm ?? 0);
  const pct = shares(mm);
  return layers.map((l, i) => ({ id: l.id, name: l.name, mm: mm[i]!, pct: pct[i]! }));
}
