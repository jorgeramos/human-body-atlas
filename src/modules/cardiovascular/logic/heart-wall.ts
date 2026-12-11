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
  /** Band thickness in scene units (m) inside the magnified inset. */
  thickness: number;
  color: string;
  opacity?: number;
}

/** Ordered from inside (blood side) to outside. */
export const WALL_LAYERS: readonly WallLayerSpec[] = [
  { id: 'cv.proc.wall-endocardium', name: 'Endocardium', thickness: 0.0022, color: '#6fd0e6' },
  { id: 'cv.proc.wall-myocardium', name: 'Myocardium', thickness: 0.018, color: '#b8423f' },
  { id: 'cv.proc.wall-epicardium', name: 'Epicardium (with fat)', thickness: 0.0045, color: '#f2cf5b' },
  { id: 'cv.proc.wall-cavity', name: 'Pericardial cavity (fluid)', thickness: 0.0025, color: '#bfe3ff', opacity: 0.35 },
  { id: 'cv.proc.wall-parietal', name: 'Parietal serous pericardium', thickness: 0.0012, color: '#e9d7e6' },
  { id: 'cv.proc.wall-fibrous', name: 'Fibrous pericardium', thickness: 0.003, color: '#f4f1ea' },
];

/** Inner radius of the wedge (curvature of the wall). */
export const WALL_INNER_RADIUS = 0.06;
/** Radial gap added between consecutive layers at explode = 1. */
export const WALL_EXPLODE_GAP = 0.007;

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
