import type { Object3D } from 'three';
import type { Vec3 } from '../model/types';

/**
 * An interactive 3D exhibit: a self-contained scene shown in the media viewer
 * (never inside the body). Modules register exhibits in `src/modules/exhibits.ts`.
 */
export interface ExhibitParam {
  id: string;
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  hint?: string;
}

export interface ExhibitHotspot {
  /** Node id; mapped to study content through the module mesh-map. */
  id: string;
  name: string;
  color?: string;
  object: Object3D;
  /** Short callout text shown under the name. */
  description?: string;
  /** Callout number (①, ②…). */
  index?: number;
  /** Local point on `object` where the callout's leader line attaches (default: front centre). */
  anchor?: Vec3;
  /** Small secondary label shown in a right-hand column (e.g. thickness · % of total). */
  aside?: string;
  /** Local point for the aside's leader line. */
  asideAnchor?: Vec3;
}

export interface Exhibit {
  root: Object3D;
  hotspots: ExhibitHotspot[];
  /** Initial camera. */
  view: { position: Vec3; target: Vec3 };
  params?: ExhibitParam[];
  setParam?(id: string, value: number): void;
  /** Dragging vertically over any hotspot adjusts this param (pixels per full range). */
  dragParam?: { id: string; pixelsPerRange: number };
  /** Short notes / quick facts shown in the viewer side panel. */
  notes?: string[];
  update?(dt: number): void;
  dispose?(): void;
}

export type ExhibitFactory = () => Exhibit;
