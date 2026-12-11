import { atomWithStorage } from 'jotai/utils';

export const HUB_NAME = 'Study Hub';

/** The learner's level (level id), '' = show all levels. */
export const hubLevelAtom = atomWithStorage<string>('hub.level', '', undefined, { getOnInit: true });
export const hubSubjectAtom = atomWithStorage<string>('hub.subject', '', undefined, { getOnInit: true });

export type HubView = 'grid' | 'list';
export const hubViewAtom = atomWithStorage<HubView>('hub.view', 'grid', undefined, { getOnInit: true });
/** Favourite module ids (device-local). */
export const hubFavoritesAtom = atomWithStorage<string[]>('hub.favorites', [], undefined, { getOnInit: true });
export const hubFavoritesOnlyAtom = atomWithStorage<boolean>('hub.favoritesOnly', false, undefined, { getOnInit: true });
export const hubStatusAtom = atomWithStorage<'' | 'available' | 'planned'>('hub.status', '', undefined, { getOnInit: true });
export const hubTagAtom = atomWithStorage<string>('hub.tag', '', undefined, { getOnInit: true });
export const hubSortAtom = atomWithStorage<'recommended' | 'title' | 'subject'>('hub.sort', 'subject', undefined, { getOnInit: true });
