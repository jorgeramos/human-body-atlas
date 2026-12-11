import {
  BoxGeometry,
  CanvasTexture,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  RepeatWrapping,
  SRGBColorSpace,
  Vector3,
  type Texture,
} from 'three';
import type { Exhibit } from '../../../core/render/exhibit';
import { createRng, type Rng } from '../../../core/model/random';
import { curveThrough, taperedTube } from '../../../core/render/geometry';
import { PALETTE } from '../../../core/render/materials';
import { wallBands, WALL_LAYERS } from '../logic/heart-wall';

/**
 * "Exploded 3D layer view" of the heart wall: curved, pillow-like sheets stacked
 * outer (top) → inner (bottom), coloured-pencil textures, coronary vessels on
 * the epicardium, muscle fascicles on the myocardium's cut face.
 */

const W = 0.09; // sheet width (x)
const D = 0.06; // sheet depth (z)
const ARCH = 0.012; // how much the sheet drapes down at the left/right edges
const DROOP = 0.004; // front/back droop

// ───────────────────────── textures ─────────────────────────

function canvas(size = 512): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return [c, c.getContext('2d')!];
}

function toTexture(c: HTMLCanvasElement, repeat = 1): CanvasTexture {
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 8;
  return t;
}

/** Coloured-pencil fill: base tone + many short semi-transparent strokes. */
function pencil(ctx: CanvasRenderingContext2D, rng: Rng, base: string, strokes: string[], n = 2600, angle = -0.6, len = 18) {
  const s = ctx.canvas.width;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, s, s);
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const x = rng() * s;
    const y = rng() * s;
    const a = angle + (rng() - 0.5) * 0.5;
    const l = len * (0.5 + rng());
    ctx.strokeStyle = strokes[Math.floor(rng() * strokes.length)]!;
    ctx.lineWidth = 0.6 + rng() * 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    ctx.stroke();
  }
}

/** Recursive branching vessel drawn on a canvas. */
function branch(ctx: CanvasRenderingContext2D, rng: Rng, x: number, y: number, ang: number, len: number, width: number, color: string, depth: number) {
  if (depth === 0 || width < 0.6) return;
  const x2 = x + Math.cos(ang) * len;
  const y2 = y + Math.sin(ang) * len;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + Math.cos(ang + 0.3) * len * 0.5, y + Math.sin(ang + 0.3) * len * 0.5, x2, y2);
  ctx.stroke();
  const kids = 1 + Math.floor(rng() * 2.2);
  for (let k = 0; k < kids; k++) {
    branch(ctx, rng, x2, y2, ang + (rng() - 0.5) * 1.4, len * (0.6 + rng() * 0.25), width * 0.68, color, depth - 1);
  }
}

function textures() {
  const rng = createRng(21);
  const t: Record<string, { top: Texture; side?: Texture; front?: Texture }> = {};

  // Fibrous pericardium: dense, pale, cross-hatched collagen.
  {
    const [c, x] = canvas();
    pencil(x, rng, '#ece8df', ['rgba(150,145,140,0.25)', 'rgba(255,255,255,0.5)', 'rgba(120,115,110,0.15)'], 3200, -0.4, 14);
    pencil(x, rng, 'rgba(0,0,0,0)', ['rgba(140,135,130,0.18)'], 1400, 0.9, 14);
    t['cv.proc.wall-fibrous'] = { top: toTexture(c) };
  }
  // Parietal pericardium: lavender.
  {
    const [c, x] = canvas();
    pencil(x, rng, '#b49cd8', ['rgba(120,90,180,0.3)', 'rgba(230,215,250,0.45)', 'rgba(150,110,200,0.25)']);
    t['cv.proc.wall-parietal'] = { top: toTexture(c) };
  }
  // Pericardial cavity: watery blue.
  {
    const [c, x] = canvas();
    pencil(x, rng, '#a8caef', ['rgba(80,130,210,0.25)', 'rgba(230,245,255,0.5)'], 1800, -0.2, 26);
    t['cv.proc.wall-cavity'] = { top: toTexture(c) };
  }
  // Epicardium: pink-purple with branching coronary artery (red) & vein (blue).
  {
    const [c, x] = canvas(1024);
    pencil(x, rng, '#cf93c9', ['rgba(170,90,160,0.28)', 'rgba(245,215,240,0.45)', 'rgba(190,110,170,0.2)'], 5000);
    x.lineCap = 'round';
    branch(x, rng, 1024 * 0.78, 1024 * 0.02, 1.9, 180, 13, '#c2261f', 6);
    branch(x, rng, 1024 * 0.86, 1024 * 0.05, 2.05, 170, 11, '#2846a8', 6);
    branch(x, rng, 1024 * 0.25, 1024 * 0.98, -1.2, 150, 9, '#c2261f', 5);
    t['cv.proc.wall-epicardium'] = { top: toTexture(c) };
  }
  // Myocardium: striated muscle on top/sides, fascicle cross-sections on the cut face.
  {
    const [c, x] = canvas(1024);
    x.fillStyle = '#b8452f';
    x.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 520; i++) {
      const y = rng() * 1024;
      x.strokeStyle = rng() > 0.45 ? 'rgba(110,25,20,0.45)' : 'rgba(235,130,100,0.35)';
      x.lineWidth = 1 + rng() * 3;
      x.beginPath();
      x.moveTo(0, y);
      x.bezierCurveTo(340, y + (rng() - 0.5) * 30, 680, y + (rng() - 0.5) * 30, 1024, y + (rng() - 0.5) * 20);
      x.stroke();
    }
    const [f, fx] = canvas(512);
    fx.fillStyle = '#8f2a20';
    fx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 260; i++) {
      const r = 8 + rng() * 16;
      const cx = rng() * 512;
      const cy = rng() * 512;
      fx.fillStyle = rng() > 0.5 ? '#c4553f' : '#b14a36';
      fx.strokeStyle = 'rgba(80,15,10,0.7)';
      fx.lineWidth = 2;
      fx.beginPath();
      fx.ellipse(cx, cy, r, r * (0.7 + rng() * 0.3), rng() * 3, 0, Math.PI * 2);
      fx.fill();
      fx.stroke();
    }
    t['cv.proc.wall-myocardium'] = { top: toTexture(c), front: toTexture(f, 1) };
  }
  // Endocardium: smooth rosy lining.
  {
    const [c, x] = canvas();
    pencil(x, rng, '#dc93a4', ['rgba(190,100,125,0.25)', 'rgba(250,220,228,0.45)'], 2200, -0.5, 20);
    t['cv.proc.wall-endocardium'] = { top: toTexture(c) };
  }
  return t;
}

// ───────────────────────── geometry ─────────────────────────

/** A curved, pillow-edged sheet: subdivided box, edges rounded down, whole sheet arched. */
function sheet(thickness: number): BoxGeometry {
  const g = new BoxGeometry(W, thickness, D, 48, 2, 32);
  const p = g.attributes.position!;
  const v = new Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const u = (2 * v.x) / W; // -1..1
    const w = (2 * v.z) / D;
    // Pillow: pull the top/bottom faces together near the rim.
    const rim = Math.max(Math.abs(u), Math.abs(w));
    const soften = rim > 0.86 ? ((rim - 0.86) / 0.14) ** 2 : 0;
    v.y *= 1 - 0.55 * soften;
    // Arch and droop.
    v.y += -ARCH * u * u - DROOP * w * w;
    // Slight organic wave.
    v.y += 0.0012 * Math.sin(u * 3.1 + w * 1.7);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

function material(map: Texture | undefined, color: string, opacity = 1, sheen = 0) {
  return new MeshPhysicalMaterial({
    color: map ? '#ffffff' : color,
    map,
    roughness: 0.92,
    sheen,
    sheenColor: '#ffffff',
    envMapIntensity: 0.35,
    transparent: opacity < 1,
    opacity,
    depthWrite: opacity >= 1,
  });
}

/** Branching tube tree lying on top of a sheet (coronary vessels). */
function vesselTree(rng: Rng, start: Vector3, dir: Vector3, len: number, radius: number, color: string, depth: number, onSurface: (x: number, z: number) => number, out: Group) {
  if (depth === 0) return;
  const pts: Vector3[] = [];
  const p = start.clone();
  const d = dir.clone();
  for (let i = 0; i <= 6; i++) {
    pts.push(new Vector3(p.x, onSurface(p.x, p.z) + radius * 0.9, p.z));
    d.applyAxisAngle(new Vector3(0, 1, 0), (rng() - 0.5) * 0.35);
    p.addScaledVector(d, len / 6);
    if (Math.abs(p.x) > W / 2 - 0.004 || Math.abs(p.z) > D / 2 - 0.004) break;
  }
  if (pts.length < 2) return;
  out.add(new Mesh(taperedTube(curveThrough(pts), (t) => radius * (1 - 0.45 * t), 24, 8), material(undefined, color, 1, 0.2)));
  const end = pts[pts.length - 1]!;
  const kids = depth > 1 ? 2 : 0;
  for (let k = 0; k < kids; k++) {
    const nd = dir.clone().applyAxisAngle(new Vector3(0, 1, 0), (k === 0 ? 1 : -1) * (0.5 + rng() * 0.5));
    vesselTree(rng, new Vector3(end.x, 0, end.z), nd, len * 0.62, radius * 0.66, color, depth - 1, onSurface, out);
  }
}

// ───────────────────────── exhibit ─────────────────────────

export function heartWallExhibit(): Exhibit {
  const root = new Group();
  root.name = 'cv.wall';
  const tex = textures();
  const groups = new Map<string, Group>();
  const rng = createRng(5);

  for (const l of WALL_LAYERS) {
    const g = new Group();
    g.name = l.id;
    const t = tex[l.id]!;
    const side = material(t.top, l.color, l.opacity);
    const front = t.front ? material(t.front, l.color) : side;
    // Box face order: +x, -x, +y, -y, +z (front, cut face), -z
    g.add(new Mesh(sheet(l.thickness), [side, side, side, side, front, side]));
    groups.set(l.id, g);
    root.add(g);
  }

  // Coronary vessels running over the epicardium.
  const epi = WALL_LAYERS.find((l) => l.id.endsWith('epicardium'))!;
  const surface = (x: number, z: number) => epi.thickness / 2 - ARCH * ((2 * x) / W) ** 2 - DROOP * ((2 * z) / D) ** 2;
  const vessels = new Group();
  vesselTree(rng, new Vector3(0.03, 0, -0.027), new Vector3(-0.45, 0, 1).normalize(), 0.045, 0.0022, PALETTE.oxygenated, 3, surface, vessels);
  vesselTree(rng, new Vector3(0.038, 0, -0.026), new Vector3(-0.2, 0, 1).normalize(), 0.045, 0.0024, PALETTE.deoxygenated, 3, surface, vessels);
  groups.get(epi.id)!.add(vessels);

  const setExplode = (explode: number) => {
    const bands = wallBands(explode, WALL_LAYERS, 0);
    const top = bands[bands.length - 1]!;
    const centre = (top.outer + top.offset) / 2;
    for (const b of bands) groups.get(b.id)!.position.y = (b.inner + b.outer) / 2 + b.offset - centre;
  };
  const initial = 0.75;
  setExplode(initial);
  root.rotation.set(0.18, -0.38, 0);

  const outerFirst = [...WALL_LAYERS].reverse();
  return {
    root,
    hotspots: outerFirst.map((l, i) => ({
      id: l.id,
      name: l.name,
      description: l.description,
      index: i + 1,
      color: l.color,
      object: groups.get(l.id)!,
      anchor: [-W / 2 + 0.004, -ARCH * 0.85, 0] as const,
    })),
    view: { position: [0.05, 0.11, 0.42], target: [-0.022, -0.004, 0] },
    params: [{ id: 'explode', label: 'Separate layers', min: 0, max: 1, step: 0.01, value: initial, hint: 'Tip: drag up/down on the stack.' }],
    setParam: (id, v) => {
      if (id === 'explode') setExplode(v);
    },
    dragParam: { id: 'explode', pixelsPerRange: 260 },
    notes: [
      'Layers are enlarged and separated for clarity — not to scale (real LV wall ≈ 1 cm; endocardium < 0.1 mm).',
      'Fibrous + parietal pericardium form the pericardial sac; the epicardium is the visceral layer of the same serous membrane.',
    ],
  };
}
