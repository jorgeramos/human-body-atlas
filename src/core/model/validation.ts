import type { ModuleContent } from './types';

/**
 * Static integrity checks for module content. Every module's test suite runs
 * this so broken references never reach the UI. Returns a list of problems.
 */
export function validateContent(c: ModuleContent, external: ReadonlySet<string> = new Set()): string[] {
  const errors: string[] = [];
  const prefix = `${c.id}.`;
  const layerIds = new Set<string>();
  const structureIds = new Set<string>();
  const viewIds = new Set<string>();

  for (const l of c.layers) {
    if (!l.id.startsWith(prefix)) errors.push(`layer "${l.id}" must start with "${prefix}"`);
    if (layerIds.has(l.id)) errors.push(`duplicate layer "${l.id}"`);
    layerIds.add(l.id);
  }
  for (const s of c.structures) {
    if (!s.id.startsWith(prefix)) errors.push(`structure "${s.id}" must start with "${prefix}"`);
    if (structureIds.has(s.id)) errors.push(`duplicate structure "${s.id}"`);
    structureIds.add(s.id);
    if (!layerIds.has(s.layer)) errors.push(`structure "${s.id}" references unknown layer "${s.layer}"`);
    if (!s.summary.trim()) errors.push(`structure "${s.id}" has empty summary`);
    if (s.facts.length === 0) errors.push(`structure "${s.id}" has no facts`);
  }
  for (const v of c.views) {
    if (viewIds.has(v.id)) errors.push(`duplicate view "${v.id}"`);
    viewIds.add(v.id);
  }

  const known = (id: string) => structureIds.has(id) || external.has(id);
  for (const s of c.structures) {
    for (const t of s.flowsTo ?? []) {
      if (!known(t)) errors.push(`structure "${s.id}" flowsTo unknown "${t}"`);
      if (t === s.id) errors.push(`structure "${s.id}" flows into itself`);
    }
  }
  for (const tour of c.tours) {
    if (tour.steps.length === 0) errors.push(`tour "${tour.id}" has no steps`);
    tour.steps.forEach((step, i) => {
      if (step.focus && !known(step.focus)) errors.push(`tour "${tour.id}" step ${i} focuses unknown "${step.focus}"`);
      if (step.view && !viewIds.has(step.view)) errors.push(`tour "${tour.id}" step ${i} uses unknown view "${step.view}"`);
      for (const l of step.showLayers ?? []) {
        if (!layerIds.has(l)) errors.push(`tour "${tour.id}" step ${i} shows unknown layer "${l}"`);
      }
    });
  }
  for (const m of c.media ?? []) {
    if (!m.id.startsWith(prefix)) errors.push(`media "${m.id}" must start with "${prefix}"`);
    if (m.kind === 'scene3d' && !m.sceneId) errors.push(`media "${m.id}" is scene3d without sceneId`);
    if (m.kind !== 'scene3d' && !m.url) errors.push(`media "${m.id}" needs a url`);
    for (const sid of m.structures) if (!known(sid)) errors.push(`media "${m.id}" references unknown "${sid}"`);
  }
  c.questions.forEach((q, i) => {
    if (q.answerIndex < 0 || q.answerIndex >= q.choices.length) errors.push(`question ${i} answerIndex out of range`);
    if (new Set(q.choices).size !== q.choices.length) errors.push(`question ${i} has duplicate choices`);
  });
  return errors;
}
