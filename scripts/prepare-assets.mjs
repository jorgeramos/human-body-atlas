#!/usr/bin/env node
/**
 * Asset pipeline for HuBMAP Human Reference Atlas (HRA) 3D reference organs.
 * License: CC BY 4.0 — attribution in docs/ATTRIBUTION.md and the in-app About panel.
 *
 *   node scripts/prepare-assets.mjs            # download (cached) + process
 *
 * Steps per model: weld → (optional) simplify → meshopt-compress → public/models/hra/<out>.glb
 * Also extracts vessel centerlines (for blood-flow particles) into
 * src/modules/cardiovascular/data/centerlines.json.
 *
 * Coordinate frame: HRA "VH_M" frame, metres, +x = patient's LEFT, +y = up,
 * +z = anterior. The app lifts the whole frame by HRA_FLOOR_OFFSET so feet are at y=0.
 */
import { NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { weld, simplify, meshopt, dedup, prune, normals } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const CACHE = path.join(ROOT, '.cache/hra');
const OUT = path.join(ROOT, 'public/models/hra');
const BASE = 'https://raw.githubusercontent.com/hubmapconsortium/ccf-releases/main/v1.2/models';

/**
 * Body profiles. Node names are canonicalised to a sex-neutral `HRA_` namespace so
 * content, flow rules and personal notes work on every body. Per-profile aliases map
 * names that differ between the male and female datasets onto one canonical name.
 */
const PROFILES = [
  {
    id: 'male',
    prefix: 'VH_M',
    models: [
      { src: 'Heart', out: 'heart.glb', simplifyRatio: 0.5 },
      { src: 'Blood_Vasculature', out: 'vasculature.glb', simplifyRatio: 0.5, centerlines: true },
      { src: 'Skin', out: 'skin.glb', simplifyRatio: 0.15, metrics: true },
      { src: 'Lung', out: 'lungs.glb', simplifyRatio: 0.35 },
    ],
    aliases: {
      // HRA v1.2 male labels the circumflex as a diagonal of the LAD (course: left AV groove).
      diagonal_branch_of_left_anterior_descending_artery: 'left_circumflex_artery',
    },
  },
  {
    id: 'female',
    prefix: 'VH_F',
    models: [
      { src: 'Heart', out: 'heart.glb', simplifyRatio: 0.6 },
      { src: 'Blood_Vasculature', out: 'vasculature.glb', simplifyRatio: 0.5, centerlines: true },
      { src: 'Skin', out: 'skin.glb', simplifyRatio: 0.08, error: 0.002, metrics: true, dropNormals: true },
      { src: 'Lung', out: 'lungs.glb', simplifyRatio: 0.2 },
    ],
    aliases: {
      left_ventricle: 'heart_left_ventricle',
      right_ventricle: 'heart_right_ventricle',
      valve: 'heart_valve',
      papillary_muscle_of_heart_ant: 'papillary_muscle_of_heart_anterior',
      papillary_muscle_of_heart_antlat: 'papillary_muscle_of_heart_anterolateral',
      papillary_muscle_of_heart_med: 'papillary_muscle_of_heart_medial',
      papillary_muscle_of_heart_pos: 'papillary_muscle_of_heart_posterior',
      papillary_muscle_of_heart_posmed: 'papillary_muscle_of_heart_posteromedial',
      left_renal_vein: 'renal_vein_L',
      right_renal_vein: 'renal_vein_R',
      left_common_iliac_vein: 'common_iliac_vein_L',
      right_common_iliac_vein: 'common_iliac_vein_R',
      ocular_veins: 'veins_of_eye',
      ocular_arteries: 'arteries_of_eye',
      blood_vasculature_of_gallbladder: 'blood_vasculature_of_gall_bladder',
    },
  },
];

/** Male reference limb landmarks (left side) — mirror of src/modules/cardiovascular/logic/limb-vessels.ts#LIMB. */
const REF_LIMB = {
  shoulder: [0.19, 0.55, -0.02],
  elbow: [0.31, 0.27, -0.01],
  wrist: [0.43, 0.04, 0.01],
  hip: [0.1, -0.06, 0.03],
  knee: [0.148, -0.42, -0.03],
  ankle: [0.195, -0.83, -0.06],
};
const REF_BBOX = { min: [-0.5236, -0.9146, -0.1606], max: [0.523, 0.9149, 0.1556] };

const mapRef = (p, to) => p.map((v, k) => to.min[k] + ((v - REF_BBOX.min[k]) / (REF_BBOX.max[k] - REF_BBOX.min[k])) * (to.max[k] - to.min[k]));
const sub = (a, b) => a.map((v, k) => v - b[k]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a) => {
  const l = Math.hypot(...a) || 1;
  return a.map((v) => v / l);
};

/**
 * Measure limb landmarks on a skin mesh: start from the bbox-mapped male reference, then
 * snap each joint to the centroid of the skin ring around the limb axis (a few iterations).
 * Shoulder and hip are kept from the mapping (their rings merge with the trunk).
 */
function measureLimb(positions, bbox) {
  const P = [];
  for (let i = 0; i < positions.length; i += 3) if (positions[i] > 0.02) P.push([positions[i], positions[i + 1], positions[i + 2]]);
  const L = Object.fromEntries(Object.entries(REF_LIMB).map(([k, v]) => [k, mapRef(v, bbox)]));
  const ring = (c, axis, halfWidth = 0.012, maxR = 0.075) => {
    let n = 0;
    const s = [0, 0, 0];
    for (const p of P) {
      const d = sub(p, c);
      const along = dot(d, axis);
      if (Math.abs(along) > halfWidth) continue;
      const radial = Math.hypot(d[0] - axis[0] * along, d[1] - axis[1] * along, d[2] - axis[2] * along);
      if (radial > maxR) continue;
      s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; n++;
    }
    return n > 20 ? s.map((v) => v / n) : c;
  };
  for (let iter = 0; iter < 3; iter++) {
    L.elbow = ring(L.elbow, norm(sub(L.wrist, L.shoulder)));
    L.wrist = ring(L.wrist, norm(sub(L.wrist, L.elbow)), 0.01, 0.05);
    L.knee = ring(L.knee, norm(sub(L.ankle, L.hip)), 0.012, 0.085);
    L.ankle = ring(L.ankle, norm(sub(L.ankle, L.knee)), 0.01, 0.055);
  }
  return Object.fromEntries(Object.entries(L).map(([k, v]) => [k, v.map((x) => +x.toFixed(4))]));
}

/** VH_F_left_ventricle → HRA_heart_left_ventricle (unique per file: duplicates get a suffix). */
function canonical(raw, profile) {
  const bare = raw.replace(new RegExp(`^${profile.prefix}_`), '');
  return `HRA_${profile.aliases[bare] ?? bare}`;
}

async function fetchCached(name) {
  const file = path.join(CACHE, name);
  try {
    await fs.access(file);
    return file;
  } catch {}
  await fs.mkdir(CACHE, { recursive: true });
  console.log(`↓ ${name}`);
  const res = await fetch(`${BASE}/${name}`);
  if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
  await fs.writeFile(file, Buffer.from(await res.arrayBuffer()));
  return file;
}

/** Geodesic-binning centerline: Dijkstra over mesh edges from one tip, bin by distance, centroid per bin. */
function centerline(positions, indices, binWidth = 0.006) {
  const n = positions.length / 3;
  const P = (i) => [positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]];
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const adj = Array.from({ length: n }, () => []);
  for (let t = 0; t < indices.length; t += 3) {
    const tri = [indices[t], indices[t + 1], indices[t + 2]];
    for (let k = 0; k < 3; k++) {
      const a = tri[k], b = tri[(k + 1) % 3];
      const w = dist(P(a), P(b));
      adj[a].push(b, w);
      adj[b].push(a, w);
    }
  }
  // Largest connected component only.
  const comp = new Int32Array(n).fill(-1);
  let best = -1, bestSize = 0;
  for (let s = 0, c = 0; s < n; s++) {
    if (comp[s] !== -1) continue;
    let size = 0;
    const stack = [s];
    comp[s] = c;
    while (stack.length) {
      const v = stack.pop();
      size++;
      for (let k = 0; k < adj[v].length; k += 2) {
        const u = adj[v][k];
        if (comp[u] === -1) { comp[u] = c; stack.push(u); }
      }
    }
    if (size > bestSize) { bestSize = size; best = c; }
    c++;
  }
  const verts = [];
  for (let i = 0; i < n; i++) if (comp[i] === best) verts.push(i);

  const dijkstra = (src) => {
    const d = new Float64Array(n).fill(Infinity);
    d[src] = 0;
    // Binary heap
    const heap = [[0, src]];
    const push = (x) => { heap.push(x); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0]; const last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
    while (heap.length) {
      const [dv, v] = pop();
      if (dv > d[v]) continue;
      for (let k = 0; k < adj[v].length; k += 2) {
        const u = adj[v][k], nd = dv + adj[v][k + 1];
        if (nd < d[u]) { d[u] = nd; push([nd, u]); }
      }
    }
    return d;
  };
  // Tip A = geodesically farthest from an arbitrary vertex; then distances from A.
  const d0 = dijkstra(verts[0]);
  let a = verts[0];
  for (const v of verts) if (d0[v] > d0[a]) a = v;
  const d = dijkstra(a);
  let maxD = 0;
  for (const v of verts) maxD = Math.max(maxD, d[v]);
  const bins = Math.max(2, Math.round(maxD / binWidth));
  const sums = Array.from({ length: bins }, () => [0, 0, 0, 0]);
  for (const v of verts) {
    const b = Math.min(bins - 1, Math.floor((d[v] / maxD) * bins));
    const p = P(v);
    sums[b][0] += p[0]; sums[b][1] += p[1]; sums[b][2] += p[2]; sums[b][3]++;
  }
  const pts = sums.filter((s) => s[3] > 0).map((s) => [s[0] / s[3], s[1] / s[3], s[2] / s[3]]);
  // Mean radius: average distance from vertices to nearest centerline point.
  let rs = 0, rc = 0;
  for (let i = 0; i < verts.length; i += 7) {
    const p = P(verts[i]);
    let m = Infinity;
    for (const c of pts) m = Math.min(m, dist(p, c));
    rs += m; rc++;
  }
  // Light smoothing.
  const sm = pts.map((p, i) => {
    if (i === 0 || i === pts.length - 1) return p;
    const q = pts[i - 1], r = pts[i + 1];
    return [0, 1, 2].map((k) => (q[k] + 2 * p[k] + r[k]) / 4);
  });
  return { points: sm.map((p) => p.map((x) => +x.toFixed(4))), radius: +(rs / rc).toFixed(4) };
}

async function processProfile(io, profile, maleMetrics) {
  const out = path.join(OUT, profile.id);
  await fs.mkdir(out, { recursive: true });
  const centerlines = {};
  let metrics = null;
  for (const m of profile.models) {
    const file = await fetchCached(`${profile.prefix}_${m.src}.glb`);
    const doc = await io.read(file);
    const seen = new Set();
    for (const node of doc.getRoot().listNodes()) {
      let name = canonical(node.getName(), profile);
      while (seen.has(name)) name += '_dup';
      seen.add(name);
      node.setName(name);
    }
    if (m.dropNormals) {
      // Some sources are flat-shaded triangle soups: drop normals so weld can merge vertices.
      for (const mesh of doc.getRoot().listMeshes()) for (const prim of mesh.listPrimitives()) prim.setAttribute('NORMAL', null);
    }
    await doc.transform(weld());
    if (m.metrics) {
      const min = [Infinity, Infinity, Infinity];
      const max = [-Infinity, -Infinity, -Infinity];
      for (const mesh of doc.getRoot().listMeshes()) {
        for (const prim of mesh.listPrimitives()) {
          const a = prim.getAttribute('POSITION');
          const lo = a.getMin([]), hi = a.getMax([]);
          for (let k = 0; k < 3; k++) {
            min[k] = Math.min(min[k], lo[k]);
            max[k] = Math.max(max[k], hi[k]);
          }
        }
      }
      const bbox = { min: min.map((x) => +x.toFixed(4)), max: max.map((x) => +x.toFixed(4)) };
      const pos = doc.getRoot().listMeshes()[0].listPrimitives()[0].getAttribute('POSITION').getArray();
      metrics = { bbox, limb: measureLimb(pos, bbox) };
    }
    if (m.centerlines) {
      for (const node of doc.getRoot().listNodes()) {
        const mesh = node.getMesh();
        if (!mesh) continue;
        const prim = mesh.listPrimitives()[0];
        centerlines[node.getName()] = centerline(prim.getAttribute('POSITION').getArray(), prim.getIndices().getArray());
      }
    }
    await doc.transform(
      simplify({ simplifier: MeshoptSimplifier, ratio: m.simplifyRatio, error: m.error ?? 0.0005 }),
      ...(m.dropNormals ? [normals({ overwrite: true })] : []),
      dedup(),
      prune(),
      meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
    );
    const target = path.join(out, m.out);
    await io.write(target, doc);
    const { size } = await fs.stat(target);
    console.log(`✓ ${profile.id}/${m.out}  ${(size / 1e6).toFixed(2)} MB`);
  }
  const dataDir = path.join(ROOT, 'src/modules/cardiovascular/data');
  await fs.mkdir(dataDir, { recursive: true });
  await fs.writeFile(path.join(dataDir, `centerlines.${profile.id}.json`), JSON.stringify(centerlines));
  const bodyDir = path.join(ROOT, 'src/modules/body/data');
  await fs.mkdir(bodyDir, { recursive: true });
  await fs.writeFile(path.join(bodyDir, `metrics.${profile.id}.json`), JSON.stringify(metrics, null, 2));
  console.log(`✓ ${profile.id}: ${Object.keys(centerlines).length} centerlines`);
  return metrics;
}

async function main() {
  await MeshoptEncoder.ready;
  await MeshoptSimplifier.ready;
  const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({
    'meshopt.encoder': MeshoptEncoder,
  });
  await fs.mkdir(OUT, { recursive: true });
  const only = process.argv[2];
  for (const p of PROFILES) if (!only || only === p.id) await processProfile(io, p);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
