import { atom, createStore } from 'jotai';
import { atomWithStorage } from 'jotai/utils';
import type { DatePreset, SourceKind } from '../model/notes';

/**
 * Application state (Jotai). One store is shared by React (via <Provider>) and
 * the framework-agnostic 3D engine (via store.get/set/sub).
 * `atomWithStorage` atoms persist to localStorage.
 */
export type Theme = 'dark' | 'light';
export type Visibility = Record<string, boolean>;

const opts = { getOnInit: true } as const;

export const appStore = createStore();

// ── Viewer
export const themeAtom = atomWithStorage<Theme>('hb.theme', 'dark', undefined, opts);
export const labelsAtom = atomWithStorage<boolean>('hb.labels', true, undefined, opts);
/** Hidden node ids (true = hidden). Context models start hidden. */
export const hiddenAtom = atomWithStorage<Visibility>('hb.hidden', { lungs: true, 'cv.conduction': true }, undefined, opts);
export const selectedAtom = atom<string | null>(null);
export const hoveredAtom = atom<string | null>(null);

// ── Cardiac cycle
export const heartRateAtom = atomWithStorage<number>('hb.cycle.hr', 75, undefined, opts);
export const cycleSpeedAtom = atomWithStorage<number>('hb.cycle.speed', 0.5, undefined, opts);

// ── Body profile (see core/model/profiles.ts)
export const bodyProfileAtom = atomWithStorage<string>('hb.body', 'male', undefined, opts);

// ── Navigation & layout
export type NavMode = 'orbit' | 'pan' | 'zoom';
export const navModeAtom = atomWithStorage<NavMode>('hb.nav.mode', 'orbit', undefined, opts);
export const leftPanelOpenAtom = atomWithStorage<boolean>('hb.panel.left', true, undefined, opts);
export const rightPanelOpenAtom = atomWithStorage<boolean>('hb.panel.right', true, undefined, opts);

// ── Media viewer (reference media, exhibits, note attachments)
export type MediaView = (
  | { kind: 'exhibit'; exhibitId: string; title: string; caption?: string; mediaId?: string }
  | { kind: 'model'; url: string; title: string }
) & {
  /** The view this one was opened from (for Back). */
  prev?: MediaView;
};
export const mediaViewAtom = atom<MediaView | null>(null);

// ── Panels
export type RightTab = 'study' | 'notes';
export const rightTabAtom = atomWithStorage<RightTab>('hb.rightTab', 'study', undefined, opts);
export const cyclePanelOpenAtom = atomWithStorage<boolean>('hb.cyclePanel', true, undefined, opts);

// ── Cross-route intent: a feature to select & zoom to once a module's 3D scene is ready.
export const pendingFocusAtom = atom<string | null>(null);

// ── Notes list: which view, and the last move-to-Trash (for the Undo banner)
export const notesViewAtom = atom<'notes' | 'trash'>('notes');
export const notesUndoAtom = atom<{ ids: string[]; at: number } | null>(null);

// ── Last import summary (shown in a global dialog wherever the import was started)
export const importResultAtom = atom<import('../storage/notes-db').ImportSummary | null>(null);

// ── Personal notes: last successful export (ISO), for backup reminders
export const notesLastExportAtom = atomWithStorage<string | null>('hb.notes.lastExport', null, undefined, opts);

// ── Personal notes browser filters
export interface NotesFilterState {
  text: string;
  topic: string;
  /** Hub module id ('' = all modules). */
  module: string;
  tags: string[];
  feature: string;
  sourceKind: SourceKind | '';
  date: DatePreset;
  hasMedia: boolean;
}
export const notesFilterAtom = atomWithStorage<NotesFilterState>(
  'hb.notes.filter.v2',
  { text: '', topic: '', module: '', tags: [], feature: '', sourceKind: '', date: 'all', hasMedia: false },
  undefined,
  opts,
);
