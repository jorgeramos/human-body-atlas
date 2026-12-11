import { atomWithStorage } from 'jotai/utils';

export const HUB_NAME = 'Study Hub';

/** The learner's level (level id), '' = show all levels. */
export const hubLevelAtom = atomWithStorage<string>('hub.level', '', undefined, { getOnInit: true });
export const hubSubjectAtom = atomWithStorage<string>('hub.subject', '', undefined, { getOnInit: true });
