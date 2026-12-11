import type { StructureDef } from './types';

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** Rank structures by how well name / synonyms / category match the query. */
export function searchStructures(all: StructureDef[], query: string, limit = 12): StructureDef[] {
  const q = norm(query.trim());
  if (!q) return [];
  const scored: { s: StructureDef; score: number }[] = [];
  for (const s of all) {
    const name = norm(s.name);
    const akas = (s.aka ?? []).map(norm);
    let score = 0;
    if (name === q || akas.includes(q)) score = 100;
    else if (name.startsWith(q) || akas.some((a) => a.startsWith(q))) score = 60;
    else if (name.includes(q) || akas.some((a) => a.includes(q))) score = 40;
    else if (norm(s.category).includes(q) || norm(s.region ?? '').includes(q)) score = 20;
    else if (norm(s.summary).includes(q)) score = 10;
    if (score > 0) scored.push({ s, score });
  }
  scored.sort((a, b) => b.score - a.score || a.s.name.localeCompare(b.s.name));
  return scored.slice(0, limit).map((x) => x.s);
}
