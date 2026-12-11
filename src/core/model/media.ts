/**
 * Reference media attached to study content: images, video, audio, documents,
 * links and *interactive 3D exhibits*. Exhibits are self-contained 3D scenes shown
 * in the media viewer — never inside the body scene.
 */
export type MediaKind = 'scene3d' | 'image' | 'video' | 'audio' | 'pdf' | 'link';

export interface MediaItem {
  /** `<module>.media.<kebab>` */
  id: string;
  kind: MediaKind;
  title: string;
  caption?: string;
  /** Exhibit id in the scene registry (kind `scene3d`). */
  sceneId?: string;
  /** URL for file / link media. */
  url?: string;
  credit?: string;
  /** Structures this media illustrates. */
  structures: string[];
}

export const MEDIA_KIND_LABEL: Record<MediaKind, string> = {
  scene3d: 'Interactive 3D',
  image: 'Image',
  video: 'Video',
  audio: 'Audio',
  pdf: 'Document',
  link: 'Link',
};

/** Media for a structure, also matching any of the given related ids (e.g. ancestors). */
export function mediaFor(items: readonly MediaItem[], ids: readonly string[]): MediaItem[] {
  return items.filter((m) => m.structures.some((s) => ids.includes(s)));
}
