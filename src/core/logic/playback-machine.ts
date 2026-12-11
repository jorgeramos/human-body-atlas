import { setup } from 'xstate';

/** Animation playback: playing ⇄ paused; STEP advances one cardiac phase while paused. */
export type PlaybackEvent = { type: 'TOGGLE' } | { type: 'PLAY' } | { type: 'PAUSE' } | { type: 'STEP'; direction: 1 | -1 };

export const playbackMachine = setup({
  types: { events: {} as PlaybackEvent },
  actions: {
    step: (_, _p: { direction: 1 | -1 }) => {},
  },
}).createMachine({
  id: 'playback',
  initial: 'playing',
  states: {
    playing: {
      on: {
        TOGGLE: 'paused',
        PAUSE: 'paused',
        STEP: { target: 'paused', actions: { type: 'step', params: ({ event }) => ({ direction: event.direction }) } },
      },
    },
    paused: {
      on: {
        TOGGLE: 'playing',
        PLAY: 'playing',
        STEP: { actions: { type: 'step', params: ({ event }) => ({ direction: event.direction }) } },
      },
    },
  },
});
