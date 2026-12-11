import { describe, expect, it } from 'vitest';
import { createActor } from 'xstate';
import { noteEditorMachine } from '../../../src/core/logic/note-editor-machine';

describe('noteEditorMachine', () => {
  it('starts closed', () => {
    const actor = createActor(noteEditorMachine).start();
    expect(actor.getSnapshot().value).toBe('closed');
    expect(actor.getSnapshot().context).toEqual({ noteId: null, initialFeatures: [], initialAttachments: [], session: 0 });
  });

  it('OPEN → editing.idle with context; TOGGLE_LINK toggles linking; SAVED; CLOSE', () => {
    const actor = createActor(noteEditorMachine).start();
    actor.send({ type: 'TOGGLE_LINK' }); // ignored while closed
    actor.send({ type: 'OPEN', noteId: null, features: ['cv.heart'] });
    expect(actor.getSnapshot().value).toEqual({ editing: 'idle' });
    expect(actor.getSnapshot().context).toEqual({ noteId: null, initialFeatures: ['cv.heart'], initialAttachments: [], session: 1 });

    actor.send({ type: 'TOGGLE_LINK' });
    expect(actor.getSnapshot().value).toEqual({ editing: 'linking' });
    actor.send({ type: 'TOGGLE_LINK' });
    expect(actor.getSnapshot().value).toEqual({ editing: 'idle' });

    actor.send({ type: 'SAVED', noteId: 'n1' });
    expect(actor.getSnapshot().context.noteId).toBe('n1');
    expect(actor.getSnapshot().value).toEqual({ editing: 'idle' });

    actor.send({ type: 'CLOSE' });
    expect(actor.getSnapshot().value).toBe('closed');
    actor.send({ type: 'SAVED', noteId: 'n2' }); // ignored while closed
    expect(actor.getSnapshot().context.noteId).toBe('n1');
  });

  it('OPEN while editing re-enters, bumps session and defaults features', () => {
    const actor = createActor(noteEditorMachine).start();
    actor.send({ type: 'OPEN', noteId: 'a', features: ['x'] });
    actor.send({ type: 'TOGGLE_LINK' });
    actor.send({ type: 'OPEN', noteId: 'b' });
    expect(actor.getSnapshot().value).toEqual({ editing: 'idle' });
    expect(actor.getSnapshot().context).toEqual({ noteId: 'b', initialFeatures: [], initialAttachments: [], session: 2 });
  });

  it('OPEN can pre-add attachments (e.g. an exhibit)', () => {
    const actor = createActor(noteEditorMachine).start();
    const att = { id: 'a1', kind: 'scene' as const, sceneId: 'cv.heart-wall', name: 'Wall', createdAt: 't' };
    actor.send({ type: 'OPEN', noteId: null, attachments: [att] });
    expect(actor.getSnapshot().context.initialAttachments).toEqual([att]);
  });
});
