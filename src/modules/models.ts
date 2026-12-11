import type { ModelSpec } from '../core/render/engine';
import { PALETTE } from '../core/render/materials';

/**
 * HRA 3D reference organs (CC BY 4.0) — see docs/ATTRIBUTION.md.
 * Colour rules follow the anatomical convention: oxygen-rich red, oxygen-poor blue
 * (note the pulmonary circuit is inverted), portal purple.
 */
const BASE = `${import.meta.env.BASE_URL}models/hra/`;

/** Structures that get a clickable 3D hotspot. */
const HOTSPOTS = new Set([
  'VH_M_left_cardiac_atrium',
  'VH_M_right_cardiac_atrium',
  'VH_M_heart_left_ventricle',
  'VH_M_heart_right_ventricle',
  'VH_M_aortic_arch',
  'VH_M_ascending_aorta',
  'VH_M_pulmonary_trunk',
  'VH_M_superior_vena_cava',
  'VH_M_inferior_vena_cava_b',
  'VH_M_descending_aorta_b',
  'VH_M_left_common_carotid_artery_b',
  'VH_M_brachiocephalic_vein_L',
  'VH_M_hepatic_portal_vein',
  'VH_M_renal_vein_L',
  'VH_M_left_anterior_descending_artery',
  'VH_M_right_coronary_artery',
  'VH_M_mitral_valve',
  'VH_M_aortic_valve',
  'VH_M_tricuspid_valve',
  'VH_M_pulmonary_valve',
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

export const MODELS: ModelSpec[] = [
  {
    url: `${BASE}skin.glb`,
    rootId: 'body',
    rootName: 'Body outline',
    style: () => ({ color: PALETTE.skin, ghost: true }),
  },
  {
    url: `${BASE}heart.glb`,
    rootId: 'heart',
    rootName: 'Heart',
    style: (raw) => ({ ...heartColor(raw), hotspot: HOTSPOTS.has(raw) }),
  },
  {
    url: `${BASE}vasculature.glb`,
    rootId: 'vessels',
    rootName: 'Blood vessels',
    style: (raw) => ({ color: vesselColor(raw), hotspot: HOTSPOTS.has(raw) }),
  },
  {
    url: `${BASE}lungs.glb`,
    rootId: 'lungs',
    rootName: 'Lungs (context)',
    style: (raw) => ({ color: raw.includes('cartilage') || raw.includes('trachea') ? '#d9cfc0' : PALETTE.lung, opacity: 0.28 }),
  },
];
