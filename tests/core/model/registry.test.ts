import { describe, expect, it } from 'vitest';
import { ContentRegistry } from '../../../src/core/model/registry';
import { moduleContent, structure } from './fixtures';

describe('ContentRegistry', () => {
  const make = () => {
    const r = new ContentRegistry();
    r.add(moduleContent());
    r.add(
      moduleContent({
        id: 'n',
        layers: [{ id: 'n.layer', name: 'N', defaultVisible: false }],
        structures: [structure('n.c', { layer: 'n.layer', flowsTo: ['m.b'] })],
      }),
    );
    return r;
  };

  it('indexes modules, layers and structures', () => {
    const r = make();
    expect(r.module('m')?.name).toBe('Module');
    expect(r.module('zz')).toBeUndefined();
    expect(r.allModules().map((m) => m.id)).toEqual(['m', 'n']);
    expect(r.structure('m.a')?.id).toBe('m.a');
    expect(r.structure('zz')).toBeUndefined();
    expect(r.allStructures().map((s) => s.id)).toEqual(['m.a', 'm.b', 'n.c']);
    expect(r.layer('n.layer')?.name).toBe('N');
    expect(r.layer('zz')).toBeUndefined();
    expect(r.moduleOfLayer('n.layer')).toBe('n');
    expect(r.moduleOfLayer('zz')).toBeUndefined();
  });

  it('upstreamOf reverses flowsTo', () => {
    const r = make();
    expect(r.upstreamOf('m.b').map((s) => s.id)).toEqual(['m.a', 'n.c']);
    expect(r.upstreamOf('m.a')).toEqual([]);
  });

  it('defaultLayerVisibility', () => {
    expect(make().defaultLayerVisibility()).toEqual({ 'm.layer': true, 'n.layer': false });
  });

  it('rejects duplicates', () => {
    const r = make();
    expect(() => r.add(moduleContent())).toThrow('Module "m" already registered');
    expect(() => r.add(moduleContent({ id: 'o' }))).toThrow('Duplicate layer id "m.layer"');
    expect(() =>
      r.add(moduleContent({ id: 'o', layers: [{ id: 'o.layer', name: 'O', defaultVisible: true }] })),
    ).toThrow('Duplicate structure id "m.a"');
    // Failed adds leave the registry untouched.
    expect(r.allModules()).toHaveLength(2);
  });
});
