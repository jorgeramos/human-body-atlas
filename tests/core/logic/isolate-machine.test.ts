import { describe, expect, it, vi } from 'vitest';
import { createActor } from 'xstate';
import { isolateMachine, type IsolateSnapshot } from '../../../src/core/logic/isolate-machine';

const snapA: IsolateSnapshot = { hidden: { skin: true }, camera: { pos: [0, 0, 1] } };
const snapB: IsolateSnapshot = { hidden: {}, camera: 'other' };

function start() {
  const showOnly = vi.fn();
  const focus = vi.fn();
  const restore = vi.fn();
  const actor = createActor(
    isolateMachine.provide({
      actions: {
        showOnly: (_, p) => showOnly(p),
        focus: (_, p) => focus(p),
        restore: (_, p) => restore(p),
      },
    }),
  ).start();
  return { actor, showOnly, focus, restore };
}

describe('isolateMachine', () => {
  it('starts normal with empty context', () => {
    const { actor } = start();
    expect(actor.getSnapshot().value).toBe('normal');
    expect(actor.getSnapshot().context).toEqual({ target: null, snapshot: null });
  });

  it('ISOLATE a → isolated, snapshot taken, showOnly + focus(a)', () => {
    const { actor, showOnly, focus, restore } = start();
    actor.send({ type: 'ISOLATE', id: 'a', snapshot: snapA });
    expect(actor.getSnapshot().value).toBe('isolated');
    expect(actor.getSnapshot().context).toEqual({ target: 'a', snapshot: snapA });
    expect(showOnly).toHaveBeenCalledWith({ id: 'a' });
    expect(focus).toHaveBeenCalledWith({ id: 'a' });
    expect(restore).not.toHaveBeenCalled();
  });

  it('ISOLATE b while isolating a switches target and keeps the original snapshot', () => {
    const { actor, showOnly, focus, restore } = start();
    actor.send({ type: 'ISOLATE', id: 'a', snapshot: snapA });
    actor.send({ type: 'ISOLATE', id: 'b', snapshot: snapB });
    expect(actor.getSnapshot().value).toBe('isolated');
    expect(actor.getSnapshot().context).toEqual({ target: 'b', snapshot: snapA });
    expect(showOnly).toHaveBeenLastCalledWith({ id: 'b' });
    expect(focus).toHaveBeenLastCalledWith({ id: 'b' });
    expect(restore).not.toHaveBeenCalled();
  });

  it('ISOLATE of the current target toggles back and restores the original snapshot', () => {
    const { actor, restore } = start();
    actor.send({ type: 'ISOLATE', id: 'a', snapshot: snapA });
    actor.send({ type: 'ISOLATE', id: 'b', snapshot: snapB });
    actor.send({ type: 'ISOLATE', id: 'b', snapshot: snapB });
    expect(actor.getSnapshot().value).toBe('normal');
    expect(actor.getSnapshot().context).toEqual({ target: null, snapshot: null });
    expect(restore).toHaveBeenCalledTimes(1);
    expect(restore).toHaveBeenCalledWith({ snapshot: snapA });
  });

  it('EXIT restores and clears; EXIT in normal is ignored', () => {
    const { actor, restore } = start();
    actor.send({ type: 'EXIT' });
    expect(actor.getSnapshot().value).toBe('normal');
    expect(restore).not.toHaveBeenCalled();
    actor.send({ type: 'ISOLATE', id: 'a', snapshot: snapA });
    actor.send({ type: 'EXIT' });
    expect(actor.getSnapshot().value).toBe('normal');
    expect(actor.getSnapshot().context).toEqual({ target: null, snapshot: null });
    expect(restore).toHaveBeenCalledWith({ snapshot: snapA });
  });

  it('default (no-op) actions run without throwing', () => {
    const actor = createActor(isolateMachine).start();
    actor.send({ type: 'ISOLATE', id: 'a', snapshot: snapA });
    actor.send({ type: 'ISOLATE', id: 'a', snapshot: snapA });
    expect(actor.getSnapshot().value).toBe('normal');
  });
});
