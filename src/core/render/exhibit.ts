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
}

export interface Exhibit {
  root: Object3D;
  hotspots: ExhibitHotspot[];
  /** Initial camera. */
  view: { position: Vec3; target: Vec3 };
  params?: ExhibitParam[];
  setParam?(id: string, value: number): void;
  update?(dt: number): void;
  dispose?(): void;
}

export type ExhibitFactory = () => Exhibit;
