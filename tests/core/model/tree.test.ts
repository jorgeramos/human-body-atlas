import { describe, expect, it } from 'vitest';
import {
  ancestors,
  findNode,
  isolateVisibility,
  isVisible,
  matchesQuery,
  parentIndex,
  subtreeIds,
  type TreeNode,
} from '../../../src/core/model/tree';

const n = (id: string, children: TreeNode[] = []): TreeNode => ({ id, name: id.toUpperCase(), children });

const roots: TreeNode[] = [n('body', [n('skin'), n('skeleton')]), n('cv', [n('heart', [n('la'), n('lv')]), n('vessels', [n('aorta')])])];

describe('tree', () => {
  it('parentIndex maps children to parents and roots to null', () => {
    const p = parentIndex(roots);
    expect(p.get('body')).toBeNull();
    expect(p.get('la')).toBe('heart');
    expect(p.get('heart')).toBe('cv');
    expect(p.size).toBe(9);
  });

  it('ancestors walks to the root', () => {
    const p = parentIndex(roots);
    expect(ancestors(p, 'la')).toEqual(['heart', 'cv']);
    expect(ancestors(p, 'cv')).toEqual([]);
    expect(ancestors(p, 'missing')).toEqual([]);
    // Parent chain pointing at an id not in the map stops there.
    const broken = new Map<string, string | null>([['x', 'y']]);
    expect(ancestors(broken, 'x')).toEqual(['y']);
  });

  it('isVisible considers the node and its ancestors', () => {
    const p = parentIndex(roots);
    expect(isVisible(p, {}, 'la')).toBe(true);
    expect(isVisible(p, { la: true }, 'la')).toBe(false);
    expect(isVisible(p, { cv: true }, 'la')).toBe(false);
    expect(isVisible(p, { body: true }, 'la')).toBe(true);
  });

  it('isolateVisibility hides everything off the path except keep', () => {
    expect(isolateVisibility(roots, 'heart')).toEqual({ body: true, vessels: true });
    expect(isolateVisibility(roots, 'heart', ['body'])).toEqual({ vessels: true });
    expect(isolateVisibility(roots, 'la', ['vessels'])).toEqual({ body: true, lv: true });
  });

  it('findNode finds nested nodes', () => {
    expect(findNode(roots, 'aorta')?.id).toBe('aorta');
    expect(findNode(roots, 'body')?.id).toBe('body');
    expect(findNode(roots, 'nope')).toBeUndefined();
  });

  it('matchesQuery checks self and descendants', () => {
    const cv = roots[1]!;
    expect(matchesQuery(cv, 'cv')).toBe(true);
    expect(matchesQuery(cv, 'aorta')).toBe(true);
    expect(matchesQuery(cv, 'skin')).toBe(false);
  });

  it('subtreeIds lists the node and descendants', () => {
    expect(subtreeIds(roots[1]!)).toEqual(['cv', 'heart', 'la', 'lv', 'vessels', 'aorta']);
  });
});
