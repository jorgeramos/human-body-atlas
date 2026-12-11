import { useEffect, useState } from 'react';
import { Box, ExternalLink, File, FileText, Link2, X } from 'lucide-react';
import { useSetAtom } from 'jotai';
import { mediaViewAtom } from '@/core/state/atoms';
import { MODULES } from '@/modules/catalog';
import type { Attachment } from '@/core/model/notes';
import { useMediaUrl } from './useNotes';

function usePendingUrl(blob: Blob | undefined) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!blob) return;
    const u = URL.createObjectURL(blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [blob]);
  return url;
}

const size = (n?: number) => (n == null ? '' : n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);

/** Renders one attachment: image preview, audio/video player, PDF/file/link opener. */
export function AttachmentView({ attachment: a, pendingBlob, onRemove }: { attachment: Attachment; pendingBlob?: Blob; onRemove?: () => void }) {
  const stored = useMediaUrl(pendingBlob ? undefined : a.mediaId);
  const pending = usePendingUrl(pendingBlob);
  const url = a.kind === 'link' ? a.url : (pending ?? stored);
  const setView = useSetAtom(mediaViewAtom);
  const open3d = () => {
    if (a.kind === 'scene' && a.sceneId) {
      const m = MODULES.flatMap((x) => x.media ?? []).find((x) => x.sceneId === a.sceneId);
      setView({ kind: 'exhibit', exhibitId: a.sceneId, title: a.name, caption: m?.caption, mediaId: m?.id });
    } else if (a.kind === 'model3d' && url) setView({ kind: 'model', url, title: a.name });
  };

  return (
    <div className="group relative rounded-md border bg-background/40 p-1.5">
      {onRemove && (
        <button onClick={onRemove} className="absolute right-1 top-1 z-10 rounded bg-background/80 p-0.5 opacity-0 group-hover:opacity-100" aria-label="Remove attachment">
          <X className="size-3" />
        </button>
      )}
      {a.kind === 'image' && url && (
        <a href={url} target="_blank" rel="noreferrer">
          <img src={url} alt={a.name} className="max-h-48 w-full rounded object-contain" />
        </a>
      )}
      {(a.kind === 'scene' || a.kind === 'model3d') && (
        <button onClick={open3d} className="flex w-full items-center gap-2 rounded bg-primary/10 p-2 text-left text-xs hover:bg-primary/20">
          <Box className="size-4 text-primary" />
          <span className="flex-1">{a.kind === 'scene' ? 'Open interactive 3D exhibit' : 'Open 3D model'}</span>
        </button>
      )}
      {a.kind === 'audio' && url && <audio controls src={url} className="h-8 w-full" />}
      {a.kind === 'video' && url && <video controls src={url} className="max-h-48 w-full rounded" />}
      <div className="mt-1 flex items-center gap-1.5 text-[11px] text-muted-foreground">
        {a.kind === 'link' ? <Link2 className="size-3.5" /> : a.kind === 'pdf' ? <FileText className="size-3.5" /> : <File className="size-3.5" />}
        <span className="min-w-0 flex-1 truncate">{a.name}</span>
        <span>{size(a.size)}</span>
        {url && a.kind !== 'model3d' && (
          <a href={url} target="_blank" rel="noreferrer" download={a.kind === 'file' ? a.name : undefined} className="hover:text-foreground" aria-label="Open">
            <ExternalLink className="size-3.5" />
          </a>
        )}
      </div>
    </div>
  );
}
