import { createContext, useContext, type ReactNode } from 'react';
import { useActorRef } from '@xstate/react';
import type { ActorRefFrom } from 'xstate';
import { noteEditorMachine } from '@/core/logic/note-editor-machine';

type NoteEditorActor = ActorRefFrom<typeof noteEditorMachine>;
const Ctx = createContext<NoteEditorActor | null>(null);

/** Provides a note-editor actor. Used by the hub notes page and inside each module app. */
export function NoteEditorProvider({ children }: { children: ReactNode }) {
  const actor = useActorRef(noteEditorMachine);
  return <Ctx.Provider value={actor}>{children}</Ctx.Provider>;
}

export function useNoteEditor(): NoteEditorActor {
  const a = useContext(Ctx);
  if (!a) throw new Error('useNoteEditor outside NoteEditorProvider');
  return a;
}
