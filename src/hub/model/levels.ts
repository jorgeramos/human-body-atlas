/**
 * Education levels used to tag learning modules. Ordered; bands group them for display.
 * Kindergarten → grades 1–12 → college years 1–4 → graduate / professional.
 */
export type LevelBand = 'elementary' | 'middle' | 'high' | 'college' | 'graduate';

export interface Level {
  id: string;
  band: LevelBand;
  /** Long label: "Grade 9", "College Year 2". */
  label: string;
  /** Short label used in ranges: "9", "Y2". */
  short: string;
}

const grade = (n: number, band: LevelBand): Level => ({ id: `g${n}`, band, label: `Grade ${n}`, short: String(n) });

export const LEVELS: readonly Level[] = [
  { id: 'k', band: 'elementary', label: 'Kindergarten', short: 'K' },
  ...[1, 2, 3, 4, 5].map((n) => grade(n, 'elementary')),
  ...[6, 7, 8].map((n) => grade(n, 'middle')),
  ...[9, 10, 11, 12].map((n) => grade(n, 'high')),
  ...[1, 2, 3, 4].map((n): Level => ({ id: `c${n}`, band: 'college', label: `College Year ${n}`, short: `Y${n}` })),
  { id: 'grad', band: 'graduate', label: 'Graduate school', short: 'Graduate' },
  { id: 'med', band: 'graduate', label: 'Medical school', short: 'Medical school' },
];

export const BANDS: readonly { id: LevelBand; label: string }[] = [
  { id: 'elementary', label: 'Elementary' },
  { id: 'middle', label: 'Middle school' },
  { id: 'high', label: 'High school' },
  { id: 'college', label: 'College' },
  { id: 'graduate', label: 'Graduate & professional' },
];

const index = new Map(LEVELS.map((l, i) => [l.id, i]));

export function isLevel(id: string): boolean {
  return index.has(id);
}

/** Inclusive range of level ids, e.g. levelRange('g9', 'g12'). */
export function levelRange(from: string, to: string): string[] {
  const a = index.get(from);
  const b = index.get(to);
  if (a === undefined || b === undefined || a > b) throw new Error(`Invalid level range ${from}…${to}`);
  return LEVELS.slice(a, b + 1).map((l) => l.id);
}

/**
 * Compact human label for a set of levels: consecutive runs within a band are
 * collapsed — "Grades 9–12 · College Y1–Y2 · Medical school".
 */
export function formatLevels(ids: readonly string[]): string {
  const sorted = [...new Set(ids)].filter(isLevel).sort((x, y) => index.get(x)! - index.get(y)!);
  const parts: string[] = [];
  let run: Level[] = [];
  const flush = () => {
    if (!run.length) return;
    const first = run[0]!;
    const last = run[run.length - 1]!;
    if (first.band === 'graduate') parts.push(...run.map((l) => l.label));
    else if (first.band === 'college') parts.push(run.length === 1 ? `College ${first.short}` : `College ${first.short}–${last.short}`);
    else if (run.length === 1) parts.push(first.label);
    else parts.push(`Grades ${first.short}–${last.short}`);
    run = [];
  };
  for (const id of sorted) {
    const l = LEVELS[index.get(id)!]!;
    const prev = run[run.length - 1];
    const contiguous = prev && index.get(prev.id)! + 1 === index.get(l.id)!;
    const sameFamily = prev && (prev.band === 'college') === (l.band === 'college') && (prev.band === 'graduate') === (l.band === 'graduate');
    if (prev && !(contiguous && sameFamily)) flush();
    run.push(l);
  }
  flush();
  return parts.join(' · ');
}
