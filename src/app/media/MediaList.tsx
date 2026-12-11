import { useAtomValue, useSetAtom } from 'jotai';
import { Box, ChevronRight } from 'lucide-react';
import { mediaFor, MEDIA_KIND_LABEL, type MediaItem } from '@/core/model/media';
import { bodyProfileAtom, mediaViewAtom, type MediaView } from '@/core/state/atoms';
import { availableFor } from '@/core/model/profiles';
import { MODULES } from '@/modules/catalog';

const ALL_MEDIA: MediaItem[] = MODULES.flatMap((m) => m.media ?? []);

/** Reference media cards (interactive 3D exhibits, images, video…) for structures. */
export const ALL_MEDIA_ITEMS = ALL_MEDIA;

export function mediaView(m: MediaItem, prev?: MediaView): MediaView | null {
  if (m.kind === 'scene3d' && m.sceneId) return { kind: 'exhibit', exhibitId: m.sceneId, title: m.title, caption: m.caption, mediaId: m.id, prev };
  return null;
}

export function MediaList({
  structureIds = [],
  all,
  exclude,
  title,
  items: given,
  from,
}: {
  structureIds?: string[];
  all?: boolean;
  exclude?: string[];
  title?: string;
  /** Explicit items (skips structure lookup). */
  items?: MediaItem[];
  /** Open as a link from this view (enables Back). */
  from?: MediaView;
}) {
  const setView = useSetAtom(mediaViewAtom);
  const profile = useAtomValue(bodyProfileAtom);
  const pool = availableFor(ALL_MEDIA, profile);
  const items = (given ? availableFor(given, profile) : all ? pool : mediaFor(pool, structureIds)).filter((m) => !exclude?.includes(m.id));
  if (items.length === 0) return null;
  return (
    <div>
      <h3 className="mb-1 font-semibold">{title ?? (all ? 'Media library' : 'Media')}</h3>
      <div className="space-y-1.5">
        {items.map((m) => (
          <button
            key={m.id}
            onClick={() => {
              const v = mediaView(m, from);
              if (v) setView(v);
              else if (m.url) window.open(m.url, '_blank', 'noreferrer');
            }}
            className="flex w-full items-center gap-2 rounded-lg border bg-background/40 p-2 text-left transition-colors hover:bg-accent/50"
          >
            <span className="grid size-8 shrink-0 place-items-center rounded-md bg-primary/15 text-primary">
              <Box className="size-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[10px] uppercase tracking-wide text-muted-foreground">{MEDIA_KIND_LABEL[m.kind]}</span>
              <span className="block truncate font-medium">{m.title}</span>
            </span>
            <ChevronRight className="size-4 text-muted-foreground" />
          </button>
        ))}
      </div>
    </div>
  );
}
