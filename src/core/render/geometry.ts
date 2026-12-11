import {
  BufferGeometry,
  CatmullRomCurve3,
  Float32BufferAttribute,
  Quaternion,
  SphereGeometry,
  Vector3,
  type Curve,
} from 'three';
import type { Vec3 } from '../model/types';

export const v3 = (p: Vec3 | Vector3) => (p instanceof Vector3 ? p.clone() : new Vector3(p[0], p[1], p[2]));

/** Smooth curve through points (centripetal Catmull-Rom avoids loops/cusps). */
export function curveThrough(points: (Vec3 | Vector3)[]): CatmullRomCurve3 {
  return new CatmullRomCurve3(points.map(v3), false, 'centripetal');
}

/** Piecewise-linear interpolation of radius keyframes [[t, r], ...] over t∈[0,1]. */
export function radiusKeys(keys: [number, number][]): (t: number) => number {
  return (t) => {
    const first = keys[0]!;
    if (t <= first[0]) return first[1];
    for (let i = 1; i < keys.length; i++) {
      const [t1, r1] = keys[i]!;
      const [t0, r0] = keys[i - 1]!;
      if (t <= t1) return r0 + ((r1 - r0) * (t - t0)) / (t1 - t0);
    }
    return keys[keys.length - 1]![1];
  };
}

/**
 * Tube along a curve with a variable radius and flat end caps.
 * `radius` may be a constant or a function of arc-length parameter t∈[0,1].
 */
export function taperedTube(
  curve: Curve<Vector3>,
  radius: number | ((t: number) => number),
  tubular = 48,
  radial = 14,
  caps = true,
): BufferGeometry {
  const rf = typeof radius === 'number' ? () => radius : radius;
  const frames = curve.computeFrenetFrames(tubular, false);
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  const p = new Vector3();
  const n = new Vector3();

  for (let i = 0; i <= tubular; i++) {
    const t = i / tubular;
    curve.getPointAt(t, p);
    const N = frames.normals[i]!;
    const B = frames.binormals[i]!;
    const r = rf(t);
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      n.set(0, 0, 0).addScaledVector(N, Math.cos(a)).addScaledVector(B, Math.sin(a)).normalize();
      pos.push(p.x + n.x * r, p.y + n.y * r, p.z + n.z * r);
      nor.push(n.x, n.y, n.z);
    }
  }
  for (let i = 0; i < tubular; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * (radial + 1) + j;
      const b = (i + 1) * (radial + 1) + j;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  if (caps) {
    for (const end of [0, 1] as const) {
      const ring = end === 0 ? 0 : tubular;
      curve.getPointAt(end, p);
      const tan = frames.tangents[ring]!.clone().multiplyScalar(end === 0 ? -1 : 1);
      const center = pos.length / 3;
      pos.push(p.x, p.y, p.z);
      nor.push(tan.x, tan.y, tan.z);
      const start = pos.length / 3;
      for (let j = 0; j <= radial; j++) {
        const k = (ring * (radial + 1) + j) * 3;
        pos.push(pos[k]!, pos[k + 1]!, pos[k + 2]!);
        nor.push(tan.x, tan.y, tan.z);
      }
      for (let j = 0; j < radial; j++) {
        if (end === 0) idx.push(center, start + j + 1, start + j);
        else idx.push(center, start + j, start + j + 1);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

/** Ellipsoid with its local +Y axis pointing along `axis`. */
export function ellipsoidAlong(radii: Vec3, axis: Vec3 = [0, 1, 0], segments = 32): BufferGeometry {
  const g = new SphereGeometry(1, segments, Math.round(segments * 0.75));
  g.scale(radii[0], radii[1], radii[2]);
  const q = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), v3(axis).normalize());
  g.applyQuaternion(q);
  return g;
}

export interface LoftSection {
  y: number;
  /** Half-width (x) and half-depth (z). */
  rx: number;
  rz: number;
  /** Centre offset. */
  cx?: number;
  cz?: number;
}

/**
 * Loft a closed surface through horizontal super-elliptic cross-sections.
 * Good for torsos and organs. `exponent` > 2 squares the sections off.
 */
export function loft(sections: LoftSection[], radial = 40, exponent = 2.4, samplesPerSpan = 4): BufferGeometry {
  // Resample sections with Catmull-Rom on each parameter for smoothness.
  const keys = ['y', 'rx', 'rz', 'cx', 'cz'] as const;
  const rows: Required<LoftSection>[] = [];
  const get = (i: number) => {
    const s = sections[Math.max(0, Math.min(sections.length - 1, i))]!;
    return { y: s.y, rx: s.rx, rz: s.rz, cx: s.cx ?? 0, cz: s.cz ?? 0 };
  };
  for (let i = 0; i < sections.length - 1; i++) {
    for (let k = 0; k < samplesPerSpan; k++) {
      const t = k / samplesPerSpan;
      const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
      const row = {} as Required<LoftSection>;
      for (const key of keys) {
        const a = p0[key], b = p1[key], c = p2[key], d = p3[key];
        row[key] = 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
      }
      rows.push(row);
    }
  }
  rows.push(get(sections.length - 1));

  const pos: number[] = [];
  const idx: number[] = [];
  const e = 2 / exponent;
  for (const r of rows) {
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      const c = Math.cos(a), s = Math.sin(a);
      const x = Math.sign(c) * Math.abs(c) ** e;
      const z = Math.sign(s) * Math.abs(s) ** e;
      pos.push(r.cx + x * r.rx, r.y, r.cz + z * r.rz);
    }
  }
  const W = radial + 1;
  for (let i = 0; i < rows.length - 1; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * W + j, b = (i + 1) * W + j;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  // Caps
  for (const [ri, flip] of [[0, true], [rows.length - 1, false]] as const) {
    const r = rows[ri]!;
    const c = pos.length / 3;
    pos.push(r.cx, r.y, r.cz);
    for (let j = 0; j < radial; j++) {
      const a = ri * W + j;
      if (flip) idx.push(c, a + 1, a);
      else idx.push(c, a, a + 1);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
