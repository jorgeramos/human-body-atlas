import type { Box } from './logic/frame';
import maleMetrics from './data/metrics.male.json';
import femaleMetrics from './data/metrics.female.json';

/** Render-side assets for each body profile (see core/model/profiles.ts for the catalogue). */
export interface BodyAssets {
  id: string;
  /** Folder under public/models/hra/. */
  modelDir: string;
  bbox: Box;
  /** Limb landmarks (left side) measured from this body's skin by the asset pipeline. */
  limb: Record<'shoulder' | 'elbow' | 'wrist' | 'hip' | 'knee' | 'ankle', number[]>;
  centerlines: () => Promise<Record<string, { points: number[][]; radius: number }>>;
}

export const REFERENCE_BBOX: Box = maleMetrics.bbox;

export const BODY_ASSETS: Record<string, BodyAssets> = {
  male: {
    id: 'male',
    modelDir: 'male',
    bbox: maleMetrics.bbox,
    limb: maleMetrics.limb,
    centerlines: () => import('../cardiovascular/data/centerlines.male.json').then((m) => m.default),
  },
  female: {
    id: 'female',
    modelDir: 'female',
    bbox: femaleMetrics.bbox,
    limb: femaleMetrics.limb,
    centerlines: () => import('../cardiovascular/data/centerlines.female.json').then((m) => m.default),
  },
};
