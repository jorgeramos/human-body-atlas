import type { ExhibitFactory } from '../core/render/exhibit';
import { heartWallExhibit } from './cardiovascular/exhibits/heart-wall';

/** Registry of interactive 3D exhibits, keyed by the `sceneId` used in media items. */
export const EXHIBITS: Record<string, ExhibitFactory> = {
  'cv.heart-wall': heartWallExhibit,
};
