import { Group, Matrix4, Mesh, MeshPhysicalMaterial, Vector3, type Object3D } from 'three';
import type { Engine } from '../../../core/render/engine';
import { FlowSystem } from '../../../core/render/flow';
import { curveThrough, taperedTube } from '../../../core/render/geometry';
import { PALETTE, tissue } from '../../../core/render/materials';
import type { TreeNode } from '../../../core/model/tree';
import type { Vec3 } from '../../../core/model/types';
import { hiddenAtom, heartRateAtom, cycleSpeedAtom } from '../../../core/state/atoms';
import { isVisible, parentIndex } from '../../../core/model/tree';
import { LANDMARKS, orientAll, vesselKind, vesselOxygenation } from '../logic/flow-paths';
import { mapAll, mapPoint, type Box } from '../../body/logic/frame';
import { REFERENCE_BBOX } from '../../body/profiles';
import { LIMB, limbVessels, type ProcVessel } from '../logic/limb-vessels';
import {
  conduction,
  flowLevels,
  PHASES,
  phaseAt,
  sampleSignal,
  timingFor,
  valveOpenness,
  type PhaseAt,
  type Timing,
  type ValveId,
} from '../logic/cycle';

type RawCenterlines = Record<string, { points: number[][]; radius: number }>;

const PARTICLE = { oxygenated: '#ff4057', deoxygenated: '#4f86ff', portal: '#a77bff' } as const;
const H = (s: string) => `HRA_${s}`;

const CHAMBERS = {
  ra: H('right_cardiac_atrium'),
  la: H('left_cardiac_atrium'),
  rv: H('heart_right_ventricle'),
  lv: H('heart_left_ventricle'),
};
const VALVES: Record<ValveId, string> = {
  tricuspid: H('tricuspid_valve'),
  mitral: H('mitral_valve'),
  pulmonary: H('pulmonary_valve'),
  aortic: H('aortic_valve'),
};

interface Pulsing {
  mesh: Mesh;
  base: Matrix4;
  pivot: Vector3;
  signal: 'lvVolume' | 'laVolume';
  ref: number;
}

/**
 * Cardiovascular module runtime: adds procedural geometry to the engine and
 * animates the cardiac cycle (chamber volumes, valves, conduction, blood flow).
 */
export class CardioRuntime {
  time = 0;
  playing = true;
  timing: Timing;
  private flow = new FlowSystem();
  private pulsing: Pulsing[] = [];
  private conductionMeshes: { mesh: Mesh; node: keyof ReturnType<typeof conduction> }[] = [];
  private centerlines: Record<string, Vec3[]>;
  private radii: Record<string, number> = {};
  private parents = new Map<string, string | null>();

  private readonly bbox: Box;
  /** Limb landmarks: measured from this body's skin (fallback: mapped from the male reference). */
  private readonly limb: Record<keyof typeof LIMB, Vec3>;

  constructor(
    private readonly engine: Engine,
    profile: { bbox: Box; centerlines: RawCenterlines; limb?: Record<keyof typeof LIMB, number[]> },
  ) {
    this.bbox = profile.bbox;
    this.limb = (profile.limb as Record<keyof typeof LIMB, Vec3> | undefined) ?? mapAll(LIMB, REFERENCE_BBOX, profile.bbox);
    this.timing = timingFor(engine.store.get(heartRateAtom));
    const raw = profile.centerlines;
    const pts: Record<string, Vec3[]> = {};
    for (const [k, v] of Object.entries(raw)) {
      pts[k] = v.points as unknown as Vec3[];
      this.radii[k] = v.radius;
    }
    this.centerlines = orientAll(pts, mapAll(LANDMARKS, REFERENCE_BBOX, this.bbox));
    this.buildLimbVessels();
    this.buildConduction();
    this.buildFlow();
    this.buildPulsing();
    this.parents = parentIndex(engine.tree);

    this.unsubs.push(engine.store.sub(heartRateAtom, () => {
      const hr = engine.store.get(heartRateAtom);
      const phase = this.phase();
      this.timing = timingFor(hr);
      // Keep the same relative position in the cycle.
      this.time = this.timing.starts[phase.index]! + phase.progress * this.timing.durations[phase.index]!;
    }));
    this.unsubs.push(engine.store.sub(hiddenAtom, () => this.applyFlowTransparency()));
    this.applyFlowTransparency();
    engine.onFrame((dt) => this.update(dt));
  }

  private unsubs: (() => void)[] = [];

  dispose(): void {
    this.unsubs.forEach((u) => u());
    this.unsubs = [];
  }

  phase(): PhaseAt {
    return phaseAt(this.timing, this.time);
  }

  /** Jump to the start of the next / previous phase. */
  step(direction: 1 | -1): void {
    const { index } = this.phase();
    const next = (index + direction + PHASES.length) % PHASES.length;
    const cycleStart = this.time - this.phase().cycleTime;
    this.time = cycleStart + this.timing.starts[next]! + (direction === -1 && next > index ? -this.timing.period : 0) + 1e-4;
  }

  /** End point of a vessel centerline, or undefined if this body's model lacks it. */
  private end(name: string, which: 'start' | 'end'): Vec3 | undefined {
    const p = this.centerlines[H(name)];
    if (!p?.length) return undefined;
    return which === 'start' ? p[0]! : p[p.length - 1]!;
  }

  /** Map a male-reference point into this body's frame. */
  private ref(p: Vec3): Vec3 {
    return mapPoint(p, REFERENCE_BBOX, this.bbox);
  }

  private offsetX(p: Vec3 | undefined, dx: number): Vec3 | undefined {
    return p ? [p[0] + dx, p[1], p[2]] : undefined;
  }

  // ───────── Geometry ─────────

  private buildLimbVessels(): void {
    // Anchors on the real model, with fallbacks for vessels a body's dataset lacks
    // (e.g. HRA VH_F has no brachiocephalic or external iliac veins).
    const svcTop = this.end('superior_vena_cava', 'start');
    const pick = (...c: (Vec3 | undefined)[]) => c.find((x) => !!x)!;
    const vessels = limbVessels(
      {
        leftSubclavianEnd: pick(this.end('left_subclavian_artery_b', 'end'), this.ref([0.025, 0.612, 0.008])),
        brachiocephalicEnd: pick(this.end('brachiocephalic_artery_b', 'end'), this.ref([-0.018, 0.607, 0.024])),
        leftCarotidEnd: pick(this.end('left_common_carotid_artery_b', 'end'), this.ref([0.031, 0.681, 0.03])),
        leftBrachiocephalicVeinStart: pick(this.end('brachiocephalic_vein_L', 'start'), this.offsetX(svcTop, 0.07), this.ref([0.046, 0.61, 0.026])),
        rightBrachiocephalicVeinStart: pick(this.end('brachiocephalic_vein_R', 'start'), this.offsetX(svcTop, -0.02), this.ref([-0.045, 0.61, 0.02])),
        aortaEnd: pick(this.end('descending_aorta_b', 'end'), this.ref([0.012, 0.19, 0.025])),
        leftExternalIliacVeinStart: pick(this.end('external_iliac_vein_L', 'start'), this.end('common_iliac_vein_L', 'start'), this.ref([0.06, 0.06, 0.04])),
        rightExternalIliacVeinStart: pick(this.end('external_iliac_vein_R', 'start'), this.end('common_iliac_vein_R', 'start'), this.ref([-0.05, 0.06, 0.04])),
      },
      this.limb,
      (p) => this.ref(p),
    );
    const root = new Group();
    root.name = 'cv.proc';
    const arteries = new Group();
    arteries.name = 'cv.proc.arteries';
    const veins = new Group();
    veins.name = 'cv.proc.veins';
    root.add(arteries, veins);
    const node: TreeNode = {
      id: 'cv.proc',
      name: 'Neck & limb vessels (schematic)',
      children: [
        { id: 'cv.proc.arteries', name: 'Arteries', children: [], color: PALETTE.oxygenated },
        { id: 'cv.proc.veins', name: 'Veins', children: [], color: PALETTE.deoxygenated },
      ],
    };
    for (const v of vessels) {
      const color = v.kind === 'artery' ? PALETTE.oxygenated : PALETTE.deoxygenated;
      const mesh = new Mesh(taperedTube(curveThrough([...v.points]), v.radius, 64, 10), tissue(color));
      mesh.name = v.id;
      (v.kind === 'artery' ? arteries : veins).add(mesh);
      node.children[v.kind === 'artery' ? 0 : 1]!.children.push({ id: v.id, name: v.name, children: [], color });
      this.centerlines[v.id] = v.points;
      this.radii[v.id] = v.radius;
    }
    this.procVessels = vessels;
    this.engine.addNode('vessels', node, root);
  }

  private procVessels: ProcVessel[] = [];

  private buildConduction(): void {
    const e = this.engine;
    const svcEnd = new Vector3(...(this.end('superior_vena_cava', 'end') ?? this.engine.center(CHAMBERS.ra).toArray()));
    const tric = e.center(VALVES.tricuspid);
    const sept = e.vertices(H('interventricular_septum'), 1500);
    const septC = e.center(H('interventricular_septum'));
    const septTop = sept.reduce((a, b) => (b.y > a.y ? b : a));
    const apex = sept.reduce((a, b) => (b.distanceTo(septTop) > a.distanceTo(septTop) ? b : a));
    const lvC = e.center(CHAMBERS.lv);
    const rvC = e.center(CHAMBERS.rv);
    const n = lvC.clone().sub(rvC).normalize();
    const av = tric.clone().lerp(septTop, 0.5);
    const hisEnd = septTop.clone().lerp(septC, 0.35);

    const mat = () =>
      new MeshPhysicalMaterial({ color: PALETTE.nerve, emissive: '#ffcc33', emissiveIntensity: 0.15, roughness: 0.4, clearcoat: 0.6 });
    const group = new Group();
    group.name = 'cv.conduction';
    const add = (id: string, node: keyof ReturnType<typeof conduction>, objs: Mesh[]) => {
      const g = new Group();
      g.name = id;
      for (const m of objs) {
        m.material = mat();
        g.add(m);
        this.conductionMeshes.push({ mesh: m, node });
      }
      group.add(g);
    };
    const ball = (p: Vector3, r: number) => {
      const m = new Mesh(taperedTube(curveThrough([p.clone().addScalar(-r * 0.6), p.clone().addScalar(r * 0.6)]), r, 4, 10));
      return m;
    };
    const tube = (pts: Vector3[], r: number) => new Mesh(taperedTube(curveThrough(pts), r, 32, 8));
    add('cv.proc.sa-node', 'sa', [ball(svcEnd, 0.003)]);
    add('cv.proc.av-node', 'av', [ball(av, 0.0028)]);
    add('cv.proc.his', 'his', [tube([av, hisEnd], 0.0012)]);
    const off = (p: Vector3, s: number) => p.clone().addScaledVector(n, s);
    const mid = hisEnd.clone().lerp(apex, 0.5);
    const purkinje: Mesh[] = [
      tube([hisEnd, off(mid, 0.004), off(apex, 0.003)], 0.001),
      tube([hisEnd, off(mid, -0.004), off(apex, -0.003)], 0.001),
    ];
    for (const [chamber, sign] of [[CHAMBERS.lv, 1], [CHAMBERS.rv, -1]] as const) {
      const verts = e
        .vertices(chamber, 3000)
        .filter((v) => {
          const d = v.distanceTo(apex);
          return d > 0.012 && d < 0.032;
        });
      const count = chamber === CHAMBERS.lv ? 5 : 3;
      for (let i = 0; i < count && verts.length; i++) {
        const v = verts[Math.floor((i / count) * verts.length)]!;
        purkinje.push(tube([off(apex, 0.003 * sign), apex.clone().lerp(v, 0.5).addScaledVector(n, 0.002 * sign), v], 0.0006));
      }
    }
    add('cv.proc.bundles', 'bundles', purkinje);
    e.addNode(
      'heart',
      {
        id: 'cv.conduction',
        name: 'Conduction system',
        color: PALETTE.nerve,
        children: [
          { id: 'cv.proc.sa-node', name: 'SA node', children: [], color: PALETTE.nerve, hotspot: true },
          { id: 'cv.proc.av-node', name: 'AV node', children: [], color: PALETTE.nerve, hotspot: true },
          { id: 'cv.proc.his', name: 'Bundle of His', children: [], color: PALETTE.nerve },
          { id: 'cv.proc.bundles', name: 'Bundle branches & Purkinje fibres', children: [], color: PALETTE.nerve },
        ],
      },
      group,
    );
  }

  private buildFlow(): void {
    const f = this.flow;
    const addStream = (pts: Vec3[] | Vector3[], channel: string, color: string, radius: number, speed: number) => {
      if (pts.length < 2) return;
      const curve = curveThrough(pts as Vec3[]);
      f.add(curve, {
        channel,
        color,
        size: Math.min(0.0032, Math.max(0.0008, radius * 0.5)),
        density: 1 / Math.max(0.0045, radius * 2.6),
        speed,
      });
    };
    for (const [name, pts] of Object.entries(this.centerlines)) {
      if (name.startsWith('cv.')) continue; // procedural handled below
      const kind = vesselKind(name);
      const color = kind === 'portal' ? PARTICLE.portal : PARTICLE[vesselOxygenation(name)];
      addStream(pts, kind === 'artery' ? 'arterial' : 'venous', color, this.radii[name] ?? 0.003, kind === 'artery' ? 0.09 : 0.05);
    }
    for (const v of this.procVessels) {
      addStream(v.points, v.kind === 'artery' ? 'arterial' : 'venous', v.kind === 'artery' ? PARTICLE.oxygenated : PARTICLE.deoxygenated, v.radius, v.kind === 'artery' ? 0.12 : 0.06);
    }
    // Intracardiac paths
    const e = this.engine;
    const c = (id: string) => e.center(id);
    const v3 = (p: Vec3 | undefined, fallback: Vector3) => (p ? new Vector3(...p) : fallback);
    const ra = c(CHAMBERS.ra), rv = c(CHAMBERS.rv), la = c(CHAMBERS.la), lv = c(CHAMBERS.lv);
    const blue = PARTICLE.deoxygenated, red = PARTICLE.oxygenated;
    addStream([v3(this.end('superior_vena_cava', 'end'), ra.clone().add(new Vector3(0, 0.02, 0))), ra], 'venous', blue, 0.006, 0.04);
    addStream([v3(this.end('inferior_vena_cava_a', 'end'), ra.clone().add(new Vector3(0, -0.02, 0))), ra], 'venous', blue, 0.006, 0.04);
    addStream([ra, c(VALVES.tricuspid), rv], 'inflow', blue, 0.007, 0.05);
    addStream([rv, c(VALVES.pulmonary), v3(this.end('pulmonary_trunk', 'start'), c(VALVES.pulmonary).add(new Vector3(0, 0.01, 0)))], 'outflow', blue, 0.007, 0.05);
    for (const pv of ['pulmonary_vein_R_inf', 'pulmonary_vein_R_sup', 'pulmonary_vein_L_inf', 'pulmonary_vein_L_sup']) {
      addStream([v3(this.end(pv, 'end'), la.clone().add(new Vector3(0, 0, -0.02))), la], 'venous', red, 0.005, 0.04);
    }
    addStream([la, c(VALVES.mitral), lv], 'inflow', red, 0.007, 0.05);
    addStream([lv, c(VALVES.aortic), v3(this.end('ascending_aorta', 'start'), c(VALVES.aortic).add(new Vector3(0, 0.01, 0)))], 'outflow', red, 0.007, 0.05);
    f.finalize();
    e.addNode('vessels', { id: 'cv.flow', name: 'Blood flow (animated)', children: [], color: '#ffffff' }, f.group, { pickable: false });
  }

  private buildPulsing(): void {
    const sets: [string, 'lvVolume' | 'laVolume', number][] = [
      [CHAMBERS.lv, 'lvVolume', 120],
      [CHAMBERS.rv, 'lvVolume', 120],
      [CHAMBERS.la, 'laVolume', 65],
      [CHAMBERS.ra, 'laVolume', 65],
    ];
    for (const [id, signal, ref] of sets) {
      const centre = this.engine.center(id);
      for (const mesh of this.engine.meshes(id)) {
        mesh.updateMatrix();
        const pivot = mesh.parent ? mesh.parent.worldToLocal(centre.clone()) : centre.clone();
        this.pulsing.push({ mesh, base: mesh.matrix.clone(), pivot, signal, ref });
        mesh.matrixAutoUpdate = false;
      }
    }
  }

  private applyFlowTransparency(): void {
    const hidden = this.engine.store.get(hiddenAtom);
    const flowOn = isVisible(this.parents.size ? this.parents : parentIndex(this.engine.tree), hidden, 'cv.flow');
    this.engine.setOpacity('vessels', flowOn ? 0.45 : 1);
  }

  // ───────── Animation ─────────

  private readonly m = new Matrix4();
  private readonly t1 = new Matrix4();

  private update(realDt: number): void {
    const dt = this.playing ? realDt * this.engine.store.get(cycleSpeedAtom) : 0;
    this.time += dt;
    const at = this.phase();

    for (const p of this.pulsing) {
      const v = sampleSignal(p.signal, at);
      const k = 1 + 0.35 * (Math.cbrt(v / p.ref) - 1);
      this.m.makeTranslation(p.pivot.x, p.pivot.y, p.pivot.z);
      this.m.multiply(this.t1.makeScale(k, k, k));
      this.m.multiply(this.t1.makeTranslation(-p.pivot.x, -p.pivot.y, -p.pivot.z));
      p.mesh.matrix.multiplyMatrices(this.m, p.base);
      p.mesh.matrixWorldNeedsUpdate = true;
    }

    for (const [valve, id] of Object.entries(VALVES) as [ValveId, string][]) {
      if (this.engine.isEmphasized(id)) continue;
      const o = valveOpenness(this.timing, valve, this.time);
      for (const mesh of this.engine.meshes(id)) {
        const mat = mesh.material as MeshPhysicalMaterial;
        mat.emissive.setRGB(0.15 * o, 0.75 * o, 0.45 * o);
      }
    }

    const act = conduction(this.timing, this.time);
    for (const { mesh, node } of this.conductionMeshes) {
      const a = node === 'bundles' ? Math.max(act.bundles, act.purkinje) : act[node];
      (mesh.material as MeshPhysicalMaterial).emissiveIntensity = 0.15 + 3 * a;
    }

    const lv = flowLevels(this.timing, this.time);
    this.flow.setChannelSpeed('arterial', 0.35 + 1.9 * lv.ejection);
    this.flow.setChannelSpeed('venous', 1);
    this.flow.setChannelSpeed('inflow', 0.08 + 2.4 * lv.filling);
    this.flow.setChannelSpeed('outflow', 0.08 + 2.4 * lv.ejection);
    this.flow.update(dt);
  }
}

export type { Object3D };
