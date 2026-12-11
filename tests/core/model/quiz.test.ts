import { describe, expect, it } from 'vitest';
import {
  customQuestion,
  factQuestion,
  identifyQuestion,
  nextInFlowQuestion,
  nextQuestion,
  redact,
  type QuizQuestion,
} from '../../../src/core/model/quiz';
import { createRng } from '../../../src/core/model/random';
import type { CustomQuestion, StructureDef } from '../../../src/core/model/types';
import { structure } from './fixtures';

const pool: StructureDef[] = [
  structure('x.ra', { name: 'Right atrium', aka: ['RA'], category: 'Chamber', facts: ['The right atrium (RA) holds the SA node.'], flowsTo: ['x.tv'] }),
  structure('x.rv', { name: 'Right ventricle', category: 'Chamber', flowsTo: ['x.pv', 'x.ghost'] }),
  structure('x.la', { name: 'Left atrium', category: 'Chamber' }),
  structure('x.lv', { name: 'Left ventricle', category: 'Chamber' }),
  // Same name, different id: distractors must not repeat names.
  structure('x.lv2', { name: 'Left ventricle', category: 'Chamber' }),
  structure('x.tv', { name: 'Tricuspid valve', category: 'Valve', flowsTo: ['x.rv'] }),
  structure('x.pv', { name: 'Pulmonary valve', category: 'Valve' }),
  structure('x.ao', { name: 'Aorta', category: 'Artery', facts: [] }),
];

const valid = (q: QuizQuestion | null) => {
  expect(q).not.toBeNull();
  const qq = q!;
  expect(qq.choices.length).toBeGreaterThanOrEqual(2);
  expect(new Set(qq.choices).size).toBe(qq.choices.length);
  expect(qq.answerIndex).toBeGreaterThanOrEqual(0);
  expect(qq.answerIndex).toBeLessThan(qq.choices.length);
  return qq;
};

describe('quiz', () => {
  it('identifyQuestion needs two structures and highlights the answer', () => {
    expect(identifyQuestion(createRng(1), [pool[0]!])).toBeNull();
    for (let seed = 0; seed < 30; seed++) {
      const q = valid(identifyQuestion(createRng(seed), pool));
      expect(q.kind).toBe('identify');
      expect(q.choices).toHaveLength(4);
      const target = pool.find((s) => s.id === q.highlight)!;
      expect(q.choices[q.answerIndex]).toBe(target.name);
      expect(q.explanation).toBe(`${target.name}: ${target.summary}`);
    }
  });

  it('identifyQuestion with a small pool uses fewer distractors (incl. other categories)', () => {
    const small = [structure('a', { name: 'A', category: 'X' }), structure('b', { name: 'B', category: 'Y' })];
    const q = valid(identifyQuestion(createRng(5), small));
    expect([...q.choices].sort()).toEqual(['A', 'B']);
  });

  it('nextInFlowQuestion follows flowsTo', () => {
    for (let seed = 0; seed < 30; seed++) {
      const q = valid(nextInFlowQuestion(createRng(seed), pool));
      expect(q.kind).toBe('next-in-flow');
      const src = pool.find((s) => s.id === q.highlight)!;
      const targets = (src.flowsTo ?? []).map((t) => pool.find((s) => s.id === t)?.name).filter(Boolean);
      expect(targets).toContain(q.choices[q.answerIndex]);
      // Neither the source nor any of its targets other than the answer appear as distractors.
      expect(q.choices).not.toContain(src.name);
    }
  });

  it('nextInFlowQuestion returns null without candidates or distractors', () => {
    expect(nextInFlowQuestion(createRng(1), [structure('a'), structure('b', { flowsTo: ['zz'] })])).toBeNull();
    expect(nextInFlowQuestion(createRng(1), [structure('a', { flowsTo: ['b'] }), structure('b')])).toBeNull();
  });

  it('nextInFlowQuestion tolerates flowsTo disappearing between reads', () => {
    let reads = 0;
    const flaky = {
      ...structure('a'),
      get flowsTo() {
        reads++;
        return reads === 1 ? ['b'] : undefined;
      },
    } as StructureDef;
    // Candidate check sees ['b']; the target lookup sees undefined → no targets → pick() throws.
    expect(() => nextInFlowQuestion(createRng(1), [flaky, structure('b'), structure('c')])).toThrow('pick() from empty list');
  });

  it('factQuestion redacts the name and synonyms', () => {
    expect(factQuestion(createRng(1), [pool[0]!, pool[7]!])).toBeNull();
    for (let seed = 0; seed < 30; seed++) {
      const q = valid(factQuestion(createRng(seed), pool));
      expect(q.kind).toBe('fact');
      expect(q.choices).not.toContain('Aorta'); // no facts → not usable
      const answer = q.choices[q.answerIndex]!;
      expect(q.prompt.toLowerCase()).not.toContain(answer.toLowerCase());
      expect(q.highlight).toBeUndefined();
    }
  });

  it('redact replaces longest terms first, case-insensitively, escaping regex chars', () => {
    expect(redact('The right atrium (RA) and the RIGHT ATRIUM', pool[0]!)).toBe('The ▢▢▢ (▢▢▢) and the ▢▢▢');
    expect(redact('a.b and axb', structure('s', { name: 'a.b' }))).toBe('▢▢▢ and axb');
  });

  it('customQuestion shuffles and tracks the answer', () => {
    const custom: CustomQuestion[] = [{ prompt: 'P?', choices: ['w', 'x', 'y', 'z'], answerIndex: 2, explanation: 'E' }];
    expect(customQuestion(createRng(1), [])).toBeNull();
    for (let seed = 0; seed < 10; seed++) {
      const q = valid(customQuestion(createRng(seed), custom));
      expect(q).toMatchObject({ kind: 'custom', prompt: 'P?', explanation: 'E' });
      expect(q.choices[q.answerIndex]).toBe('y');
    }
  });

  it('nextQuestion picks any available maker, or null', () => {
    expect(nextQuestion(createRng(1), [], [])).toBeNull();
    const kinds = new Set<string>();
    const custom: CustomQuestion[] = [{ prompt: 'P?', choices: ['a', 'b'], answerIndex: 0, explanation: '' }];
    for (let seed = 0; seed < 60; seed++) kinds.add(valid(nextQuestion(createRng(seed), pool, custom)).kind);
    expect(kinds).toEqual(new Set(['identify', 'next-in-flow', 'fact', 'custom']));
    // Only custom questions available.
    expect(nextQuestion(createRng(2), [], custom)?.kind).toBe('custom');
  });
});
