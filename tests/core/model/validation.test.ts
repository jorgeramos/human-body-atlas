import { describe, expect, it } from 'vitest';
import { validateContent } from '../../../src/core/model/validation';
import { moduleContent, structure } from './fixtures';

describe('validateContent', () => {
  it('accepts valid content', () => {
    expect(validateContent(moduleContent())).toEqual([]);
  });

  it('reports every kind of problem', () => {
    const c = moduleContent({
      layers: [
        { id: 'm.layer', name: 'L', defaultVisible: true },
        { id: 'm.layer', name: 'L', defaultVisible: true },
        { id: 'bad', name: 'B', defaultVisible: true },
      ],
      structures: [
        structure('m.a', { flowsTo: ['m.a', 'm.ghost', 'ext.ok'] }),
        structure('m.a'),
        structure('other', { layer: 'm.nolayer', summary: '  ', facts: [] }),
      ],
      views: [
        { id: 'v', name: 'V', position: [0, 0, 0], target: [0, 0, 0] },
        { id: 'v', name: 'V', position: [0, 0, 0], target: [0, 0, 0] },
      ],
      tours: [
        { id: 'empty', name: 'E', description: '', steps: [] },
        {
          id: 't',
          name: 'T',
          description: '',
          steps: [
            { title: 'ok', text: '', focus: 'm.a', view: 'v', showLayers: ['m.layer'] },
            { title: 'ext', text: '', focus: 'ext.ok' },
            { title: 'bad', text: '', focus: 'm.ghost', view: 'nov', showLayers: ['m.nol'] },
          ],
        },
      ],
      questions: [
        { prompt: 'ok', choices: ['a', 'b'], answerIndex: 1, explanation: '' },
        { prompt: 'neg', choices: ['a', 'b'], answerIndex: -1, explanation: '' },
        { prompt: 'hi', choices: ['a', 'a'], answerIndex: 2, explanation: '' },
      ],
    });
    expect(validateContent(c, new Set(['ext.ok']))).toEqual([
      'duplicate layer "m.layer"',
      'layer "bad" must start with "m."',
      'duplicate structure "m.a"',
      'structure "other" must start with "m."',
      'structure "other" references unknown layer "m.nolayer"',
      'structure "other" has empty summary',
      'structure "other" has no facts',
      'duplicate view "v"',
      'structure "m.a" flows into itself',
      'structure "m.a" flowsTo unknown "m.ghost"',
      'tour "empty" has no steps',
      'tour "t" step 2 focuses unknown "m.ghost"',
      'tour "t" step 2 uses unknown view "nov"',
      'tour "t" step 2 shows unknown layer "m.nol"',
      'question 1 answerIndex out of range',
      'question 2 answerIndex out of range',
      'question 2 has duplicate choices',
    ]);
  });

  it('without the external set, external ids are unknown', () => {
    const c = moduleContent({ structures: [structure('m.a', { flowsTo: ['ext.ok'] })] });
    expect(validateContent(c)).toEqual(['structure "m.a" flowsTo unknown "ext.ok"']);
  });
});
