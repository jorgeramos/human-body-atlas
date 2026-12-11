import type { Vec3 } from '../../../core/model/types';

/**
 * Orienting extracted vessel centerlines in the direction of blood flow.
 *
 * Centerlines come out of the asset pipeline in arbitrary order. Each vessel
 * gets a rule saying where its flow comes FROM (arteries: from the parent
 * vessel) or goes TO (veins: into the draining vessel).
 */

export type FlowRule =
  | { kind: 'from-point'; point: Vec3 }
  | { kind: 'to-point'; point: Vec3 }
  | { kind: 'from-vessels'; vessels: string[] }
  | { kind: 'to-vessels'; vessels: string[] };

/** Landmarks in the HRA VH_M frame (metres). */
export interface Landmarks {
  heart: Vec3;
  portaHepatis: Vec3;
  orbitBack: Vec3;
}

/** Male (VH_M) reference landmarks; other bodies map these through their own frame. */
export const LANDMARKS: Landmarks = {
  heart: [0.02, 0.475, 0.045],
  portaHepatis: [-0.03, 0.37, 0.025],
  orbitBack: [0, 0.81, 0],
};

const N = (s: string) => `HRA_${s}`;
const from = (...v: string[]): FlowRule => ({ kind: 'from-vessels', vessels: v.map(N) });
const to = (...v: string[]): FlowRule => ({ kind: 'to-vessels', vessels: v.map(N) });

const PORTAL = to('portal_vein', 'hepatic_portal_vein');
const IMV = to('inferior_mesenteric_vein');
const SMV = to('superior_mesenteric_vein');

/** Flow rules for a body, given its landmarks. */
export function flowRules(lm: Landmarks): Record<string, FlowRule> {
  return {
  // Arteries — leave the heart
  [N('ascending_aorta')]: { kind: 'from-point', point: lm.heart },
  [N('pulmonary_trunk')]: { kind: 'from-point', point: lm.heart },
  [N('aortic_arch')]: from('ascending_aorta'),
  [N('descending_aorta_a')]: from('aortic_arch'),
  [N('descending_aorta_b')]: from('descending_aorta_a'),
  [N('brachiocephalic_artery_a')]: from('aortic_arch'),
  [N('brachiocephalic_artery_b')]: from('brachiocephalic_artery_a'),
  [N('left_common_carotid_artery_a')]: from('aortic_arch'),
  [N('left_common_carotid_artery_b')]: from('left_common_carotid_artery_a'),
  [N('left_subclavian_artery_a')]: from('aortic_arch'),
  [N('left_subclavian_artery_b')]: from('left_subclavian_artery_a'),
  [N('pulmonary_artery_L')]: from('pulmonary_trunk'),
  [N('pulmonary_artery_R')]: from('pulmonary_trunk'),
  [N('left_coronary_artery')]: from('ascending_aorta'),
  [N('right_coronary_artery')]: from('ascending_aorta'),
  [N('left_anterior_descending_artery')]: from('left_coronary_artery'),
  [N('left_circumflex_artery')]: from('left_coronary_artery'),
  [N('diagonal_branch_of_left_anterior_descending_artery')]: from('left_anterior_descending_artery'),
  [N('posterior_left_ventricular_branch')]: from('left_circumflex_artery'),
  [N('left_posterior_descending_branch_of_circumflex_branch_of_left_coronary_artery')]: from('left_circumflex_artery'),
  [N('left_marginal_vein')]: to('coronary_sinus'),
  [N('diagonal_branch_of_anterior_descending_branch_of_left_coronary_artery')]: from('left_anterior_descending_artery'),
  [N('left_marginal_branch')]: from('left_circumflex_artery'),
  [N('right_marginal_artery')]: from('right_coronary_artery'),
  [N('right_posterior_descending_artery')]: from('right_coronary_artery'),
  [N('celiac_trunk')]: from('descending_aorta_b'),
  [N('superior_mesenteric_artery')]: from('descending_aorta_b'),
  [N('inferior_mesenteric_artery')]: from('descending_aorta_b'),
  [N('left_renal_artery')]: from('descending_aorta_b'),
  [N('right_renal_artery')]: from('descending_aorta_b'),
  [N('splenic_artery')]: from('celiac_trunk'),
  [N('common_hepatic_artery')]: from('celiac_trunk'),
  [N('proper_hepatic_artery')]: from('common_hepatic_artery'),
  [N('right_hepatic_artery')]: from('proper_hepatic_artery'),
  [N('left_hepatic_artery')]: from('proper_hepatic_artery'),
  [N('anterior_segmental_right_hepatic_artery')]: from('right_hepatic_artery'),
  [N('posterior_segmental_right_hepatic_artery')]: from('right_hepatic_artery'),
  [N('middle_hepatic_artery_branch_of_left_hepatic_artery')]: from('left_hepatic_artery'),
  [N('cystic_artery')]: from('right_hepatic_artery'),
  [N('right_colic_artery')]: from('superior_mesenteric_artery'),
  [N('middle_colic_artery')]: from('superior_mesenteric_artery'),
  [N('ileocolic_artery')]: from('superior_mesenteric_artery'),
  [N('left_colic_artery')]: from('inferior_mesenteric_artery'),
  [N('sigmoid_artery_a')]: from('inferior_mesenteric_artery'),
  [N('sigmoid_artery_b')]: from('inferior_mesenteric_artery'),
  [N('sigmoid_artery_c')]: from('inferior_mesenteric_artery'),
  [N('marginal_artery_of_Drummond')]: from('superior_mesenteric_artery'),
  [N('opthalmic_artery_L')]: { kind: 'from-point', point: lm.orbitBack },
  [N('opthalmic_artery_R')]: { kind: 'from-point', point: lm.orbitBack },
  [N('central_retinal_artery_L')]: { kind: 'from-point', point: lm.orbitBack },
  [N('central_retinal_artery_R')]: { kind: 'from-point', point: lm.orbitBack },
  // Veins — return to the heart
  [N('superior_vena_cava')]: { kind: 'to-point', point: lm.heart },
  [N('inferior_vena_cava_a')]: { kind: 'to-point', point: lm.heart },
  [N('inferior_vena_cava_b')]: to('inferior_vena_cava_a'),
  [N('pulmonary_vein_R_inf')]: { kind: 'to-point', point: lm.heart },
  [N('pulmonary_vein_R_sup')]: { kind: 'to-point', point: lm.heart },
  [N('pulmonary_vein_L_inf')]: { kind: 'to-point', point: lm.heart },
  [N('pulmonary_vein_L_sup')]: { kind: 'to-point', point: lm.heart },
  [N('coronary_sinus')]: { kind: 'to-point', point: lm.heart },
  [N('anterior_cardiac_vein')]: { kind: 'to-point', point: lm.heart },
  [N('great_cardiac_vein')]: to('coronary_sinus'),
  [N('middle_cardiac_vein')]: to('coronary_sinus'),
  [N('small_cardiac_vein')]: to('coronary_sinus'),
  [N('posterior_vein_of_left_ventricle')]: to('coronary_sinus'),
  [N('oblique_vein_of_left_atrium')]: to('coronary_sinus'),
  [N('brachiocephalic_vein_L')]: to('superior_vena_cava'),
  [N('brachiocephalic_vein_R')]: to('superior_vena_cava'),
  [N('right_hepatic_vein')]: to('inferior_vena_cava_a', 'inferior_vena_cava_b'),
  [N('middle_hepatic_vein')]: to('inferior_vena_cava_a', 'inferior_vena_cava_b'),
  [N('left_hepatic_vein')]: to('inferior_vena_cava_a', 'inferior_vena_cava_b'),
  [N('renal_vein_L')]: to('inferior_vena_cava_b'),
  [N('renal_vein_R')]: to('inferior_vena_cava_b'),
  [N('common_iliac_vein_L')]: to('inferior_vena_cava_b'),
  [N('common_iliac_vein_R')]: to('inferior_vena_cava_b'),
  [N('external_iliac_vein_L')]: to('common_iliac_vein_L'),
  [N('external_iliac_vein_R')]: to('common_iliac_vein_R'),
  [N('internal_iliac_vein_L')]: to('common_iliac_vein_L'),
  [N('internal_iliac_vein_R')]: to('common_iliac_vein_R'),
  [N('internal_pudendal_vein_L')]: to('internal_iliac_vein_L'),
  [N('internal_pudendal_vein_R')]: to('internal_iliac_vein_R'),
  [N('middle_rectal_vein_L')]: to('internal_iliac_vein_L'),
  [N('middle_rectal_vein_R')]: to('internal_iliac_vein_R'),
  [N('inferior_rectal_vein_L')]: to('internal_pudendal_vein_L'),
  [N('inferior_rectal_vein_R')]: to('internal_pudendal_vein_R'),
  [N('median_sacral_vein')]: to('common_iliac_vein_L'),
  // Portal system — into the liver
  [N('portal_vein')]: { kind: 'to-point', point: lm.portaHepatis },
  [N('hepatic_portal_vein')]: { kind: 'to-point', point: lm.portaHepatis },
  [N('left_branch_of_portal_vein')]: { kind: 'from-point', point: lm.portaHepatis },
  [N('right_branch_of_portal_vein')]: { kind: 'from-point', point: lm.portaHepatis },
  [N('splenic_vein')]: PORTAL,
  [N('superior_mesenteric_vein')]: PORTAL,
  [N('cystic_vein')]: PORTAL,
  [N('inferior_mesenteric_vein')]: to('splenic_vein', 'superior_mesenteric_vein'),
  [N('superior_rectal_vein')]: IMV,
  [N('sigmoid_vein')]: IMV,
  [N('left_colic_vein')]: IMV,
  [N('right_colic_vein')]: SMV,
  [N('middle_colic_vein')]: SMV,
  [N('ileocolic_vein')]: SMV,
  [N('inferior_pancreaticoduodenal_vein')]: SMV,
  // Orbit veins drain backwards (to the cavernous sinus)
  [N('ophthalmic_vein_L')]: { kind: 'to-point', point: lm.orbitBack },
  [N('ophthalmic_vein_R')]: { kind: 'to-point', point: lm.orbitBack },
  [N('superior_ophthalmic_vein_L')]: { kind: 'to-point', point: lm.orbitBack },
  [N('superior_ophthalmic_vein_R')]: { kind: 'to-point', point: lm.orbitBack },
  [N('inferior_ophthalmic_vein_L')]: { kind: 'to-point', point: lm.orbitBack },
  [N('inferior_ophthalmic_vein_R')]: { kind: 'to-point', point: lm.orbitBack },
  [N('central_retinal_vein_L')]: { kind: 'to-point', point: lm.orbitBack },
  [N('central_retinal_vein_R')]: { kind: 'to-point', point: lm.orbitBack },
  };
}

export const FLOW_RULES = flowRules(LANDMARKS);

export const dist = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

export function nearest(p: Vec3, sets: Vec3[][]): number {
  let m = Infinity;
  for (const s of sets) for (const q of s) m = Math.min(m, dist(p, q));
  return m;
}

/** Return the points ordered upstream → downstream according to the rule. */
export function orient(points: Vec3[], rule: FlowRule, centerlines: Record<string, Vec3[]>): Vec3[] {
  const a = points[0]!;
  const b = points[points.length - 1]!;
  let firstIsUpstream: boolean;
  switch (rule.kind) {
    case 'from-point':
      firstIsUpstream = dist(a, rule.point) <= dist(b, rule.point);
      break;
    case 'to-point':
      firstIsUpstream = dist(a, rule.point) >= dist(b, rule.point);
      break;
    case 'from-vessels':
    case 'to-vessels': {
      const sets = rule.vessels.map((v) => centerlines[v]).filter((s): s is Vec3[] => !!s);
      const da = nearest(a, sets);
      const db = nearest(b, sets);
      firstIsUpstream = rule.kind === 'from-vessels' ? da <= db : da >= db;
      break;
    }
  }
  return firstIsUpstream ? points : [...points].reverse();
}

export type VesselKind = 'artery' | 'vein' | 'portal';

export function vesselKind(name: string): VesselKind {
  const n = name.toLowerCase();
  if (n.includes('portal') || /mesenteric_vein|splenic_vein|colic_vein|sigmoid_vein|superior_rectal_vein|pancreaticoduodenal|cystic_vein|ileocolic_vein/.test(n)) return 'portal';
  if (/vein|vena_cava|coronary_sinus/.test(n)) return 'vein';
  return 'artery';
}

/** Blood oxygenation carried by a vessel — the pulmonary circuit is inverted. */
export function vesselOxygenation(name: string): 'oxygenated' | 'deoxygenated' {
  const n = name.toLowerCase();
  if (n.includes('pulmonary_vein')) return 'oxygenated';
  if (n.includes('pulmonary_artery') || n.includes('pulmonary_trunk')) return 'deoxygenated';
  return vesselKind(name) === 'artery' ? 'oxygenated' : 'deoxygenated';
}

/** Default rule for vessels not listed: arteries from the aorta, veins into the venae cavae. */
export function ruleFor(name: string, rules: Record<string, FlowRule> = FLOW_RULES): FlowRule {
  return (
    rules[name] ??
    (vesselKind(name) === 'artery'
      ? from('ascending_aorta', 'aortic_arch', 'descending_aorta_a', 'descending_aorta_b')
      : to('superior_vena_cava', 'inferior_vena_cava_a', 'inferior_vena_cava_b'))
  );
}

/** Orient every centerline in a set. */
export function orientAll(centerlines: Record<string, Vec3[]>, landmarks: Landmarks = LANDMARKS): Record<string, Vec3[]> {
  const rules = landmarks === LANDMARKS ? FLOW_RULES : flowRules(landmarks);
  const out: Record<string, Vec3[]> = {};
  for (const [name, pts] of Object.entries(centerlines)) out[name] = orient(pts, ruleFor(name, rules), centerlines);
  return out;
}
