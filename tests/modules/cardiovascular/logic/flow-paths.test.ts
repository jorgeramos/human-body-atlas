import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../../../../src/core/model/types';
import centerlinesJson from '../../../../src/modules/cardiovascular/data/centerlines.male.json';
import {
  dist,
  FLOW_RULES,
  LANDMARKS,
  nearest,
  orient,
  orientAll,
  ruleFor,
  vesselKind,
  vesselOxygenation,
  type FlowRule,
} from '../../../../src/modules/cardiovascular/logic/flow-paths';

const line: Vec3[] = [
  [0, 0, 0],
  [1, 0, 0],
  [2, 0, 0],
];
const reversed = [...line].reverse();

describe('geometry helpers', () => {
  it('dist and nearest', () => {
    expect(dist([0, 0, 0], [3, 4, 0])).toBe(5);
    expect(nearest([0, 0, 0], [[[5, 0, 0]], [[0, 2, 0], [0, 0, 1]]])).toBe(1);
    expect(nearest([0, 0, 0], [])).toBe(Infinity);
  });
});

describe('orient', () => {
  const near: Vec3 = [-1, 0, 0];
  const cl = { parent: [[-0.5, 0, 0] as Vec3], child: [[2.5, 0, 0] as Vec3] };

  it.each<[string, FlowRule]>([
    ['from-point', { kind: 'from-point', point: near }],
    ['to-point', { kind: 'to-point', point: [3, 0, 0] }],
    ['from-vessels', { kind: 'from-vessels', vessels: ['parent', 'missing'] }],
    ['to-vessels', { kind: 'to-vessels', vessels: ['child'] }],
  ])('%s: keeps already-oriented points and flips reversed ones', (_k, rule) => {
    expect(orient(line, rule, cl)).toBe(line);
    const flipped = orient(reversed, rule, cl);
    expect(flipped).toEqual(line);
    expect(reversed[0]).toEqual([2, 0, 0]); // input not mutated
  });

  it('ties keep the given order', () => {
    const sym: Vec3[] = [
      [-1, 0, 0],
      [1, 0, 0],
    ];
    expect(orient(sym, { kind: 'from-point', point: [0, 0, 0] }, {})).toBe(sym);
    expect(orient(sym, { kind: 'to-point', point: [0, 0, 0] }, {})).toBe(sym);
    // No known vessels → both distances Infinity → tie.
    expect(orient(sym, { kind: 'from-vessels', vessels: ['nope'] }, {})).toBe(sym);
    expect(orient(sym, { kind: 'to-vessels', vessels: [] }, {})).toBe(sym);
  });
});

describe('vessel classification', () => {
  it.each([
    ['HRA_portal_vein', 'portal'],
    ['HRA_left_branch_of_portal_vein', 'portal'],
    ['HRA_superior_mesenteric_vein', 'portal'],
    ['HRA_splenic_vein', 'portal'],
    ['HRA_left_colic_vein', 'portal'],
    ['HRA_sigmoid_vein', 'portal'],
    ['HRA_superior_rectal_vein', 'portal'],
    ['HRA_inferior_pancreaticoduodenal_vein', 'portal'],
    ['HRA_cystic_vein', 'portal'],
    ['HRA_ileocolic_vein', 'portal'],
    ['HRA_middle_rectal_vein_L', 'vein'],
    ['HRA_superior_vena_cava', 'vein'],
    ['HRA_coronary_sinus', 'vein'],
    ['HRA_pulmonary_vein_L_sup', 'vein'],
    ['HRA_ascending_aorta', 'artery'],
    ['HRA_ileocolic_artery', 'artery'],
    ['HRA_Pulmonary_Trunk', 'artery'],
  ])('vesselKind(%s) = %s', (name, kind) => {
    expect(vesselKind(name)).toBe(kind);
  });

  it.each([
    ['HRA_pulmonary_vein_R_inf', 'oxygenated'],
    ['HRA_pulmonary_artery_L', 'deoxygenated'],
    ['HRA_PULMONARY_TRUNK', 'deoxygenated'],
    ['HRA_ascending_aorta', 'oxygenated'],
    ['HRA_superior_vena_cava', 'deoxygenated'],
    ['HRA_portal_vein', 'deoxygenated'],
  ])('vesselOxygenation(%s) = %s', (name, ox) => {
    expect(vesselOxygenation(name)).toBe(ox);
  });
});

describe('ruleFor', () => {
  it('returns the explicit rule when listed', () => {
    expect(ruleFor('HRA_ascending_aorta')).toEqual({ kind: 'from-point', point: LANDMARKS.heart });
    expect(ruleFor('HRA_splenic_vein')).toBe(FLOW_RULES['HRA_splenic_vein']);
  });

  it('defaults arteries to flow from the aorta and veins into the cavae', () => {
    expect(ruleFor('HRA_mystery_artery')).toEqual({
      kind: 'from-vessels',
      vessels: ['HRA_ascending_aorta', 'HRA_aortic_arch', 'HRA_descending_aorta_a', 'HRA_descending_aorta_b'],
    });
    expect(ruleFor('HRA_mystery_vein')).toEqual({
      kind: 'to-vessels',
      vessels: ['HRA_superior_vena_cava', 'HRA_inferior_vena_cava_a', 'HRA_inferior_vena_cava_b'],
    });
    expect(ruleFor('HRA_mystery_portal_thing').kind).toBe('to-vessels');
  });

  it('every vessel referenced by a rule follows the VH_M naming', () => {
    for (const rule of Object.values(FLOW_RULES)) {
      if (rule.kind === 'from-vessels' || rule.kind === 'to-vessels') {
        for (const v of rule.vessels) expect(v.startsWith('HRA_')).toBe(true);
      }
    }
  });
});

describe('orientAll on the real centerlines', () => {
  const raw = centerlinesJson as unknown as Record<string, { points: Vec3[]; radius: number }>;
  const input: Record<string, Vec3[]> = {};
  for (const [k, v] of Object.entries(raw)) input[k] = v.points;
  // Scramble: reverse every other vessel so both branches of orient are exercised.
  const scrambled: Record<string, Vec3[]> = {};
  Object.entries(input).forEach(([k, pts], i) => (scrambled[k] = i % 2 ? [...pts].reverse() : pts));
  const out = orientAll(scrambled);
  const H = (s: string) => `HRA_${s}`;
  const first = (s: string) => out[H(s)]![0]!;
  const last = (s: string) => out[H(s)]!.at(-1)!;

  it('keeps every vessel and its point count', () => {
    expect(Object.keys(out).sort()).toEqual(Object.keys(input).sort());
    for (const k of Object.keys(input)) expect(out[k]!.length).toBe(input[k]!.length);
  });

  it('is independent of the input direction', () => {
    expect(orientAll(input)).toEqual(out);
  });

  it('arteries leave the heart; veins return to it', () => {
    expect(dist(first('ascending_aorta'), LANDMARKS.heart)).toBeLessThan(dist(last('ascending_aorta'), LANDMARKS.heart));
    expect(dist(first('pulmonary_trunk'), LANDMARKS.heart)).toBeLessThan(dist(last('pulmonary_trunk'), LANDMARKS.heart));
    expect(dist(last('superior_vena_cava'), LANDMARKS.heart)).toBeLessThan(dist(first('superior_vena_cava'), LANDMARKS.heart));
    expect(dist(last('inferior_vena_cava_a'), LANDMARKS.heart)).toBeLessThan(dist(first('inferior_vena_cava_a'), LANDMARKS.heart));
  });

  it('descending aorta runs downward; portal vein heads to the porta hepatis', () => {
    expect(last('descending_aorta_b')[1]).toBeLessThan(first('descending_aorta_a')[1]);
    expect(dist(last('portal_vein'), LANDMARKS.portaHepatis)).toBeLessThanOrEqual(dist(first('portal_vein'), LANDMARKS.portaHepatis));
  });

  it('branches start near their parent; tributaries end near their drain', () => {
    for (const [name, rule] of Object.entries(FLOW_RULES)) {
      const pts = out[name];
      if (!pts || (rule.kind !== 'from-vessels' && rule.kind !== 'to-vessels')) continue;
      const sets = rule.vessels.map((v) => out[v]).filter((s): s is Vec3[] => !!s);
      if (sets.length === 0) continue;
      const da = nearest(pts[0]!, sets);
      const db = nearest(pts.at(-1)!, sets);
      if (rule.kind === 'from-vessels') expect(da, name).toBeLessThanOrEqual(db);
      else expect(da, name).toBeGreaterThanOrEqual(db);
    }
  });
});

describe('orientAll with a different body frame', () => {
  it('uses the given landmarks', () => {
    const lm = { heart: [10, 0, 0] as const, portaHepatis: [0, 0, 0] as const, orbitBack: [0, 0, 0] as const };
    const out = orientAll({ HRA_ascending_aorta: [[0, 0, 0], [9, 0, 0]] }, lm);
    expect(out.HRA_ascending_aorta![0]).toEqual([9, 0, 0]);
  });
});
