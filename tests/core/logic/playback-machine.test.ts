import { describe, expect, it, vi } from 'vitest';
import { createActor } from 'xstate';
import { playbackMachine } from '../../../src/core/logic/playback-machine';

function start() {
  const step = vi.fn();
  const actor = createActor(playbackMachine.provide({ actions: { step: (_, p) => step(p) } })).start();
  return { actor, step };
}

describe('playbackMachine', () => {
  it('starts playing; TOGGLE / PAUSE / PLAY switch states', () => {
    const { actor } = start();
    expect(actor.getSnapshot().value).toBe('playing');
    actor.send({ type: 'TOGGLE' });
    expect(actor.getSnapshot().value).toBe('paused');
    actor.send({ type: 'TOGGLE' });
    expect(actor.getSnapshot().value).toBe('playing');
    actor.send({ type: 'PAUSE' });
    expect(actor.getSnapshot().value).toBe('paused');
    actor.send({ type: 'PAUSE' });
    expect(actor.getSnapshot().value).toBe('paused');
    actor.send({ type: 'PLAY' });
    expect(actor.getSnapshot().value).toBe('playing');
    actor.send({ type: 'PLAY' });
    expect(actor.getSnapshot().value).toBe('playing');
  });

  it('STEP pauses and steps with the given direction', () => {
    const { actor, step } = start();
    actor.send({ type: 'STEP', direction: 1 });
    expect(actor.getSnapshot().value).toBe('paused');
    expect(step).toHaveBeenLastCalledWith({ direction: 1 });
    actor.send({ type: 'STEP', direction: -1 });
    expect(actor.getSnapshot().value).toBe('paused');
    expect(step).toHaveBeenLastCalledWith({ direction: -1 });
    expect(step).toHaveBeenCalledTimes(2);
  });

  it('default step action is a no-op', () => {
    const actor = createActor(playbackMachine).start();
    actor.send({ type: 'STEP', direction: 1 });
    expect(actor.getSnapshot().value).toBe('paused');
  });
});
