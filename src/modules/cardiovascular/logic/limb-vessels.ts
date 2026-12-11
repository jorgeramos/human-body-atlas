import type { Vec3 } from '../../../core/model/types';

/**
 * Schematic neck & limb vessels (the HRA vasculature model covers the trunk only).
 * Paths are authored in the HRA VH_M frame against the skin model's limb axes
 * and attach to the real model's vessel ends ("anchors"). Points are listed in
 * the direction of flow.
 */

export interface Anchors {
  /** Distal end of left subclavian artery (HRA). */
  leftSubclavianEnd: Vec3;
  /** Distal end of brachiocephalic trunk (HRA). */
  brachiocephalicEnd: Vec3;
  /** Distal end of left common carotid (HRA). */
  leftCarotidEnd: Vec3;
  /** Upstream (lateral) ends of the brachiocephalic veins (HRA). */
  leftBrachiocephalicVeinStart: Vec3;
  rightBrachiocephalicVeinStart: Vec3;
  /** Aortic bifurcation (distal end of HRA abdominal aorta). */
  aortaEnd: Vec3;
  /** Upstream (inguinal) ends of the external iliac veins (HRA). */
  leftExternalIliacVeinStart: Vec3;
  rightExternalIliacVeinStart: Vec3;
}

export interface ProcVessel {
  /** Node id, `cv.proc.<l|r>-<name>`. */
  id: string;
  name: string;
  kind: 'artery' | 'vein';
  radius: number;
  points: Vec3[];
}

type Side = 1 | -1;

/** Skin-derived limb landmarks for the LEFT side (x mirrored for the right). */
export const LIMB = {
  shoulder: [0.19, 0.55, -0.02] as Vec3,
  elbow: [0.31, 0.27, -0.01] as Vec3,
  wrist: [0.43, 0.04, 0.01] as Vec3,
  hip: [0.1, -0.06, 0.03] as Vec3,
  knee: [0.148, -0.42, -0.03] as Vec3,
  ankle: [0.195, -0.83, -0.06] as Vec3,
};


/**
 * Point along a limb segment a→b at fraction t, offset `lat` toward the lateral
 * side (in the frontal plane) and `ant` anteriorly. a/b are left-side landmarks.
 */
export function along(a: Vec3, b: Vec3, t: number, lat: number, ant: number, s: Side): Vec3 {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy);
  const nx = -dy / len; // lateral normal for the left limb
  const ny = dx / len;
  const x = a[0] + dx * t + nx * lat;
  const y = a[1] + dy * t + ny * lat;
  const z = a[2] + (b[2] - a[2]) * t + ant;
  return [x * s, y, z];
}

/**
 * @param limb  limb landmarks (left side) in the target body's frame
 * @param frame maps a male-reference point into the target body's frame (identity for male)
 */
export function limbVessels(
  an: Anchors,
  limb: Record<keyof typeof LIMB, Vec3> = LIMB,
  frame: (p: Vec3) => Vec3 = (p) => p,
): ProcVessel[] {
  const mx = (p: Vec3, s: Side): Vec3 => frame([p[0] * s, p[1], p[2]]);
  const out: ProcVessel[] = [];
  const { shoulder: S, elbow: E, wrist: W, hip: H, knee: K, ankle: A } = limb;

  for (const s of [1, -1] as Side[]) {
    const p = s === 1 ? 'l' : 'r';
    const sideName = s === 1 ? '(left)' : '(right)';
    const add = (name: string, label: string, kind: 'artery' | 'vein', radius: number, points: Vec3[]) =>
      out.push({ id: `cv.proc.${p}-${name}`, name: `${label} ${sideName}`, kind, radius, points });

    // ── Head & neck arteries
    const carotidBif = mx([0.03, 0.7, 0.03], s);
    if (s === -1) add('common-carotid', 'Common carotid artery', 'artery', 0.0026, [an.brachiocephalicEnd, [-0.027, 0.64, 0.03], carotidBif]);
    const icaStart = s === 1 ? an.leftCarotidEnd : carotidBif;
    add('internal-carotid', 'Internal carotid artery', 'artery', 0.002, [icaStart, mx([0.034, 0.735, 0.016], s), mx([0.034, 0.772, 0.0], s)]);
    add('external-carotid', 'External carotid artery', 'artery', 0.0018, [icaStart, mx([0.045, 0.73, 0.045], s), mx([0.055, 0.762, 0.062], s)]);

    // ── Subclavian → arm arteries
    const subStart = s === 1 ? an.leftSubclavianEnd : an.brachiocephalicEnd;
    const axilla = mx([0.17, 0.575, -0.02], s);
    add(s === 1 ? 'subclavian-ext' : 'subclavian', 'Subclavian artery', 'artery', 0.003, [
      subStart,
      mx([0.07, 0.615, 0.0], s),
      mx([0.13, 0.6, -0.01], s),
      axilla,
    ]);
    add('vertebral', 'Vertebral artery', 'artery', 0.0014, [
      mx([0.05, 0.614, 0.0], s),
      mx([0.038, 0.66, -0.028], s),
      mx([0.03, 0.75, -0.035], s),
      mx([0.012, 0.785, -0.03], s),
    ]);
    const cubital = along(S, E, 0.97, -0.008, 0.022, s);
    add('brachial', 'Axillary & brachial artery', 'artery', 0.0022, [axilla, along(S, E, 0.12, -0.022, 0.0, s), along(S, E, 0.5, -0.028, 0.006, s), cubital]);
    add('radial', 'Radial artery', 'artery', 0.0015, [cubital, along(E, W, 0.3, 0.012, 0.02, s), along(E, W, 0.96, 0.018, 0.012, s)]);
    add('ulnar', 'Ulnar artery', 'artery', 0.0015, [cubital, along(E, W, 0.3, -0.015, 0.015, s), along(E, W, 0.96, -0.02, 0.008, s)]);

    // ── Pelvis & leg arteries
    const iliacBif = mx([0.042, 0.13, 0.02], s);
    add('common-iliac', 'Common iliac artery', 'artery', 0.004, [an.aortaEnd, mx([0.025, 0.16, 0.022], s), iliacBif]);
    add('internal-iliac', 'Internal iliac artery', 'artery', 0.0026, [iliacBif, mx([0.05, 0.09, -0.02], s), mx([0.055, 0.05, -0.045], s)]);
    const popliteal = [K[0] * s, K[1], K[2] - 0.025] as Vec3;
    add('femoral-artery', 'External iliac, femoral & popliteal artery', 'artery', 0.0032, [
      iliacBif,
      mx([0.066, 0.07, 0.042], s),
      mx([0.086, 0.0, 0.056], s),
      along(H, K, 0.35, -0.025, 0.04, s),
      along(H, K, 0.75, -0.03, 0.0, s),
      popliteal,
    ]);
    add('tibial-artery', 'Tibial arteries & dorsalis pedis', 'artery', 0.0018, [
      popliteal,
      along(K, A, 0.4, 0.01, 0.01, s),
      along(K, A, 0.95, 0.0, 0.045, s),
      mx([0.2, -0.88, 0.05], s),
    ]);

    // ── Neck veins
    const bcv = s === 1 ? an.leftBrachiocephalicVeinStart : an.rightBrachiocephalicVeinStart;
    add('ijv', 'Internal jugular vein', 'vein', 0.0038, [mx([0.045, 0.772, -0.006], s), mx([0.046, 0.7, 0.02], s), mx([0.047, 0.65, 0.026], s), bcv]);
    const venousAngle = mx([0.078, 0.61, 0.02], s);
    add('ejv', 'External jugular vein', 'vein', 0.0017, [mx([0.06, 0.74, 0.03], s), mx([0.066, 0.68, 0.036], s), venousAngle]);

    // ── Arm veins
    const axVein = mx([0.17, 0.566, 0.0], s);
    add('subclavian-vein', 'Axillary & subclavian vein', 'vein', 0.0034, [axVein, mx([0.12, 0.595, 0.015], s), venousAngle, bcv]);
    add('basilic', 'Basilic vein', 'vein', 0.0018, [
      along(E, W, 0.96, -0.03, -0.006, s),
      along(E, W, 0.4, -0.03, 0.0, s),
      along(S, E, 0.97, -0.034, 0.008, s),
      along(S, E, 0.5, -0.04, 0.0, s),
      axVein,
    ]);
    add('cephalic', 'Cephalic vein', 'vein', 0.0018, [
      along(E, W, 0.96, 0.025, 0.0, s),
      along(E, W, 0.4, 0.028, 0.012, s),
      along(S, E, 1.0, 0.03, 0.016, s),
      along(S, E, 0.4, 0.04, 0.02, s),
      mx([0.165, 0.6, 0.04], s),
      mx([0.14, 0.592, 0.018], s),
    ]);
    add('median-cubital', 'Median cubital vein', 'vein', 0.0013, [along(E, W, 0.06, 0.026, 0.02, s), along(E, W, 0.0, 0.0, 0.026, s), along(S, E, 0.96, -0.032, 0.012, s)]);

    // ── Leg veins
    const iliacVein = s === 1 ? an.leftExternalIliacVeinStart : an.rightExternalIliacVeinStart;
    const poplitealVein = [K[0] * s, K[1] - 0.02, K[2] - 0.03] as Vec3;
    const sfj = along(H, K, 0.1, -0.04, 0.036, s);
    add('femoral-vein', 'Popliteal & femoral vein', 'vein', 0.0036, [
      along(K, A, 0.35, 0.0, -0.02, s),
      poplitealVein,
      along(H, K, 0.75, -0.04, -0.006, s),
      along(H, K, 0.35, -0.045, 0.033, s),
      sfj,
      mx([0.072, 0.0, 0.05], s),
      iliacVein,
    ]);
    add('gsv', 'Great saphenous vein', 'vein', 0.0021, [
      along(K, A, 1.0, -0.036, 0.032, s),
      along(K, A, 0.5, -0.05, 0.012, s),
      along(H, K, 1.0, -0.055, -0.012, s),
      along(H, K, 0.5, -0.06, 0.02, s),
      along(H, K, 0.16, -0.05, 0.042, s),
      sfj,
    ]);
    add('ssv', 'Small saphenous vein', 'vein', 0.0016, [along(K, A, 1.0, 0.03, -0.03, s), along(K, A, 0.5, 0.0, -0.05, s), poplitealVein]);
  }
  return out;
}
