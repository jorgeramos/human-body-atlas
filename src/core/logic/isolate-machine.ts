import { assign, setup } from 'xstate';

/**
 * Isolate mode as a toggle:
 *  - ISOLATE(a) from normal       → snapshot visibility + camera, show only a, zoom to it.
 *  - ISOLATE(b) while isolating a → switch to b (original snapshot kept), zoom to b.
 *  - ISOLATE(a) while isolating a → restore the snapshot (visibility + camera).
 *  - EXIT                         → restore the snapshot.
 * Side effects are injected by the app with `.provide({ actions })`.
 */
export interface IsolateSnapshot {
  hidden: Record<string, boolean>;
  camera: unknown;
}

export type IsolateEvent = { type: 'ISOLATE'; id: string; snapshot: IsolateSnapshot } | { type: 'EXIT' };

export interface IsolateContext {
  target: string | null;
  snapshot: IsolateSnapshot | null;
}

const isolateTo = [
  { type: 'showOnly', params: ({ event }: { event: Extract<IsolateEvent, { type: 'ISOLATE' }> }) => ({ id: event.id }) },
  { type: 'focus', params: ({ event }: { event: Extract<IsolateEvent, { type: 'ISOLATE' }> }) => ({ id: event.id }) },
] as const;

export const isolateMachine = setup({
  types: { context: {} as IsolateContext, events: {} as IsolateEvent },
  actions: {
    showOnly: (_, _p: { id: string }) => {},
    focus: (_, _p: { id: string }) => {},
    restore: (_, _p: { snapshot: IsolateSnapshot }) => {},
    clear: assign({ target: null, snapshot: null }),
  },
  guards: {
    isCurrentTarget: ({ context, event }) => event.type === 'ISOLATE' && event.id === context.target,
  },
}).createMachine({
  id: 'isolate',
  initial: 'normal',
  context: { target: null, snapshot: null },
  states: {
    normal: {
      on: {
        ISOLATE: {
          target: 'isolated',
          actions: [assign({ target: ({ event }) => event.id, snapshot: ({ event }) => event.snapshot }), ...isolateTo],
        },
      },
    },
    isolated: {
      on: {
        ISOLATE: [
          {
            guard: 'isCurrentTarget',
            target: 'normal',
            actions: [{ type: 'restore', params: ({ context }) => ({ snapshot: context.snapshot! }) }, 'clear'],
          },
          { actions: [assign({ target: ({ event }) => event.id }), ...isolateTo] },
        ],
        EXIT: {
          target: 'normal',
          actions: [{ type: 'restore', params: ({ context }) => ({ snapshot: context.snapshot! }) }, 'clear'],
        },
      },
    },
  },
});
