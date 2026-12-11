import type { StructureDef } from '../core/model/types';
import { CARDIOVASCULAR } from './cardiovascular/content';
import { CV_MESH_MAP, nodeToStructure } from './cardiovascular/content/mesh-map';

/** All loaded module content + node ↔ structure lookups. */
export const MODULES = [CARDIOVASCULAR];

const byId = new Map<string, StructureDef>(MODULES.flatMap((m) => m.structures.map((s) => [s.id, s] as const)));
const nodeIndex = nodeToStructure(CV_MESH_MAP);

export function structureById(id: string): StructureDef | undefined {
  return byId.get(id);
}

/** Structure for a 3D node, looking up through its ancestors (closest first). */
export function structureForNode(nodeId: string, ancestors: string[] = []): StructureDef | undefined {
  for (const id of [nodeId, ...ancestors]) {
    const s = nodeIndex.get(id);
    if (s) return byId.get(s);
  }
  return undefined;
}

/** 3D nodes that render a structure. */
export function nodesForStructure(structureId: string): string[] {
  return CV_MESH_MAP[structureId] ?? [];
}
