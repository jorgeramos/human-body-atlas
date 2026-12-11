import {
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  LatheGeometry,
  Mesh,
  MeshPhysicalMaterial,
  Object3D,
  Path,
  Quaternion,
  Shape,
  TorusGeometry,
  Vector2,
  Vector3,
  BufferGeometry,
  type Texture,
} from 'three';
import type { Exhibit } from '../../../core/render/exhibit';
import { createRng } from '../../../core/model/random';
import { canvas, pencil, toTexture } from './pencil';

/**
 * "Valves & chambers (exploded)": the fibrous skeleton with the four valves lifted
 * off the opened ventricles; chordae tendineae stretch from the AV leaflets to the
 * papillary muscles. Params: separation (drag the stack) and cardiac phase.
 * Local frame: +x = patient's left, +z = anterior, +y = up (base of heart on top).
 */

const LV = { x: 0.017, z: -0.004, R: 0.026, Ri: 0.019, depth: 0.075 };
const RV = { x: -0.021, z: 0.011, R: 0.021, Ri: 0.016, depth: 0.058 };

interface ValveSpec {
  id: string;
  name: string;
  description: string;
  kind: 'av' | 'sl';
  x: number;
  z: number;
  r: number;
  cusps: number;
  /** Rotation of the first cusp (radians). */
  phase: number;
}

const VALVES: ValveSpec[] = [
  { id: 'cv.proc.vx-pulmonary', name: 'Pulmonary valve', description: '3 semilunar cusps; RV → pulmonary trunk', kind: 'sl', x: -0.006, z: 0.031, r: 0.0068, cusps: 3, phase: 0.3 },
  { id: 'cv.proc.vx-aortic', name: 'Aortic valve', description: '3 semilunar cusps; coronaries arise above', kind: 'sl', x: 0.003, z: 0.016, r: 0.0072, cusps: 3, phase: 0.9 },
  { id: 'cv.proc.vx-tricuspid', name: 'Tricuspid valve', description: '3 leaflets; RA → RV', kind: 'av', x: RV.x, z: RV.z - 0.002, r: 0.0125, cusps: 3, phase: 0.4 },
  { id: 'cv.proc.vx-mitral', name: 'Mitral valve', description: '2 leaflets; LA → LV', kind: 'av', x: LV.x, z: LV.z - 0.002, r: 0.011, cusps: 2, phase: 1.2 },
];

// ───────────── textures & materials ─────────────

function textures() {
  const rng = createRng(33);
  const [m, mx] = canvas(1024);
  mx.fillStyle = '#b84733';
  mx.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 520; i++) {
    const y = rng() * 1024;
    mx.strokeStyle = rng() > 0.45 ? 'rgba(110,25,20,0.45)' : 'rgba(235,130,100,0.35)';
    mx.lineWidth = 1 + rng() * 3;
    mx.beginPath();
    mx.moveTo(0, y);
    mx.bezierCurveTo(340, y + (rng() - 0.5) * 40, 680, y + (rng() - 0.5) * 40, 1024, y + (rng() - 0.5) * 30);
    mx.stroke();
  }
  // Coronary branches on the outer surface.
  mx.lineCap = 'round';
  for (const [col, x0] of [['#c2261f', 300], ['#2846a8', 700]] as const) {
    let x = x0;
    for (let y = 0; y < 1024; y += 40) {
      mx.strokeStyle = col;
      mx.lineWidth = 7 - y / 220;
      mx.beginPath();
      mx.moveTo(x, y);
      x += (rng() - 0.5) * 50;
      mx.lineTo(x, y + 40);
      mx.stroke();
      if (rng() > 0.6) {
        mx.lineWidth = 3;
        mx.beginPath();
        mx.moveTo(x, y + 20);
        mx.lineTo(x + (rng() - 0.5) * 160, y + 70);
        mx.stroke();
      }
    }
  }
  const [s, sx] = canvas();
  pencil(sx, rng, '#efe7d4', ['rgba(170,150,120,0.25)', 'rgba(255,255,255,0.5)'], 2400, -0.4, 14);
  const [l, lx] = canvas();
  pencil(lx, rng, '#f1ead8', ['rgba(190,170,140,0.2)', 'rgba(255,255,255,0.55)', 'rgba(220,180,170,0.2)'], 2000, 0.2, 18);
  return { muscle: toTexture(m, 1), skeleton: toTexture(s, 3), leaflet: toTexture(l, 2) };
}

const mat = (map: Texture | undefined, color = '#ffffff', extra: Partial<ConstructorParameters<typeof MeshPhysicalMaterial>[0]> = {}) =>
  new MeshPhysicalMaterial({ color, ...(map ? { map } : {}), roughness: 0.9, envMapIntensity: 0.35, ...extra });

// ───────────── geometry ─────────────

/** Thick-walled open cup (ventricle), apex down, rim at y = 0. Inner vertices tinted darker. */
function cup(R: number, Ri: number, depth: number): LatheGeometry {
  const inner = [
    [Ri, 0],
    [Ri * 0.97, -depth * 0.25],
    [Ri * 0.82, -depth * 0.55],
    [Ri * 0.48, -depth * 0.82],
    [0.002, -depth * 0.92],
  ];
  const outer = [
    [0.003, -depth],
    [R * 0.48, -depth * 0.86],
    [R * 0.82, -depth * 0.58],
    [R * 0.98, -depth * 0.27],
    [R, 0],
  ];
  const pts = [...inner, ...outer, [Ri, 0]].map(([r, y]) => new Vector2(r!, y!));
  const g = new LatheGeometry(pts, 64);
  const colors: number[] = [];
  const per = pts.length;
  const dark = new Color('#7a2a26');
  const light = new Color('#ffffff');
  for (let i = 0; i < g.attributes.position!.count; i++) {
    const j = i % per;
    const c = j < inner.length ? dark : light;
    colors.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new Float32BufferAttribute(colors, 3));
  return g;
}

/** One cusp/leaflet: a fan from the annulus toward the centre, built around its hinge (rim midpoint). */
function cusp(r: number, a0: number, a1: number, belly: number): { mesh: Mesh; mid: number; rimMid: Vector3 } {
  const mid = (a0 + a1) / 2;
  const rimMid = new Vector3(Math.cos(mid) * r, 0, Math.sin(mid) * r);
  const seg = 14;
  const pos: number[] = [];
  const idx: number[] = [];
  const rings = 6;
  for (let k = 0; k <= rings; k++) {
    const f = k / rings; // 0 = rim, 1 = centre
    for (let i = 0; i <= seg; i++) {
      const a = a0 + ((a1 - a0) * i) / seg;
      const rr = r * (1 - f * 0.96);
      const y = -belly * Math.sin(Math.PI * f) * Math.sin(Math.PI * (i / seg));
      pos.push(Math.cos(a) * rr - rimMid.x, y, Math.sin(a) * rr - rimMid.z);
    }
  }
  for (let k = 0; k < rings; k++) {
    for (let i = 0; i < seg; i++) {
      const p = k * (seg + 1) + i;
      const q = p + seg + 1;
      idx.push(p, q, p + 1, q, q + 1, p + 1);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return { mesh: new Mesh(g), mid, rimMid };
}

interface Leaflet {
  pivot: Object3D;
  axis: Vector3;
  kind: 'av' | 'sl';
  /** Free-edge points (pivot-local) for chordae attachment. */
  tips: Vector3[];
}

// ───────────── exhibit ─────────────

export function valvesChambersExhibit(): Exhibit {
  const root = new Group();
  const tex = textures();
  const leafletMat = mat(tex.leaflet, '#ffffff', { side: DoubleSide, roughness: 0.75, sheen: 0.3, sheenColor: '#ffffff' });

  // Ventricles (bottom of the stack).
  const lvGroup = new Group();
  lvGroup.name = 'cv.proc.vx-lv';
  const rvGroup = new Group();
  rvGroup.name = 'cv.proc.vx-rv';
  const muscle = mat(tex.muscle, '#ffffff', { side: DoubleSide, vertexColors: true });
  const lv = new Mesh(cup(LV.R, LV.Ri, LV.depth), muscle);
  lv.position.set(LV.x, 0, LV.z);
  lvGroup.add(lv);
  const rv = new Mesh(cup(RV.R, RV.Ri, RV.depth), muscle);
  rv.position.set(RV.x, 0, RV.z);
  rv.scale.set(1.15, 1, 0.82);
  rvGroup.add(rv);

  // Papillary muscles rising from the ventricular floors.
  const papGroup = new Group();
  papGroup.name = 'cv.proc.vx-papillary';
  const papMat = mat(tex.muscle, '#ffffff', { color: '#d98a7a' });
  const papTips: { lv: Vector3[]; rv: Vector3[] } = { lv: [], rv: [] };
  const addPap = (cx: number, cz: number, ang: number, rad: number, base: number, which: 'lv' | 'rv') => {
    const h = 0.026;
    const cone = new Mesh(new ConeGeometry(0.0042, h, 14), papMat);
    const x = cx + Math.cos(ang) * rad;
    const z = cz + Math.sin(ang) * rad;
    cone.position.set(x, base + h / 2, z);
    papGroup.add(cone);
    papTips[which].push(new Vector3(x, base + h, z));
  };
  addPap(LV.x, LV.z, 0.9, LV.Ri * 0.55, -0.058, 'lv'); // anterolateral
  addPap(LV.x, LV.z, -1.9, LV.Ri * 0.55, -0.058, 'lv'); // posteromedial
  for (const a of [0.6, 2.4, -1.6]) addPap(RV.x, RV.z, a, RV.Ri * 0.6, -0.045, 'rv');

  // Valve plane: fibrous skeleton with four annuli + leaflets.
  const plane = new Group();
  const skeleton = new Group();
  skeleton.name = 'cv.proc.vx-skeleton';
  const outline = new Shape();
  // Shape y maps to −z after the plate is laid flat (rotation.x = −π/2).
  outline.absellipse(-0.003, -0.012, 0.037, 0.029, 0, Math.PI * 2, false, 0);
  for (const v of VALVES) {
    const hole = new Path();
    hole.absarc(v.x, -v.z, v.r * 1.02, 0, Math.PI * 2, true);
    outline.holes.push(hole);
  }
  const plate = new Mesh(new ExtrudeGeometry(outline, { depth: 0.0022, bevelEnabled: true, bevelSize: 0.0012, bevelThickness: 0.0008, bevelSegments: 2 }), mat(tex.skeleton, '#fff4dc', { transparent: true, opacity: 0.28, depthWrite: false }));
  plate.rotation.x = -Math.PI / 2;
  plate.position.y = -0.0011;
  skeleton.add(plate);
  plane.add(skeleton);

  const leaflets: Leaflet[] = [];
  const valveGroups = new Map<string, Group>();
  for (const v of VALVES) {
    const g = new Group();
    g.name = v.id;
    g.position.set(v.x, 0, v.z);
    const ring = new Mesh(new TorusGeometry(v.r, v.kind === 'av' ? 0.0016 : 0.0013, 10, 48), mat(tex.skeleton, '#ffffff'));
    ring.rotation.x = Math.PI / 2;
    g.add(ring);
    const span = (Math.PI * 2) / v.cusps;
    for (let i = 0; i < v.cusps; i++) {
      // Mitral: anterior leaflet larger (≈ 1/3 of the circumference vs posterior's crescent).
      const extra = v.cusps === 2 ? (i === 0 ? 0.35 : -0.35) : 0;
      const a0 = v.phase + i * span - extra / 2 + (i === 1 ? extra : 0);
      const a1 = a0 + span + (i === 0 ? extra : -extra) - 0.06;
      const { mesh, mid, rimMid } = cusp(v.r, a0, a1, v.kind === 'sl' ? v.r * 0.35 : v.r * 0.15);
      mesh.material = leafletMat;
      const pivot = new Object3D();
      pivot.position.copy(rimMid);
      pivot.add(mesh);
      g.add(pivot);
      const d = new Vector3(Math.cos(mid), 0, Math.sin(mid));
      const tips: Vector3[] = [];
      for (const f of [0.25, 0.5, 0.75]) {
        const a = a0 + (a1 - a0) * f;
        tips.push(new Vector3(Math.cos(a) * v.r * 0.3 - rimMid.x, 0, Math.sin(a) * v.r * 0.3 - rimMid.z));
      }
      leaflets.push({ pivot, axis: d.clone().cross(new Vector3(0, 1, 0)).normalize(), kind: v.kind, tips });
    }
    valveGroups.set(v.id, g);
    plane.add(g);
  }

  // Chordae tendineae: unit cylinders re-oriented every frame between leaflet tips and papillary tips.
  const chordGroup = new Group();
  chordGroup.name = 'cv.proc.vx-chordae';
  const chordMat = mat(undefined, '#f4efe2', { roughness: 0.6 });
  const chordGeo = new CylinderGeometry(1, 1, 1, 6);
  const chords: { mesh: Mesh; leaflet: Leaflet; tip: Vector3; pap: Vector3 }[] = [];
  for (const lf of leaflets) {
    if (lf.kind !== 'av') continue;
    const isLV = VALVES.find((v) => valveGroups.get(v.id) === lf.pivot.parent)!.id.endsWith('mitral');
    const paps = isLV ? papTips.lv : papTips.rv;
    for (const tip of lf.tips) {
      const world = lf.pivot.parent!.position.clone().add(lf.pivot.position).add(tip);
      const pap = paps.reduce((a, b) => (b.distanceTo(world) < a.distanceTo(world) ? b : a));
      const mesh = new Mesh(chordGeo, chordMat);
      chordGroup.add(mesh);
      chords.push({ mesh, leaflet: lf, tip, pap });
    }
  }

  root.add(lvGroup, rvGroup, papGroup, chordGroup, plane);

  // ── State
  let separation = 0.6;
  let phase = 0; // 0 = ventricular diastole (AV open, SL closed) … 1 = systole
  let animate = 0;
  let t = 0;
  const up = new Vector3(0, 1, 0);
  const q = new Quaternion();
  const a = new Vector3();
  const b = new Vector3();

  const apply = () => {
    plane.position.y = 0.006 + separation * 0.05;
    for (const lf of leaflets) {
      const open = lf.kind === 'av' ? 1 - phase : phase;
      const angle = lf.kind === 'av' ? 1.15 * open : -1.25 * open - 0.12 * (1 - open);
      lf.pivot.quaternion.setFromAxisAngle(lf.axis, angle);
    }
    root.updateMatrixWorld(true);
    for (const c of chords) {
      a.copy(c.tip).applyMatrix4(c.leaflet.pivot.matrixWorld);
      root.worldToLocal(a);
      b.copy(c.pap);
      const len = a.distanceTo(b);
      c.mesh.position.copy(a).add(b).multiplyScalar(0.5);
      q.setFromUnitVectors(up, a.clone().sub(b).normalize());
      c.mesh.quaternion.copy(q);
      c.mesh.scale.set(0.00045, len, 0.00045);
    }
    // Centre the stack vertically.
    root.position.y = -(plane.position.y - LV.depth) / 2 - 0.004;
  };
  apply();
  root.rotation.set(0.85, -0.4, 0);

  const anchorLeft = (x: number, y: number, z: number) => [x, y, z] as const;
  return {
    root,
    hotspots: [
      ...VALVES.map((v, i) => ({ id: v.id, name: v.name, description: v.description, index: i + 1, color: '#efe6d2', object: valveGroups.get(v.id)!, anchor: anchorLeft(-v.r, 0.001, 0) })),
      { id: 'cv.proc.vx-skeleton', name: 'Fibrous skeleton', description: 'Dense rings that anchor the valves & insulate atria from ventricles', index: 5, color: '#efe7d4', object: skeleton, anchor: anchorLeft(-0.044, 0, 0.011) },
      { id: 'cv.proc.vx-chordae', name: 'Chordae tendineae', description: 'Tendinous cords: AV leaflets → papillary muscles', index: 6, color: '#f4efe2', object: chordGroup, anchor: anchorLeft(RV.x - 0.006, -0.02, RV.z) },
      { id: 'cv.proc.vx-papillary', name: 'Papillary muscles', description: 'Tense the chordae in systole to stop prolapse', index: 7, color: '#d98a7a', object: papGroup, anchor: anchorLeft(RV.x + Math.cos(2.4) * RV.Ri * 0.6, -0.025, RV.z + Math.sin(2.4) * RV.Ri * 0.6) },
      { id: 'cv.proc.vx-rv', name: 'Right ventricle', description: 'Thin-walled, crescent-shaped; pumps to the lungs', index: 8, color: '#b84733', object: rvGroup, anchor: anchorLeft(RV.x - RV.R * 1.1, -0.025, RV.z) },
      { id: 'cv.proc.vx-lv', name: 'Left ventricle', description: 'Thick-walled, conical; pumps to the body', index: 9, color: '#b84733', object: lvGroup, anchor: anchorLeft(LV.x - 0.004, -0.06, LV.z + LV.R * 0.6) },
    ],
    view: { position: [0.04, 0.1, 0.28], target: [-0.024, -0.004, 0] },
    params: [
      { id: 'separation', label: 'Separate valve plane', min: 0, max: 1, step: 0.01, value: separation, hint: 'Tip: drag up/down on the model.' },
      { id: 'phase', label: 'Diastole ↔ Systole', min: 0, max: 1, step: 0.01, value: phase, hint: 'Diastole: AV valves open, semilunar closed. Systole: the reverse.' },
      { id: 'animate', label: 'Animate heartbeat', min: 0, max: 1, step: 1, value: animate },
    ],
    setParam: (id, v) => {
      if (id === 'separation') separation = v;
      else if (id === 'phase') phase = v;
      else if (id === 'animate') animate = v;
      apply();
    },
    update: (dt) => {
      if (animate < 0.5) return;
      t += dt;
      // ~1.2 s cycle at a slowed pace; systole ≈ 40% of the cycle.
      const c = (t / 1.6) % 1;
      phase = c < 0.4 ? Math.sin((c / 0.4) * Math.PI) : 0;
      apply();
    },
    dragParam: { id: 'separation', pixelsPerRange: 260 },
    notes: [
      'Enlarged and separated for clarity — not to scale. The valve plane is viewed from above (atria removed), anterior toward you.',
      'Leaflets open passively with pressure gradients; papillary muscles + chordae only prevent prolapse.',
    ],
  };
}
