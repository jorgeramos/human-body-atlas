import type { HasAvailability } from './profiles';
import type { MediaItem } from './media';

/**
 * Core content model. Every body-system module describes itself with these
 * plain-data types; rendering code only *references* ids defined here.
 *
 * ID convention: `<moduleId>.<kebab-name>` — e.g. `cv.left-ventricle`.
 */

export type Vec3 = readonly [number, number, number];

export type Oxygenation = 'oxygenated' | 'deoxygenated' | 'mixed';

export interface LayerDef extends HasAvailability {
  /** Globally unique, prefixed with the module id: `cv.chambers`. */
  id: string;
  name: string;
  description?: string;
  defaultVisible: boolean;
}

export interface StructureDef extends HasAvailability {
  /** Globally unique, prefixed with the module id: `cv.left-ventricle`. */
  id: string;
  name: string;
  /** Synonyms / eponyms, searchable. */
  aka?: string[];
  /** The layer whose visibility controls this structure. */
  layer: string;
  /** Free-form grouping shown in the UI: Chamber, Valve, Artery, Vein... */
  category: string;
  /** Body region, e.g. Thorax, Neck, Upper limb. */
  region?: string;
  /** One-paragraph explanation, the "what is it and why does it matter". */
  summary: string;
  /** High-yield bullet facts. */
  facts: string[];
  /** Clinical correlations (board-style pearls). */
  clinical?: string[];
  oxygenation?: Oxygenation;
  /** Downstream structures along the direction of blood/air/signal flow. */
  flowsTo?: string[];
  /** Show a persistent 3D label when labels are on. */
  label?: boolean;
}

export interface CameraView {
  id: string;
  name: string;
  position: Vec3;
  target: Vec3;
}

export interface TourStep {
  title: string;
  text: string;
  /** Structure to select and highlight. */
  focus?: string;
  /** Camera view id to move to. If absent and `focus` set, camera frames the structure. */
  view?: string;
  /** Layers to force on for this step. */
  showLayers?: string[];
}

export interface Tour extends HasAvailability {
  id: string;
  name: string;
  description: string;
  steps: TourStep[];
}

export interface CustomQuestion extends HasAvailability {
  prompt: string;
  choices: string[];
  answerIndex: number;
  explanation: string;
}

export interface ModuleContent {
  /** Short id used as prefix for all layer/structure ids: `cv`. */
  id: string;
  name: string;
  tagline: string;
  /** Long-form intro shown when the module is opened. Paragraphs separated by blank lines. */
  overview: string;
  /** Hex colour used for UI accents. */
  color: string;
  layers: LayerDef[];
  structures: StructureDef[];
  tours: Tour[];
  views: CameraView[];
  questions: CustomQuestion[];
  /** Reference media (images, video, interactive 3D exhibits…). */
  media?: MediaItem[];
}

export type ModuleStatus = 'ready' | 'planned';

/** Registry entry. Planned modules appear on the roadmap but cannot load. */
export interface ModuleManifest {
  id: string;
  name: string;
  tagline: string;
  color: string;
  status: ModuleStatus;
  /** Base modules (e.g. the body outline) are always loaded and not listed as systems. */
  base?: boolean;
}
