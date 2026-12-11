import type { CustomQuestion, StructureDef } from './types';
import { pick, shuffle, type Rng } from './random';

export type QuizKind = 'identify' | 'next-in-flow' | 'fact' | 'custom';

export interface QuizQuestion {
  kind: QuizKind;
  prompt: string;
  choices: string[];
  answerIndex: number;
  explanation: string;
  /** Structure to highlight in 3D while asking (identify questions). */
  highlight?: string;
}

const CHOICES = 4;

function distractors(rng: Rng, pool: StructureDef[], correct: StructureDef, n: number): StructureDef[] {
  // Prefer same-category distractors: harder and more educational.
  const same = pool.filter((s) => s.id !== correct.id && s.category === correct.category && s.name !== correct.name);
  const other = pool.filter((s) => s.id !== correct.id && s.category !== correct.category && s.name !== correct.name);
  const picked: StructureDef[] = [];
  for (const s of [...shuffle(rng, same), ...shuffle(rng, other)]) {
    if (picked.length >= n) break;
    if (!picked.some((p) => p.name === s.name)) picked.push(s);
  }
  return picked;
}

function assemble(rng: Rng, correct: string, wrong: string[]): { choices: string[]; answerIndex: number } {
  const choices = shuffle(rng, [correct, ...wrong]);
  return { choices, answerIndex: choices.indexOf(correct) };
}

/** "Which structure is highlighted?" */
export function identifyQuestion(rng: Rng, pool: StructureDef[]): QuizQuestion | null {
  if (pool.length < 2) return null;
  const target = pick(rng, pool);
  const wrong = distractors(rng, pool, target, CHOICES - 1).map((s) => s.name);
  return {
    kind: 'identify',
    prompt: 'Which structure is highlighted?',
    ...assemble(rng, target.name, wrong),
    explanation: `${target.name}: ${target.summary}`,
    highlight: target.id,
  };
}

/** "Blood leaving X flows next into…?" — built from the flowsTo graph. */
export function nextInFlowQuestion(rng: Rng, pool: StructureDef[]): QuizQuestion | null {
  const byId = new Map(pool.map((s) => [s.id, s]));
  const candidates = pool.filter((s) => (s.flowsTo ?? []).some((t) => byId.has(t)));
  if (candidates.length === 0) return null;
  const src = pick(rng, candidates);
  const targets = (src.flowsTo ?? []).map((t) => byId.get(t)).filter((t): t is StructureDef => !!t);
  const answer = pick(rng, targets);
  const excluded = new Set([src.id, ...targets.map((t) => t.id)]);
  const wrong = distractors(rng, pool.filter((s) => !excluded.has(s.id)), answer, CHOICES - 1).map((s) => s.name);
  if (wrong.length === 0) return null;
  return {
    kind: 'next-in-flow',
    prompt: `Following the direction of flow, what comes directly after the ${src.name}?`,
    ...assemble(rng, answer.name, wrong),
    explanation: `${src.name} → ${targets.map((t) => t.name).join(' / ')}.`,
    highlight: src.id,
  };
}

/** Show a fact with the name blanked out; pick the structure it describes. */
export function factQuestion(rng: Rng, pool: StructureDef[]): QuizQuestion | null {
  const usable = pool.filter((s) => s.facts.length > 0);
  if (usable.length < 2) return null;
  const target = pick(rng, usable);
  const fact = pick(rng, target.facts);
  const wrong = distractors(rng, usable, target, CHOICES - 1).map((s) => s.name);
  return {
    kind: 'fact',
    prompt: `Which structure does this describe? “${redact(fact, target)}”`,
    ...assemble(rng, target.name, wrong),
    explanation: `${target.name}: ${fact}`,
  };
}

/** Blank out the structure's own name and synonyms so the fact doesn't give the answer away. */
export function redact(text: string, s: StructureDef): string {
  let out = text;
  for (const term of [s.name, ...(s.aka ?? [])].sort((a, b) => b.length - a.length)) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    out = out.replace(new RegExp(escaped, 'gi'), '▢▢▢');
  }
  return out;
}

export function customQuestion(rng: Rng, questions: CustomQuestion[]): QuizQuestion | null {
  if (questions.length === 0) return null;
  const q = pick(rng, questions);
  const correct = q.choices[q.answerIndex] as string;
  const choices = shuffle(rng, q.choices);
  return { kind: 'custom', prompt: q.prompt, choices, answerIndex: choices.indexOf(correct), explanation: q.explanation };
}

/** Pick a random question kind that can be generated from the pool. */
export function nextQuestion(rng: Rng, pool: StructureDef[], custom: CustomQuestion[]): QuizQuestion | null {
  const makers = shuffle(rng, [
    () => identifyQuestion(rng, pool),
    () => nextInFlowQuestion(rng, pool),
    () => factQuestion(rng, pool),
    () => customQuestion(rng, custom),
  ]);
  for (const make of makers) {
    const q = make();
    if (q) return q;
  }
  return null;
}
