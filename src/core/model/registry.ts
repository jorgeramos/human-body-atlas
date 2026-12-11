import type { LayerDef, ModuleContent, StructureDef } from './types';

/**
 * Content registry: an index over every loaded module's layers and structures.
 * Pure data — the renderer keeps its own map from structure id → meshes.
 */
export class ContentRegistry {
  private readonly modules = new Map<string, ModuleContent>();
  private readonly structures = new Map<string, StructureDef>();
  private readonly layers = new Map<string, LayerDef>();
  private readonly layerModule = new Map<string, string>();

  add(content: ModuleContent): void {
    if (this.modules.has(content.id)) throw new Error(`Module "${content.id}" already registered`);
    for (const l of content.layers) {
      if (this.layers.has(l.id)) throw new Error(`Duplicate layer id "${l.id}"`);
    }
    for (const s of content.structures) {
      if (this.structures.has(s.id)) throw new Error(`Duplicate structure id "${s.id}"`);
    }
    this.modules.set(content.id, content);
    for (const l of content.layers) {
      this.layers.set(l.id, l);
      this.layerModule.set(l.id, content.id);
    }
    for (const s of content.structures) this.structures.set(s.id, s);
  }

  module(id: string): ModuleContent | undefined {
    return this.modules.get(id);
  }

  allModules(): ModuleContent[] {
    return [...this.modules.values()];
  }

  structure(id: string): StructureDef | undefined {
    return this.structures.get(id);
  }

  allStructures(): StructureDef[] {
    return [...this.structures.values()];
  }

  layer(id: string): LayerDef | undefined {
    return this.layers.get(id);
  }

  moduleOfLayer(layerId: string): string | undefined {
    return this.layerModule.get(layerId);
  }

  /** Structures that flow *into* the given structure (reverse of flowsTo). */
  upstreamOf(id: string): StructureDef[] {
    return this.allStructures().filter((s) => s.flowsTo?.includes(id));
  }

  /** Default visibility for every registered layer. */
  defaultLayerVisibility(): Record<string, boolean> {
    const out: Record<string, boolean> = {};
    for (const l of this.layers.values()) out[l.id] = l.defaultVisible;
    return out;
  }
}
