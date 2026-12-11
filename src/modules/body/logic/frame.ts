import type { Vec3 } from '../../../core/model/types';

/** Axis-aligned box of a body's skin, used to map reference landmarks between bodies. */
export interface Box {
  min: Vec3 | number[];
  max: Vec3 | number[];
}

/**
 * Map a point authored against one body (usually the male reference) into another
 * body's frame by normalising within the skin bounding boxes, axis by axis.
 */
export function mapPoint(p: Vec3, from: Box, to: Box): Vec3 {
  const out = [0, 0, 0];
  for (let k = 0; k < 3; k++) {
    const f0 = from.min[k]!;
    const f1 = from.max[k]!;
    const t = f1 === f0 ? 0.5 : (p[k]! - f0) / (f1 - f0);
    out[k] = to.min[k]! + t * (to.max[k]! - to.min[k]!);
  }
  return out as unknown as Vec3;
}

/** Map every point of a record of landmarks. */
export function mapAll<K extends string>(points: Record<K, Vec3>, from: Box, to: Box): Record<K, Vec3> {
  const out = {} as Record<K, Vec3>;
  for (const k of Object.keys(points) as K[]) out[k] = mapPoint(points[k], from, to);
  return out;
}
