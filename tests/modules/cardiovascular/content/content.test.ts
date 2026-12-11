import { describe, expect, it } from 'vitest';
import { validateContent } from '../../../../src/core/model/validation';
import { CARDIOVASCULAR } from '../../../../src/modules/cardiovascular/content/index';
import { CV_LAYERS } from '../../../../src/modules/cardiovascular/content/layers';
import { CV_MESH_MAP, nodeToStructure } from '../../../../src/modules/cardiovascular/content/mesh-map';
import { CV_STRUCTURES } from '../../../../src/modules/cardiovascular/content/structures';

const structureIds = new Set(CV_STRUCTURES.map((s) => s.id));

describe('cardiovascular content', () => {
  it('passes validateContent with zero errors', () => {
    expect(validateContent(CARDIOVASCULAR)).toEqual([]);
  });

  it('wires layers and structures into the module', () => {
    expect(CARDIOVASCULAR.id).toBe('cv');
    expect(CARDIOVASCULAR.layers).toBe(CV_LAYERS);
    expect(CARDIOVASCULAR.structures).toBe(CV_STRUCTURES);
    expect(CARDIOVASCULAR.color).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it('layers have unique cv.-prefixed ids', () => {
    const ids = CV_LAYERS.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id.startsWith('cv.')).toBe(true);
  });

  it('structures have unique ids, names and known layers', () => {
    expect(structureIds.size).toBe(CV_STRUCTURES.length);
    const layerIds = new Set(CV_LAYERS.map((l) => l.id));
    for (const s of CV_STRUCTURES) {
      expect(layerIds.has(s.layer), s.id).toBe(true);
      expect(s.name.trim(), s.id).not.toBe('');
      expect(s.category.trim(), s.id).not.toBe('');
    }
  });

  it('every tour focus and view exists', () => {
    const viewIds = new Set(CARDIOVASCULAR.views.map((v) => v.id));
    for (const tour of CARDIOVASCULAR.tours) {
      expect(tour.steps.length).toBeGreaterThan(0);
      for (const step of tour.steps) {
        if (step.focus) expect(structureIds.has(step.focus), step.focus).toBe(true);
        if (step.view) expect(viewIds.has(step.view), step.view).toBe(true);
      }
    }
  });

  it('custom questions have in-range answers and unique choices', () => {
    for (const q of CARDIOVASCULAR.questions) {
      expect(q.choices[q.answerIndex]).toBeDefined();
      expect(new Set(q.choices).size).toBe(q.choices.length);
    }
  });
});

describe('cardiovascular mesh map', () => {
  it('every mapped structure exists', () => {
    for (const id of Object.keys(CV_MESH_MAP)) expect(structureIds.has(id), id).toBe(true);
  });

  it('every structure has at least one mesh', () => {
    const mapped = new Set(Object.keys(CV_MESH_MAP));
    const unmapped = CV_STRUCTURES.map((s) => s.id).filter((id) => !mapped.has(id));
    expect(unmapped).toEqual([]);
    for (const nodes of Object.values(CV_MESH_MAP)) expect(nodes.length).toBeGreaterThan(0);
  });

  it('nodeToStructure builds a reverse index over the default map', () => {
    const idx = nodeToStructure();
    const total = Object.values(CV_MESH_MAP).reduce((a, n) => a + n.length, 0);
    expect(idx.size).toBe(total);
    expect(idx.get('VH_M_ascending_aorta')).toBe('cv.ascending-aorta');
    expect(idx.get('cv.proc.r-subclavian')).toBe('cv.right-subclavian-artery');
  });

  it('nodeToStructure accepts a custom map and throws on duplicates', () => {
    expect([...nodeToStructure({ a: ['n1', 'n2'], b: ['n3'] })]).toEqual([
      ['n1', 'a'],
      ['n2', 'a'],
      ['n3', 'b'],
    ]);
    expect(() => nodeToStructure({ a: ['n1'], b: ['n1'] })).toThrow('Node "n1" mapped to both a and b');
  });
});
