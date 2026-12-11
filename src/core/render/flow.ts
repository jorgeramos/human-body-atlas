import {
  Color,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  Quaternion,
  SphereGeometry,
  Vector3,
  type ColorRepresentation,
  type Curve,
} from 'three';

/**
 * Generic particle-stream system: particles travel along curves (always
 * authored in the direction of flow). Each stream has a "channel" whose speed
 * the owning module controls every frame — e.g. arterial flow pulses with
 * systole while venous return is steady.
 */
export interface StreamOptions {
  channel: string;
  color: ColorRepresentation;
  /** Particles per metre of path. */
  density?: number;
  /** Particle radius (m). */
  size?: number;
  /** Base speed (m/s) multiplied by the channel speed. */
  speed?: number;
}

interface Stream {
  samples: Vector3[];
  tangents: Vector3[];
  length: number;
  channel: string;
  speed: number;
  size: number;
  offsets: Float32Array;
  mesh: InstancedMesh;
  base: number;
  count: number;
}

const SAMPLES = 96;

export class FlowSystem {
  readonly group = new Group();
  private streams: Stream[] = [];
  private meshes = new Map<string, InstancedMesh>();
  private pending: { curve: Curve<Vector3>; opts: StreamOptions }[] = [];
  private channelSpeed = new Map<string, number>();
  private readonly m = new Matrix4();
  private readonly q = new Quaternion();
  private readonly s = new Vector3();
  private readonly p = new Vector3();
  private readonly up = new Vector3(0, 1, 0);

  add(curve: Curve<Vector3>, opts: StreamOptions): void {
    this.pending.push({ curve, opts });
  }

  /** Allocate instanced meshes once all streams are known (one draw call per colour). */
  finalize(): void {
    const byColor = new Map<string, { curve: Curve<Vector3>; opts: StreamOptions; count: number }[]>();
    for (const item of this.pending) {
      const key = new Color(item.opts.color).getHexString();
      const len = item.curve.getLength();
      const count = Math.max(2, Math.round(len * (item.opts.density ?? 120)));
      (byColor.get(key) ?? byColor.set(key, []).get(key)!).push({ ...item, count });
    }
    const geo = new SphereGeometry(1, 8, 6);
    geo.scale(1, 1.9, 1); // elongated "cell" look, aligned to the tangent
    for (const [key, items] of byColor) {
      const total = items.reduce((a, b) => a + b.count, 0);
      const mesh = new InstancedMesh(geo, new MeshBasicMaterial({ color: `#${key}`, toneMapped: false }), total);
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.frustumCulled = false;
      this.group.add(mesh);
      this.meshes.set(key, mesh);
      let base = 0;
      for (const it of items) {
        const pts = it.curve.getSpacedPoints(SAMPLES);
        const tans = pts.map((_, i) => it.curve.getTangentAt(i / SAMPLES));
        const offsets = new Float32Array(it.count);
        for (let i = 0; i < it.count; i++) offsets[i] = (i + Math.random() * 0.6) / it.count;
        this.streams.push({
          samples: pts,
          tangents: tans,
          length: it.curve.getLength(),
          channel: it.opts.channel,
          speed: it.opts.speed ?? 0.12,
          size: it.opts.size ?? 0.0025,
          offsets,
          mesh,
          base,
          count: it.count,
        });
        base += it.count;
      }
    }
    this.pending = [];
  }

  setChannelSpeed(channel: string, speed: number): void {
    this.channelSpeed.set(channel, speed);
  }

  update(dt: number): void {
    for (const st of this.streams) {
      const v = (st.speed * (this.channelSpeed.get(st.channel) ?? 1) * dt) / st.length;
      for (let i = 0; i < st.count; i++) {
        let t = st.offsets[i]! + v;
        t -= Math.floor(t);
        st.offsets[i] = t;
        const f = t * SAMPLES;
        const k = Math.min(SAMPLES - 1, Math.floor(f));
        const a = st.samples[k]!, b = st.samples[k + 1]!;
        this.p.copy(a).lerp(b, f - k);
        this.q.setFromUnitVectors(this.up, st.tangents[k]!);
        // Fade in/out at stream ends by shrinking.
        const edge = Math.min(1, t * 12, (1 - t) * 12);
        this.s.setScalar(st.size * edge);
        this.m.compose(this.p, this.q, this.s);
        st.mesh.setMatrixAt(st.base + i, this.m);
      }
    }
    for (const mesh of this.meshes.values()) mesh.instanceMatrix.needsUpdate = true;
  }
}
