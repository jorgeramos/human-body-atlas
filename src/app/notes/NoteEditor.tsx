import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from 'jotai';
import { useSelector } from '@xstate/react';
import { Box, FileText, Link2, MousePointerClick, Paperclip, Plus, Save, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  attachmentKind,
  createNote,
  DEFAULT_TOPICS,
  normalizeTag,
  SOURCE_KINDS,
  updateNote,
  type Attachment,
  type Note,
  type SourceKind,
} from '@/core/model/notes';
import { selectedAtom } from '@/core/state/atoms';
import { cn } from '@/lib/utils';
import { useEngineOptional } from '../useEngine';
import { useOpenInModule } from './useOpenInModule';
import { MODULES as HUB_MODULES, resolveModuleId, SUBJECTS } from '@/hub/model/catalog';
import { DEFAULT_NOTE_CONTEXT, newId, notesRepo, useAllNotes, useFeatureName } from './useNotes';
import { AttachmentView } from './Attachments';
import { MODULES } from '@/modules/catalog';

const EXHIBIT_MEDIA = MODULES.flatMap((m) => m.media ?? []).filter((m) => m.kind === 'scene3d' && m.sceneId);

interface Draft {
  title: string;
  body: string;
  topic: string;
  /** Module id the note belongs to ('' = keep existing / default). */
  module: string;
  studiedOn: string;
  sourceKind: SourceKind | '';
  sourceTitle: string;
  sourceDetail: string;
  tags: string[];
  features: string[];
  attachments: Attachment[];
}

const emptyDraft = (features: string[], attachments: Attachment[] = []): Draft => {
  const n = createNote({ features }, new Date(), newId);
  return { title: '', body: '', topic: '', module: DEFAULT_NOTE_CONTEXT.module, studiedOn: n.studiedOn, sourceKind: '', sourceTitle: '', sourceDetail: '', tags: [], features: n.features, attachments };
};

const fromNote = (n: Note): Draft => ({
  title: n.title,
  body: n.body,
  topic: n.topic,
  module: n.context?.module ? resolveModuleId(n.context.module) : '',
  studiedOn: n.studiedOn,
  sourceKind: n.source?.kind ?? '',
  sourceTitle: n.source?.title ?? '',
  sourceDetail: n.source?.detail ?? '',
  tags: n.tags,
  features: n.features,
  attachments: n.attachments,
});

/** Personal note editor. Non-modal so structures can be linked by clicking them in 3D. */
import { useNoteEditor } from './noteEditorContext';

export function NoteEditor() {
  const engine = useEngineOptional();
  const { openFeature } = useOpenInModule();
  const store = useStore();
  const noteEditor = useNoteEditor();
  const { noteId, initialFeatures, initialAttachments, session } = useSelector(noteEditor, (s) => s.context);
  const linking = useSelector(noteEditor, (s) => s.matches({ editing: 'linking' }));
  const notes = useAllNotes();
  const existing = useMemo(() => notes?.find((n) => n.id === noteId), [notes, noteId]);
  const [draft, setDraft] = useState<Draft>(() => emptyDraft(initialFeatures, initialAttachments));
  const [tagInput, setTagInput] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [featureQuery, setFeatureQuery] = useState('');
  const pendingMedia = useRef(new Map<string, Blob>());
  const removedMedia = useRef(new Set<string>());
  const fileInput = useRef<HTMLInputElement>(null);
  const featureName = useFeatureName();
  const loadedFor = useRef<string | null>(null);

  // Reset the form whenever the editor is (re)opened.
  useEffect(() => {
    pendingMedia.current.clear();
    removedMedia.current.clear();
    loadedFor.current = null;
    setDraft(emptyDraft(initialFeatures, initialAttachments));
  }, [session, initialFeatures, initialAttachments]);
  useEffect(() => {
    if (existing && loadedFor.current !== `${session}:${existing.id}`) {
      loadedFor.current = `${session}:${existing.id}`;
      setDraft(fromNote(existing));
    }
  }, [existing, session]);

  // Link mode: every structure selected in 3D is attached to the note.
  useEffect(() => {
    if (!linking) return;
    return store.sub(selectedAtom, () => {
      const id = store.get(selectedAtom);
      if (id) setDraft((d) => (d.features.includes(id) ? d : { ...d, features: [...d.features, id] }));
    });
  }, [linking, store]);

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const topics = useMemo(() => [...new Set([...DEFAULT_TOPICS, ...(notes ?? []).map((n) => n.topic).filter(Boolean)])], [notes]);
  const allTags = useMemo(() => [...new Set((notes ?? []).flatMap((n) => n.tags))], [notes]);
  const featureMatches = useMemo(() => {
    const q = featureQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    if (!engine) return [];
    return engine
      .allNodes()
      .filter((n) => n.name.toLowerCase().includes(q) && !draft.features.includes(n.id))
      .slice(0, 8);
  }, [featureQuery, engine, draft.features]);

  const addTag = (raw: string) => {
    const t = normalizeTag(raw);
    if (t && !draft.tags.includes(t)) set('tags', [...draft.tags, t]);
    setTagInput('');
  };

  const addFiles = (files: FileList | File[]) => {
    const atts: Attachment[] = [];
    for (const f of Array.from(files)) {
      const mediaId = newId();
      pendingMedia.current.set(mediaId, f);
      atts.push({ id: newId(), kind: attachmentKind(f.type, f.name), name: f.name || 'pasted-image.png', mime: f.type, size: f.size, mediaId, createdAt: new Date().toISOString() });
    }
    set('attachments', [...draft.attachments, ...atts]);
  };

  const removeAttachment = (a: Attachment) => {
    if (a.mediaId) {
      if (pendingMedia.current.has(a.mediaId)) pendingMedia.current.delete(a.mediaId);
      else removedMedia.current.add(a.mediaId);
    }
    set('attachments', draft.attachments.filter((x) => x.id !== a.id));
  };

  const save = async () => {
    const patch: Partial<Note> = {
      title: draft.title,
      body: draft.body,
      topic: draft.topic,
      // Context = permanent module id chosen in the editor (defaults to the module being studied).
      context: draft.module ? { module: draft.module } : (existing?.context ?? DEFAULT_NOTE_CONTEXT),
      studiedOn: draft.studiedOn,
      source: draft.sourceKind || draft.sourceTitle ? { kind: draft.sourceKind || 'other', title: draft.sourceTitle, detail: draft.sourceDetail || undefined } : undefined,
      tags: tagInput ? [...draft.tags, tagInput] : draft.tags,
      features: draft.features,
      attachments: draft.attachments,
    };
    const note = existing ? updateNote(existing, patch, new Date()) : createNote(patch, new Date(), newId);
    for (const [id, blob] of pendingMedia.current) await notesRepo.putMedia(id, blob);
    for (const id of removedMedia.current) await notesRepo.removeMedia(id);
    await notesRepo.save(note);
    noteEditor.send({ type: 'SAVED', noteId: note.id });
    noteEditor.send({ type: 'CLOSE' });
  };

  const remove = async () => {
    if (existing) await notesRepo.remove(existing.id);
    noteEditor.send({ type: 'CLOSE' });
  };

  return (
    <div
      className="flex min-h-0 flex-1 flex-col"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files);
      }}
    >
      <div className="flex items-center gap-2 border-b px-3 py-2">
        <FileText className="size-4 text-muted-foreground" />
        <span className="flex-1 text-sm font-semibold">{existing ? 'Edit note' : 'New note'}</span>
        <Button size="icon" variant="ghost" className="size-7" onClick={() => noteEditor.send({ type: 'CLOSE' })} aria-label="Close editor">
          <X className="size-4" />
        </Button>
      </div>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3 text-xs">
        <Input value={draft.title} onChange={(e) => set('title', e.target.value)} placeholder="Title" className="h-8 text-sm font-medium" autoFocus />
        <Field label="Belongs to">
          <Select value={draft.module || DEFAULT_NOTE_CONTEXT.module} onValueChange={(v) => set('module', v)}>
            <SelectTrigger size="sm" className="h-8 w-full text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {HUB_MODULES.filter((m) => m.status === 'available').map((m) => (
                <SelectItem key={m.id} value={m.id} className="text-xs">
                  {SUBJECTS.find((x) => x.id === m.subject)?.name} › {m.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Studied on">
            <Input type="date" value={draft.studiedOn} onChange={(e) => set('studiedOn', e.target.value)} className="h-8 text-xs" />
          </Field>
          <Field label="Topic">
            <Input list="hb-topics" value={draft.topic} onChange={(e) => set('topic', e.target.value)} placeholder="e.g. Physiology" className="h-8 text-xs" />
            <datalist id="hb-topics">
              {topics.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </Field>
        </div>
        <Field label="Source">
          <div className="grid grid-cols-[8.5rem_1fr] gap-2">
            <Select value={draft.sourceKind} onValueChange={(v) => set('sourceKind', v as SourceKind)}>
              <SelectTrigger size="sm" className="h-8 w-full text-xs">
                <SelectValue placeholder="Type…" />
              </SelectTrigger>
              <SelectContent>
                {SOURCE_KINDS.map((k) => (
                  <SelectItem key={k.id} value={k.id} className="text-xs">
                    {k.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Input value={draft.sourceTitle} onChange={(e) => set('sourceTitle', e.target.value)} placeholder="Course, book, lecturer…" className="h-8 text-xs" />
          </div>
          <Input value={draft.sourceDetail} onChange={(e) => set('sourceDetail', e.target.value)} placeholder="Chapter, page, lecture #, timestamp…" className="mt-2 h-8 text-xs" />
        </Field>

        <Field label="Linked body features">
          <div className="flex flex-wrap gap-1">
            {draft.features.map((f) => (
              <Badge key={f} variant="secondary" className="gap-1 pr-1">
                <button onClick={() => openFeature(f, { context: draft.module ? { module: draft.module } : existing?.context, features: draft.features })} className="hover:underline" title={engine ? 'Show in 3D' : 'Open in the module and zoom to it'}>
                  {featureName(f)}
                </button>
                <button onClick={() => set('features', draft.features.filter((x) => x !== f))} aria-label="Unlink">
                  <X className="size-3" />
                </button>
              </Badge>
            ))}
            {draft.features.length === 0 && <span className="text-muted-foreground">None yet</span>}
          </div>
          {!engine && <p className="mt-2 text-[11px] text-muted-foreground">Open the module to link more structures by clicking them in 3D.</p>}
          {engine && (
          <>
          <div className="mt-2 flex gap-1.5">
            <Button
              size="sm"
              variant={linking ? 'default' : 'secondary'}
              className={cn('h-7 flex-1 text-xs', linking && 'animate-pulse')}
              onClick={() => noteEditor.send({ type: 'TOGGLE_LINK' })}
            >
              <MousePointerClick className="size-3.5" /> {linking ? 'Click structures in 3D… (done)' : 'Link by clicking in 3D'}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              className="h-7 text-xs"
              disabled={!store.get(selectedAtom)}
              onClick={() => {
                const id = store.get(selectedAtom);
                if (id && !draft.features.includes(id)) set('features', [...draft.features, id]);
              }}
            >
              <Plus className="size-3.5" /> Selected
            </Button>
          </div>
          <div className="relative mt-2">
            <Input value={featureQuery} onChange={(e) => setFeatureQuery(e.target.value)} placeholder="Search a structure to link…" className="h-8 text-xs" />
            {featureMatches.length > 0 && (
              <div className="absolute inset-x-0 top-9 z-10 rounded-md border bg-popover p-1 shadow-lg">
                {featureMatches.map((n) => (
                  <button
                    key={n.id}
                    className="block w-full truncate rounded px-2 py-1 text-left hover:bg-accent"
                    onClick={() => {
                      set('features', [...draft.features, n.id]);
                      setFeatureQuery('');
                    }}
                  >
                    {n.name}
                  </button>
                ))}
              </div>
            )}
          </div>
          </>
          )}
        </Field>

        <Field label="Labels">
          <div className="flex flex-wrap items-center gap-1 rounded-md border px-2 py-1">
            {draft.tags.map((t) => (
              <Badge key={t} variant="outline" className="gap-1 pr-1">
                #{t}
                <button onClick={() => set('tags', draft.tags.filter((x) => x !== t))} aria-label="Remove label">
                  <X className="size-3" />
                </button>
              </Badge>
            ))}
            <input
              list="hb-tags"
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ',') {
                  e.preventDefault();
                  addTag(tagInput);
                } else if (e.key === 'Backspace' && !tagInput && draft.tags.length) set('tags', draft.tags.slice(0, -1));
              }}
              onBlur={() => tagInput && addTag(tagInput)}
              placeholder={draft.tags.length ? '' : 'exam-1, high-yield… (Enter)'}
              className="min-w-24 flex-1 bg-transparent py-1 outline-none"
            />
            <datalist id="hb-tags">
              {allTags.map((t) => (
                <option key={t} value={t} />
              ))}
            </datalist>
          </div>
        </Field>

        <Field label="Notes">
          <Textarea
            value={draft.body}
            onChange={(e) => set('body', e.target.value)}
            onPaste={(e) => {
              const files = Array.from(e.clipboardData.files);
              if (files.length) {
                e.preventDefault();
                addFiles(files);
              }
            }}
            placeholder="Write your notes… (paste or drop images, PDFs, audio)"
            className="min-h-40 text-xs leading-relaxed"
          />
        </Field>

        <Field label="Media & links">
          <div className="space-y-2">
            {draft.attachments.map((a) => (
              <AttachmentView key={a.id} attachment={a} pendingBlob={a.mediaId ? pendingMedia.current.get(a.mediaId) : undefined} onRemove={() => removeAttachment(a)} />
            ))}
          </div>
          <div className="mt-2 flex gap-1.5">
            <Button size="sm" variant="secondary" className="h-7 text-xs" onClick={() => fileInput.current?.click()} title="Images, PDFs, audio, video, 3D models (.glb/.gltf)…">
              <Paperclip className="size-3.5" /> Files
            </Button>
            <Select
              value=""
              onValueChange={(sceneId) => {
                const m = EXHIBIT_MEDIA.find((x) => x.sceneId === sceneId);
                if (m) set('attachments', [...draft.attachments, { id: newId(), kind: 'scene', sceneId, name: m.title, createdAt: new Date().toISOString() }]);
              }}
            >
              <SelectTrigger size="sm" className="h-7 w-auto text-xs">
                <Box className="size-3.5" />
                <SelectValue placeholder="3D exhibit" />
              </SelectTrigger>
              <SelectContent>
                {EXHIBIT_MEDIA.map((m) => (
                  <SelectItem key={m.id} value={m.sceneId!} className="text-xs">
                    {m.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <input ref={fileInput} type="file" multiple hidden onChange={(e) => e.target.files && addFiles(e.target.files)} />
            <Input value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} placeholder="https://…" className="h-7 flex-1 text-xs" />
            <Button
              size="sm"
              variant="secondary"
              className="h-7 text-xs"
              disabled={!/^https?:\/\//.test(linkUrl)}
              onClick={() => {
                set('attachments', [...draft.attachments, { id: newId(), kind: 'link', name: linkUrl, url: linkUrl, createdAt: new Date().toISOString() }]);
                setLinkUrl('');
              }}
            >
              <Link2 className="size-3.5" /> Add
            </Button>
          </div>
        </Field>
      </div>
      <div className="flex gap-1.5 border-t p-2">
        {existing && (
          <DeleteNoteDialog title={existing.title} attachments={existing.attachments.length} onConfirm={remove} />
        )}
        <div className="flex-1" />
        <Button size="sm" variant="ghost" className="h-8 text-xs" onClick={() => noteEditor.send({ type: 'CLOSE' })}>
          Cancel
        </Button>
        <Button size="sm" className="h-8 text-xs" onClick={save}>
          <Save className="size-3.5" /> Save
        </Button>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      {children}
    </div>
  );
}

const CONFIRM_PHRASE = 'delete';

/** Permanent deletion needs the user to type a phrase — no accidental one-click deletes. */
function DeleteNoteDialog({ title, attachments, onConfirm }: { title: string; attachments: number; onConfirm: () => void }) {
  const [typed, setTyped] = useState('');
  const ok = typed.trim().toLowerCase() === CONFIRM_PHRASE;
  return (
    <AlertDialog onOpenChange={(open) => !open && setTyped('')}>
      <AlertDialogTrigger asChild>
        <Button size="sm" variant="ghost" className="h-8 text-xs text-destructive">
          <Trash2 className="size-3.5" /> Delete
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this note?</AlertDialogTitle>
          <AlertDialogDescription>
            “{title}”{attachments ? ` and its ${attachments} attachment${attachments === 1 ? '' : 's'}` : ''} will be permanently removed from this
            device. This can’t be undone — unless you restore it from a backup.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <label className="space-y-1.5 text-sm">
          <span className="text-muted-foreground">
            Type <span className="font-mono font-semibold text-foreground">{CONFIRM_PHRASE}</span> to confirm
          </span>
          <Input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={CONFIRM_PHRASE} autoComplete="off" autoFocus aria-label="Type delete to confirm" />
        </label>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep note</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm} variant="destructive" disabled={!ok}>
            Delete permanently
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
