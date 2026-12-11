import {
  CanvasTexture,
  CapsuleGeometry,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  RepeatWrapping,
  Shape,
  SRGBColorSpace,
  Vector3,
} from 'three';
import type { Exhibit } from '../../../core/render/exhibit';
import { createRng } from '../../../core/model/random';
import { curveThrough, taperedTube } from '../../../core/render/geometry';
import { PALETTE } from '../../../core/render/materials';
import { wallBands, wallThickness, WALL_INNER_RADIUS, WALL_LAYERS } from '../logic/heart-wall';

const HALF_ANGLE = 0.42; // radians of arc each side of the wedge centre
const DEPTH = 0.032; // extrusion depth of the wedge (scene units)

/** Annular-sector slab centred on the +Y direction, extruded along Z (centred). */
function sectorSlab(inner: number, outer: number): ExtrudeGeometry {
  const a0 = Math.PI / 2 - HALF_ANGLE;
  const a1 = Math.PI / 2 + HALF_ANGLE;
  const s = new Shape();
  s.absarc(0, 0, outer, a0, a1, false);
  s.lineTo(inner * Math.cos(a1), inner * Math.sin(a1));
  s.absarc(0, 0, inner, a1, a0, true);
  s.closePath();
  const g = new ExtrudeGeometry(s, { depth: DEPTH, bevelEnabled: false, curveSegments: 48 });
  g.translate(0, 0, -DEPTH / 2);
  return g;
}

/** Procedural texture: cardiac muscle striations (helical fibre bundles). */
function muscleTexture(): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#b5413d';
  ctx.fillRect(0, 0, 256, 256);
  const rng = createRng(7);
  for (let i = 0; i < 140; i++) {
    const y = rng() * 300 - 20;
    ctx.strokeStyle = rng() > 0.5 ? 'rgba(110,25,25,0.55)' : 'rgba(225,120,110,0.35)';
    ctx.lineWidth = 1 + rng() * 2.5;
    ctx.beginPath();
    ctx.moveTo(-10, y);
    ctx.bezierCurveTo(80, y - 20 + rng() * 10, 170, y + 10, 266, y - 30);
    ctx.stroke();
  }
  // Capillaries (red dots), as in histology figures.
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = 'rgba(200,0,20,0.8)';
    ctx.beginPath();
    ctx.ellipse(rng() * 256, rng() * 256, 2 + rng() * 2, 1.5, rng() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  return tex(c, 18);
}

/** Procedural texture: adipose lobules of subepicardial fat. */
function fatTexture(): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#e9c44c';
  ctx.fillRect(0, 0, 256, 256);
  const rng = createRng(11);
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = `rgba(255,${225 + rng() * 30},${120 + rng() * 60},0.7)`;
    ctx.strokeStyle = 'rgba(190,140,30,0.5)';
    ctx.beginPath();
    ctx.arc(rng() * 256, rng() * 256, 8 + rng() * 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  return tex(c, 22);
}

function tex(c: HTMLCanvasElement, repeat: number): CanvasTexture {
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.repeat.set(repeat, repeat);
  return t;
}

const mat = (color: string, opts: { map?: CanvasTexture; opacity?: number; emissive?: string } = {}) =>
  new MeshPhysicalMaterial({
    color: opts.map ? '#ffffff' : color,
    map: opts.map,
    roughness: 0.55,
    clearcoat: 0.35,
    transparent: (opts.opacity ?? 1) < 1,
    opacity: opts.opacity ?? 1,
    depthWrite: (opts.opacity ?? 1) >= 1,
    emissive: opts.emissive ?? '#000000',
  });

/** Interactive exhibit: magnified section of the left-ventricular wall. */
export function heartWallExhibit(): Exhibit {
  const root = new Group();
  root.name = 'cv.wall';
  const inset = new Group();
  root.add(inset);

  const R = WALL_INNER_RADIUS;
  const T = wallThickness();
  const bands = wallBands(0);
  const layerGroups = new Map<string, Group>();
  const rng = createRng(3);

  for (const b of bands) {
    const g = new Group();
    g.name = b.id;
    const map = b.id.endsWith('myocardium') ? muscleTexture() : b.id.endsWith('epicardium') ? fatTexture() : undefined;
    g.add(new Mesh(sectorSlab(b.inner, b.outer), mat(b.color, { map, opacity: b.opacity })));
    layerGroups.set(b.id, g);
    inset.add(g);
  }

  const polar = (r: number, ang: number, z: number) => new Vector3(r * Math.cos(Math.PI / 2 + ang), r * Math.sin(Math.PI / 2 + ang), z);
  const along = (r: number, ang: number, radius: number, color: string, emissive?: string) =>
    new Mesh(taperedTube(curveThrough([polar(r, ang, -DEPTH / 2 - 0.002), polar(r, ang, 0), polar(r, ang, DEPTH / 2 + 0.002)]), radius, 8, 10), mat(color, { emissive }));

  // Epicardium: coronary artery + vein running in the fat.
  const epi = bands.find((b) => b.id.endsWith('epicardium'))!;
  const epiMid = (epi.inner + epi.outer) / 2;
  layerGroups.get(epi.id)!.add(along(epiMid, -0.12, 0.0015, PALETTE.coronaryArtery), along(epiMid, 0.1, 0.0017, PALETTE.coronaryVein));

  // Endocardium: trabeculae carneae ridges on the luminal surface + subendocardial Purkinje fibres.
  const endo = bands[0]!;
  const endoGroup = layerGroups.get(endo.id)!;
  for (let i = 0; i < 9; i++) {
    const ang = (rng() * 2 - 1) * HALF_ANGLE * 0.85;
    const cap = new Mesh(new CapsuleGeometry(0.0013 + rng() * 0.0008, DEPTH * (0.35 + rng() * 0.5), 4, 10), mat(endo.color));
    cap.position.copy(polar(R - 0.0006, ang, (rng() - 0.5) * DEPTH * 0.4));
    cap.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(Math.sin(rng() - 0.5) * 0.6, 0, 1).normalize());
    endoGroup.add(cap);
  }
  for (const ang of [-0.25, 0.05, 0.3]) endoGroup.add(along(R + endo.thickness + 0.0007, ang, 0.0005, PALETTE.nerve, '#806000'));

  inset.position.y = -(R + T / 2);
  root.rotation.set(0.42, -0.5, 0);

  const setExplode = (explode: number) => {
    for (const b of wallBands(explode)) layerGroups.get(b.id)!.position.y = b.offset;
  };
  const initial = 0.35;
  setExplode(initial);

  return {
    root,
    hotspots: [...WALL_LAYERS].reverse().map((l) => ({ id: l.id, name: l.name, color: l.color, object: layerGroups.get(l.id)! })),
    view: { position: [-0.03, 0.06, 0.2], target: [0, 0, 0] },
    params: [{ id: 'explode', label: 'Separate layers', min: 0, max: 1, step: 0.01, value: initial, hint: 'Thicknesses exaggerated — a real LV wall is ≈ 1 cm.' }],
    setParam: (id, v) => {
      if (id === 'explode') setExplode(v);
    },
  };
}
