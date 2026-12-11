import { describe, expect, it } from 'vitest';
import { searchStructures } from '../../../src/core/model/search';
import { structure } from './fixtures';

const all = [
  structure('x.aorta', { name: 'Aorta', category: 'Artery', region: 'Thorax', summary: 'Main artery' }),
  structure('x.ao-arch', { name: 'Aortic arch', category: 'Artery', summary: 'Curve' }),
  structure('x.la', { name: 'Left atrium', aka: ['LA'], category: 'Chamber', summary: 'Receives pulmonary veins' }),
  structure('x.ra', { name: 'Right atrium', aka: ['RA'], category: 'Chamber', region: 'Heart', summary: 'Receives venae cavae' }),
  structure('x.pa', { name: 'Pulmonary trunk', aka: ['Truncus pulmonalis'], category: 'Artery', summary: 'To lungs' }),
  structure('x.sa', { name: 'Sinoatrial node', aka: ['Nódo sinusal'], category: 'Conduction', summary: 'Pacemaker' }),
];

const ids = (q: string, limit?: number) => searchStructures(all, q, limit).map((s) => s.id);

describe('searchStructures', () => {
  it('returns nothing for blank queries', () => {
    expect(ids('   ')).toEqual([]);
  });

  it('ranks exact > prefix > substring > category/region > summary', () => {
    expect(ids('aorta')[0]).toBe('x.aorta');
    expect(ids('aort')).toEqual(['x.aorta', 'x.ao-arch']);
    expect(ids('LA')[0]).toBe('x.la'); // exact aka
    expect(ids('truncus')).toEqual(['x.pa']); // aka prefix
    expect(ids('pulmonalis')).toEqual(['x.pa']); // aka substring
    expect(ids('atrium')).toEqual(['x.la', 'x.ra']); // name substring, tie sorted by name
    expect(ids('chamber')).toEqual(['x.la', 'x.ra']); // category
    expect(ids('heart')).toEqual(['x.ra']); // region
    expect(ids('pacemaker')).toEqual(['x.sa']); // summary
    expect(ids('zzz')).toEqual([]);
  });

  it('is accent-insensitive and respects limit', () => {
    expect(ids('nodo')).toEqual(['x.sa']);
    expect(ids('a', 2)).toHaveLength(2);
  });
});
