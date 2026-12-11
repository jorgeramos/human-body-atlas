import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../../../../src/core/model/types';
import { along, LIMB, limbVessels, type Anchors } from '../../../../src/modules/cardiovascular/logic/limb-vessels';

const m = (p: Vec3): Vec3 => [-p[0], p[1], p[2]];

/** Anchors chosen to be bilaterally symmetric so every paired vessel mirrors exactly. */
const left = {
  subclavian: [0.05, 0.6, 0.0] as Vec3,
  carotid: [0.03, 0.7, 0.03] as Vec3, // equals the authored left carotid bifurcation
  bcv: [0.06, 0.6, 0.02] as Vec3,
  eiv: [0.07, 0.05, 0.04] as Vec3,
};
const symmetric: Anchors = {
  leftSubclavianEnd: left.subclavian,
  brachiocephalicEnd: m(left.subclavian),
  leftCarotidEnd: left.carotid,
  leftBrachiocephalicVeinStart: left.bcv,
  rightBrachiocephalicVeinStart: m(left.bcv),
  aortaEnd: [0, 0.15, 0.02],
  leftExternalIliacVeinStart: left.eiv,
  rightExternalIliacVeinStart: m(left.eiv),
};

describe('along', () => {
  it('interpolates along the segment and offsets laterally/anteriorly', () => {
    const a: Vec3 = [0, 1, 0];
    const b: Vec3 = [0, 0, 1];
    // Segment pointing straight down: lateral normal is +x for the left limb.
    expect(along(a, b, 0.5, 0, 0, 1)).toEqual([0, 0.5, 0.5]);
    expect(along(a, b, 0.5, 0.1, 0.2, 1)).toEqual([0.1, 0.5, 0.7]);
    expect(along(a, b, 0.5, 0.1, 0.2, -1)).toEqual([-0.1, 0.5, 0.7]);
    expect(along(a, b, 0, 0, 0, 1)).toEqual(a);
    expect(along(a, b, 1, 0, 0, 1)).toEqual(b);
  });

  it('lateral offset is perpendicular to the segment in the frontal plane', () => {
    const { shoulder: S, elbow: E } = LIMB;
    const on = along(S, E, 0.4, 0, 0, 1);
    const off = along(S, E, 0.4, 0.05, 0, 1);
    const seg = [E[0] - S[0], E[1] - S[1]];
    const d = [off[0] - on[0], off[1] - on[1]];
    expect(seg[0]! * d[0]! + seg[1]! * d[1]!).toBeCloseTo(0, 12);
    expect(Math.hypot(d[0]!, d[1]!)).toBeCloseTo(0.05, 12);
    expect(off[2]).toBeCloseTo(on[2], 12);
  });
});

describe('limbVessels', () => {
  const vessels = limbVessels(symmetric);
  const byId = new Map(vessels.map((v) => [v.id, v]));

  it('ids are unique and well-formed; every vessel has ≥2 points and positive radius', () => {
    expect(byId.size).toBe(vessels.length);
    for (const v of vessels) {
      expect(v.id).toMatch(/^cv\.proc\.[lr]-[a-z-]+$/);
      expect(v.points.length).toBeGreaterThanOrEqual(2);
      expect(v.radius).toBeGreaterThan(0);
      expect(v.name).toMatch(v.id.startsWith('cv.proc.l-') ? /\(left\)$/ : /\(right\)$/);
    }
  });

  it('right common carotid exists only on the right; subclavian naming differs by side', () => {
    expect(byId.has('cv.proc.r-common-carotid')).toBe(true);
    expect(byId.has('cv.proc.l-common-carotid')).toBe(false);
    expect(byId.has('cv.proc.l-subclavian-ext')).toBe(true);
    expect(byId.has('cv.proc.r-subclavian')).toBe(true);
  });

  it('paired vessels mirror in x given symmetric anchors', () => {
    const rename = (id: string) => (id === 'cv.proc.l-subclavian-ext' ? 'cv.proc.r-subclavian' : id.replace('cv.proc.l-', 'cv.proc.r-'));
    const lefts = vessels.filter((v) => v.id.startsWith('cv.proc.l-'));
    expect(vessels.length).toBe(2 * lefts.length + 1); // right side has the extra common carotid
    for (const l of lefts) {
      const r = byId.get(rename(l.id))!;
      expect(r, l.id).toBeDefined();
      expect(r.kind).toBe(l.kind);
      expect(r.radius).toBe(l.radius);
      expect(r.points.length).toBe(l.points.length);
      l.points.forEach((p, i) => {
        const q = r.points[i]!;
        expect(q[0]).toBeCloseTo(-p[0], 12);
        expect(q[1]).toBeCloseTo(p[1], 12);
        expect(q[2]).toBeCloseTo(p[2], 12);
      });
    }
  });

  it('vessels start or end at the given anchors', () => {
    const first = (id: string) => byId.get(id)!.points[0];
    const last = (id: string) => byId.get(id)!.points.at(-1);
    expect(first('cv.proc.l-subclavian-ext')).toEqual(symmetric.leftSubclavianEnd);
    expect(first('cv.proc.r-subclavian')).toEqual(symmetric.brachiocephalicEnd);
    expect(first('cv.proc.r-common-carotid')).toEqual(symmetric.brachiocephalicEnd);
    expect(first('cv.proc.l-internal-carotid')).toEqual(symmetric.leftCarotidEnd);
    expect(first('cv.proc.l-external-carotid')).toEqual(symmetric.leftCarotidEnd);
    expect(first('cv.proc.r-internal-carotid')).toEqual(last('cv.proc.r-common-carotid'));
    expect(first('cv.proc.l-common-iliac')).toEqual(symmetric.aortaEnd);
    expect(first('cv.proc.r-common-iliac')).toEqual(symmetric.aortaEnd);
    expect(last('cv.proc.l-ijv')).toEqual(symmetric.leftBrachiocephalicVeinStart);
    expect(last('cv.proc.r-ijv')).toEqual(symmetric.rightBrachiocephalicVeinStart);
    expect(last('cv.proc.l-subclavian-vein')).toEqual(symmetric.leftBrachiocephalicVeinStart);
    expect(last('cv.proc.l-femoral-vein')).toEqual(symmetric.leftExternalIliacVeinStart);
    expect(last('cv.proc.r-femoral-vein')).toEqual(symmetric.rightExternalIliacVeinStart);
  });

  it('branches connect: arm and leg trees share junction points', () => {
    const first = (id: string) => byId.get(id)!.points[0];
    const last = (id: string) => byId.get(id)!.points.at(-1);
    for (const p of ['l', 'r']) {
      expect(first(`cv.proc.${p}-radial`)).toEqual(last(`cv.proc.${p}-brachial`));
      expect(first(`cv.proc.${p}-ulnar`)).toEqual(last(`cv.proc.${p}-brachial`));
      expect(first(`cv.proc.${p}-internal-iliac`)).toEqual(last(`cv.proc.${p}-common-iliac`));
      expect(first(`cv.proc.${p}-femoral-artery`)).toEqual(last(`cv.proc.${p}-common-iliac`));
      expect(first(`cv.proc.${p}-tibial-artery`)).toEqual(last(`cv.proc.${p}-femoral-artery`));
      expect(last(`cv.proc.${p}-ssv`)).toEqual(byId.get(`cv.proc.${p}-femoral-vein`)!.points[1]);
      expect(last(`cv.proc.${p}-basilic`)).toEqual(first(`cv.proc.${p}-subclavian-vein`));
    }
  });

  it('uses asymmetric anchors as given (no mirroring of anchors)', () => {
    const asym = limbVessels({ ...symmetric, aortaEnd: [0.01, 0.15, 0.02], rightExternalIliacVeinStart: [-0.2, 0, 0] });
    const get = (id: string) => asym.find((v) => v.id === id)!;
    expect(get('cv.proc.r-common-iliac').points[0]).toEqual([0.01, 0.15, 0.02]);
    expect(get('cv.proc.r-femoral-vein').points.at(-1)).toEqual([-0.2, 0, 0]);
  });
});
