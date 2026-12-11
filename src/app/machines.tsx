import { createContext, useContext, useEffect, type ReactNode } from 'react';
import { useActorRef } from '@xstate/react';
import type { ActorRefFrom } from 'xstate';
import { isolateMachine } from '@/core/logic/isolate-machine';
import { playbackMachine } from '@/core/logic/playback-machine';
import { noteEditorMachine } from '@/core/logic/note-editor-machine';
import type { CameraPose } from '@/core/render/engine';
import { useCardio, useEngine } from './useEngine';

interface Machines {
  isolate: ActorRefFrom<typeof isolateMachine>;
  playback: ActorRefFrom<typeof playbackMachine>;
  noteEditor: ActorRefFrom<typeof noteEditorMachine>;
}

const MachinesContext = createContext<Machines | null>(null);

/** Creates the app's XState actors and wires their side effects to the engine. */
export function MachinesProvider({ children }: { children: ReactNode }) {
  const engine = useEngine();
  const cardio = useCardio();
  const isolate = useActorRef(
    isolateMachine.provide({
      actions: {
        showOnly: (_, { id }) => engine.setHidden(engine.isolatedVisibility(id)),
        focus: (_, { id }) => {
          engine.select(id);
          // Let visibility apply before framing.
          requestAnimationFrame(() => engine.focus(id));
        },
        restore: (_, { snapshot }) => {
          engine.setHidden(snapshot.hidden);
          engine.setCameraPose(snapshot.camera as CameraPose);
        },
      },
    }),
  );
  const playback = useActorRef(
    playbackMachine.provide({
      actions: { step: (_, { direction }) => cardio.step(direction) },
    }),
  );
  useEffect(() => {
    const sub = playback.subscribe((s) => {
      cardio.playing = s.matches('playing');
    });
    return () => sub.unsubscribe();
  }, [playback, cardio]);
  const noteEditor = useActorRef(noteEditorMachine);
  return <MachinesContext.Provider value={{ isolate, playback, noteEditor }}>{children}</MachinesContext.Provider>;
}

export function useMachines(): Machines {
  const m = useContext(MachinesContext);
  if (!m) throw new Error('useMachines outside MachinesProvider');
  return m;
}
