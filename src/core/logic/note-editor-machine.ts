import { assign, setup } from 'xstate';

/**
 * Personal-note editor modes:
 *   closed → editing.idle ⇄ editing.linking (click structures in 3D to link them) → closed
 */
export type NoteEditorEvent =
  | { type: 'OPEN'; noteId: string | null; features?: string[] }
  | { type: 'TOGGLE_LINK' }
  | { type: 'CLOSE' }
  | { type: 'SAVED'; noteId: string };

export interface NoteEditorContext {
  noteId: string | null;
  /** Features to pre-link when creating a note (e.g. the current selection). */
  initialFeatures: string[];
  /** Bumped on every OPEN so the form can reset. */
  session: number;
}

export const noteEditorMachine = setup({
  types: { context: {} as NoteEditorContext, events: {} as NoteEditorEvent },
}).createMachine({
  id: 'noteEditor',
  initial: 'closed',
  context: { noteId: null, initialFeatures: [], session: 0 },
  on: {
    OPEN: {
      target: '.editing',
      actions: assign({
        noteId: ({ event }) => event.noteId,
        initialFeatures: ({ event }) => event.features ?? [],
        session: ({ context }) => context.session + 1,
      }),
    },
  },
  states: {
    closed: {},
    editing: {
      initial: 'idle',
      on: {
        CLOSE: '#noteEditor.closed',
        SAVED: { actions: assign({ noteId: ({ event }) => event.noteId }) },
      },
      states: {
        idle: { on: { TOGGLE_LINK: 'linking' } },
        linking: { on: { TOGGLE_LINK: 'idle' } },
      },
    },
  },
});
