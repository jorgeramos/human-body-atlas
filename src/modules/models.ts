import type { ModelSpec } from '../core/render/engine';
import { PALETTE } from '../core/render/materials';

/**
 * HRA 3D reference organs (CC BY 4.0) — see docs/ATTRIBUTION.md.
 * Colour rules follow the anatomical convention: oxygen-rich red, oxygen-poor blue
 * (note the pulmonary circuit is inverted), portal purple.
 */
const base = (dir: string) => `${import.meta.env.BASE_URL}models/hra/${dir}/`;

/** Structures that get a clickable 3D hotspot. */
const HOTSPOTS = new Set([
  'HRA_left_cardiac_atrium',
  'HRA_right_cardiac_atrium',
  'HRA_heart_left_ventricle',
  'HRA_heart_right_ventricle',
  'HRA_aortic_arch',
  'HRA_ascending_aorta',
  'HRA_pulmonary_trunk',
  'HRA_superior_vena_cava',
  'HRA_inferior_vena_cava_b',
  'HRA_descending_aorta_b',
  'HRA_left_common_carotid_artery_b',
  'HRA_brachiocephalic_vein_L',
  'HRA_hepatic_portal_vein',
  'HRA_renal_vein_L',
  'HRA_left_anterior_descending_artery',
  'HRA_right_coronary_artery',
  'HRA_mitral_valve',
  'HRA_aortic_valve',
  'HRA_tricuspid_valve',
  'HRA_pulmonary_valve',
]);

export function vesselColor(raw: string): string {
  const n = raw.toLowerCase();
  if (n.includes('portal') || /mesenteric_vein|splenic_vein|colic_vein|sigmoid_vein|superior_rectal_vein|pancreaticoduodenal|cystic_vein|ileocolic_vein/.test(n))
    return PALETTE.portal;
  if (n.includes('pulmonary_vein')) return PALETTE.oxygenated;
  if (n.includes('pulmonary_artery') || n.includes('pulmonary_trunk')) return PALETTE.deoxygenated;
  if (n.includes('cardiac_vein') || n.includes('coronary_sinus') || n.includes('vein_of_left')) return PALETTE.coronaryVein;
  if (/vein|vena_cava|venous/.test(n)) return PALETTE.deoxygenated;
  if (/coronary|descending_artery|marginal|diagonal/.test(n)) return PALETTE.coronaryArtery;
  return PALETTE.oxygenated;
}

function heartColor(raw: string): { color: string; opacity?: number } {
  const n = raw.toLowerCase();
  if (n.includes('valve')) return { color: PALETTE.valve };
  if (n.includes('papillary')) return { color: '#e48a7a' };
  if (n.includes('septum')) return { color: PALETTE.septum };
  if (n.includes('left')) return { color: '#c4404a', opacity: 0.72 };
  if (n.includes('right')) return { color: '#5a6fc4', opacity: 0.72 };
  return { color: PALETTE.myocardium };
}

/** Models for a body profile (folder under public/models/hra). Node names are canonical `HRA_…`. */
export const modelsFor = (dir: string): ModelSpec[] => [
  {
    url: `${base(dir)}skin.glb`,
    rootId: 'body',
    rootName: 'Body outline',
    style: () => ({ color: PALETTE.skin, ghost: true }),
  },
  {
    url: `${base(dir)}heart.glb`,
    rootId: 'heart',
    rootName: 'Heart',
    style: (raw) => ({ ...heartColor(raw), hotspot: HOTSPOTS.has(raw) }),
  },
  {
    url: `${base(dir)}vasculature.glb`,
    rootId: 'vessels',
    rootName: 'Blood vessels',
    style: (raw) => ({ color: vesselColor(raw), hotspot: HOTSPOTS.has(raw) }),
  },
  {
    url: `${base(dir)}lungs.glb`,
    rootId: 'lungs',
    rootName: 'Lungs (context)',
    style: (raw) => ({ color: raw.includes('cartilage') || raw.includes('trachea') ? '#d9cfc0' : PALETTE.lung, opacity: 0.28 }),
  },
];
