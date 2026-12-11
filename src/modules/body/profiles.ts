import type { Box } from './logic/frame';
import maleMetrics from './data/metrics.male.json';
import femaleMetrics from './data/metrics.female.json';

/** Render-side assets for each body profile (see core/model/profiles.ts for the catalogue). */
export interface BodyAssets {
  id: string;
  /** Folder under public/models/hra/. */
  modelDir: string;
  bbox: Box;
  centerlines: () => Promise<Record<string, { points: number[][]; radius: number }>>;
}

export const REFERENCE_BBOX: Box = maleMetrics.bbox;

export const BODY_ASSETS: Record<string, BodyAssets> = {
  male: {
    id: 'male',
    modelDir: 'male',
    bbox: maleMetrics.bbox,
    centerlines: () => import('../cardiovascular/data/centerlines.male.json').then((m) => m.default),
  },
  female: {
    id: 'female',
    modelDir: 'female',
    bbox: femaleMetrics.bbox,
    centerlines: () => import('../cardiovascular/data/centerlines.female.json').then((m) => m.default),
  },
};
