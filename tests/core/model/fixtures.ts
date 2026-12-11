import type { ModuleContent, StructureDef } from '../../../src/core/model/types';

export const structure = (id: string, over: Partial<StructureDef> = {}): StructureDef => ({
  id,
  name: id,
  layer: 'm.layer',
  category: 'Thing',
  summary: `${id} summary`,
  facts: [`${id} fact`],
  ...over,
});

export const moduleContent = (over: Partial<ModuleContent> = {}): ModuleContent => ({
  id: 'm',
  name: 'Module',
  tagline: 'tag',
  overview: 'overview',
  color: '#fff',
  layers: [{ id: 'm.layer', name: 'Layer', defaultVisible: true }],
  structures: [structure('m.a', { flowsTo: ['m.b'] }), structure('m.b')],
  tours: [],
  views: [],
  questions: [],
  ...over,
});
