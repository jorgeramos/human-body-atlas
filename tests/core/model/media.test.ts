import { describe, expect, it } from 'vitest';
import { mediaFor, MEDIA_KIND_LABEL, type MediaItem } from '../../../src/core/model/media';
import { validateContent } from '../../../src/core/model/validation';
import { moduleContent, structure } from './fixtures';

const item = (id: string, structures: string[], extra: Partial<MediaItem> = {}): MediaItem => ({
  id,
  kind: 'scene3d',
  sceneId: 's',
  title: id,
  structures,
  ...extra,
});

describe('media', () => {
  it('mediaFor matches any related structure id', () => {
    const items = [item('m.media.a', ['m.a']), item('m.media.b', ['m.b', 'm.c'])];
    expect(mediaFor(items, ['m.c']).map((m) => m.id)).toEqual(['m.media.b']);
    expect(mediaFor(items, ['m.a', 'm.b'])).toHaveLength(2);
    expect(mediaFor(items, [])).toEqual([]);
  });

  it('labels every kind', () => {
    expect(Object.keys(MEDIA_KIND_LABEL).sort()).toEqual(['audio', 'image', 'link', 'pdf', 'scene3d', 'video']);
  });

  it('validateContent checks media', () => {
    const base = moduleContent({ structures: [structure('m.a')] });
    expect(validateContent({ ...base, media: [item('m.media.ok', ['m.a']), item('m.media.url', ['m.a'], { kind: 'image', sceneId: undefined, url: 'x.png' })] })).toEqual([]);
    const errors = validateContent({
      ...base,
      media: [
        item('bad', ['m.a']),
        item('m.media.noscene', ['m.a'], { sceneId: undefined }),
        item('m.media.nourl', ['m.a'], { kind: 'video' }),
        item('m.media.ghost', ['m.ghost']),
      ],
    });
    expect(errors).toEqual([
      'media "bad" must start with "m."',
      'media "m.media.noscene" is scene3d without sceneId',
      'media "m.media.nourl" needs a url',
      'media "m.media.ghost" references unknown "m.ghost"',
    ]);
  });
});
