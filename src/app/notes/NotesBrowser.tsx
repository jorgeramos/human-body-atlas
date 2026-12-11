import { useEffect, useMemo, useRef, useState } from 'react';
import { useAtom, useAtomValue } from 'jotai';
import { ArrowUpRight, Download, Image, ListChecks, NotebookPen, Paperclip, Plus, RotateCcw, Search, Trash2, Upload, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { dateRange, facets, filterNotes, groupByDay, selectAllState, SOURCE_KINDS, toggleAllVisible, TRASH_DAYS, trashDaysLeft, type DatePreset, type Note, type SourceKind } from '@/core/model/notes';
import { notesFilterAtom, notesUndoAtom, notesViewAtom, selectedAtom } from '@/core/state/atoms';
import { MODULES as HUB_MODULES, resolveModuleId, SUBJECTS } from '@/hub/model/catalog';
import type { backupStatus } from '@/core/model/notes';
import { useBackup } from './useBackup';
import { cn } from '@/lib/utils';
import { notesRepo, useAllNotes, useFeatureExpander, useFeatureName, useTrash } from './useNotes';
import { ConfirmDeleteDialog } from './ConfirmDeleteDialog';

const DATES: { id: DatePreset; label: string }[] = [
  { id: 'all', label: 'Any time' },
  { id: 'today', label: 'Today' },
  { id: 'week', label: 'Last 7 days' },
  { id: 'month', label: 'Last 30 days' },
  { id: 'year', label: 'Last year' },
];
const ANY = '__any__';

const dayLabel = (day: string) =>
  new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' });

/** Personal notes: search and filter by text, date, topic, module, label, source, linked feature. */
import { useNoteEditor } from './noteEditorContext';
import { noteModule, useOpenInModule } from './useOpenInModule';
import { navigate } from '@/hub/router';

export function NotesBrowser() {
  const noteEditor = useNoteEditor();
  const { inModule } = useOpenInModule();
  const notes = useAllNotes();
  const [f, setF] = useAtom(notesFilterAtom);
  const selected = useAtomValue(selectedAtom);
  const expand = useFeatureExpander();
  const featureName = useFeatureName();
  const importRef = useRef<HTMLInputElement>(null);
  const { lastExport, persisted, status, exportNow: download, importFile } = useBackup();

  const all = notes ?? [];
  const fac = useMemo(() => facets(all), [all]);
  const filtered = useMemo(
    () =>
      filterNotes(
        all,
        {
          text: f.text,
          topic: f.topic || undefined,
          module: f.module || undefined,
          tags: f.tags,
          feature: f.feature || undefined,
          sourceKind: f.sourceKind || undefined,
          hasMedia: f.hasMedia,
          ...dateRange(f.date, new Date()),
        },
        expand,
        resolveModuleId,
      ),
    [all, f, expand],
  );
  const [view, setView] = useAtom(notesViewAtom);
  const [undo, setUndo] = useAtom(notesUndoAtom);
  const trashAll = useTrash() ?? [];
  const trash = useMemo(() => filterNotes(trashAll, { text: f.text, module: f.module || undefined }, undefined, resolveModuleId), [trashAll, f.text, f.module]);
  const inTrash = view === 'trash';
  useEffect(() => {
    if (!undo) return;
    const t = setTimeout(() => setUndo(null), 10_000);
    return () => clearTimeout(t);
  }, [undo, setUndo]);
  const groups = groupByDay(filtered);
  // Bulk selection: "all shown" follows the current filters (a module, or everything).
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const visibleIds = (inTrash ? trash : filtered).map((n) => n.id);
  const pickedNotes = (inTrash ? trashAll : all).filter((n) => picked.has(n.id));
  const pickedMedia = pickedNotes.reduce((a, n) => a + n.attachments.length, 0);
  const allState = selectAllState(visibleIds, picked);
  const scopeLabel = f.module ? (HUB_MODULES.find((m) => m.id === f.module)?.title ?? 'this module') : 'all subjects & modules';
  const toggle = (id: string) =>
    setPicked((p) => {
      const next = new Set(p);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const endSelection = () => {
    setPicked(new Set());
    setSelecting(false);
  };
  const trashPicked = async () => {
    const ids = pickedNotes.map((n) => n.id);
    for (const id of ids) await notesRepo.trash(id);
    setUndo({ ids, at: Date.now() });
    endSelection();
  };
  const restorePicked = async () => {
    for (const n of pickedNotes) await notesRepo.restore(n.id);
    endSelection();
  };
  const purgePicked = async () => {
    for (const n of pickedNotes) await notesRepo.remove(n.id);
    endSelection();
  };
  const emptyTrash = async () => {
    for (const n of trashAll) await notesRepo.remove(n.id);
  };
  const trashMedia = trashAll.reduce((a, n) => a + n.attachments.length, 0);
  const active = !!(f.text || f.topic || f.module || f.tags.length || f.feature || f.sourceKind || f.date !== 'all' || f.hasMedia);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="space-y-2 border-b p-2">
        <div className="flex gap-1.5">
          <div className="relative flex-1">
            <Search className="absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} placeholder="Search my notes…" className="h-8 pl-7 text-xs" />
          </div>
          <Button size="sm" className="h-8 text-xs" onClick={() => noteEditor.send({ type: 'OPEN', noteId: null, features: selected ? [selected] : [] })}>
            <Plus className="size-3.5" /> New
          </Button>
        </div>
        {inModule && (
          <button
            onClick={() => navigate('/notes')}
            className="flex w-full items-center justify-between rounded-md border border-dashed px-2 py-1 text-[11px] text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground"
            title="Open the global My notes page (all subjects & modules)"
          >
            <span>Browse all my notes across subjects & modules</span>
            <span className="flex items-center gap-0.5 font-medium text-primary">
              All notes <ArrowUpRight className="size-3" />
            </span>
          </button>
        )}
        <Select value={f.module || ANY} onValueChange={(v) => setF({ ...f, module: v === ANY ? '' : v })}>
          <SelectTrigger size="sm" className="h-7 w-full text-xs">
            <SelectValue placeholder="Module" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ANY} className="text-xs">
              All subjects & modules
            </SelectItem>
            {HUB_MODULES.filter((m) => m.status === 'available').map((m) => (
              <SelectItem key={m.id} value={m.id} className="text-xs">
                {SUBJECTS.find((x) => x.id === m.subject)?.name} › {m.title}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="grid grid-cols-3 gap-1.5">
          <Select value={f.date} onValueChange={(v) => setF({ ...f, date: v as DatePreset })}>
            <SelectTrigger size="sm" className="h-7 w-full text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DATES.map((d) => (
                <SelectItem key={d.id} value={d.id} className="text-xs">
                  {d.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={f.topic || ANY} onValueChange={(v) => setF({ ...f, topic: v === ANY ? '' : v })}>
            <SelectTrigger size="sm" className="h-7 w-full text-xs">
              <SelectValue placeholder="Topic" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ANY} className="text-xs">
                Any topic
              </SelectItem>
              {fac.topics.map((s) => (
                <SelectItem key={s.value} value={s.value} className="text-xs">
                  {s.value} ({s.count})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={f.sourceKind || ANY} onValueChange={(v) => setF({ ...f, sourceKind: v === ANY ? '' : (v as SourceKind) })}>
            <SelectTrigger size="sm" className="h-7 w-full text-xs">
              <SelectValue placeholder="Source" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ANY} className="text-xs">
                Any source
              </SelectItem>
              {SOURCE_KINDS.map((k) => (
                <SelectItem key={k.id} value={k.id} className="text-xs">
                  {k.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <FilterChip
            active={!!f.feature}
            onClick={() => setF({ ...f, feature: f.feature ? '' : (selected ?? '') })}
            disabled={!f.feature && !selected}
            title="Only notes linked to the selected feature (or its parts)"
          >
            {f.feature ? `On: ${featureName(f.feature)}` : 'On selected feature'}
          </FilterChip>
          <FilterChip active={f.hasMedia} onClick={() => setF({ ...f, hasMedia: !f.hasMedia })}>
            <Image className="size-3" /> Has media
          </FilterChip>
          {fac.tags.slice(0, 12).map((t) => {
            const on = f.tags.includes(t.value);
            return (
              <FilterChip key={t.value} active={on} onClick={() => setF({ ...f, tags: on ? f.tags.filter((x) => x !== t.value) : [...f.tags, t.value] })}>
                #{t.value}
              </FilterChip>
            );
          })}
          {active && (
            <button
              className="ml-auto flex items-center gap-0.5 text-[11px] text-muted-foreground hover:text-foreground"
              onClick={() => setF({ text: '', topic: '', module: '', tags: [], feature: '', sourceKind: '', date: 'all', hasMedia: false })}
            >
              <X className="size-3" /> Clear
            </button>
          )}
        </div>
      </div>
      <div className="flex shrink-0 gap-1 border-b px-2 pt-1.5">
        {(['notes', 'trash'] as const).map((v) => (
          <button
            key={v}
            onClick={() => {
              setView(v);
              endSelection();
            }}
            className={cn(
              'flex items-center gap-1 rounded-t-md border-b-2 px-2.5 py-1 text-[11px] font-medium transition-colors',
              view === v ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            {v === 'notes' ? <NotebookPen className="size-3.5" /> : <Trash2 className="size-3.5" />}
            {v === 'notes' ? `Notes (${all.length})` : `Trash (${trashAll.length})`}
          </button>
        ))}
      </div>
      {undo && (
        <div className="mx-2 mt-2 flex items-center gap-2 rounded-md border bg-accent/40 px-2 py-1.5 text-[11px]">
          <span className="flex-1">
            Moved {undo.ids.length} note{undo.ids.length === 1 ? '' : 's'} to Trash.
          </span>
          <button
            className="font-medium text-primary hover:underline"
            onClick={async () => {
              for (const id of undo.ids) await notesRepo.restore(id);
              setUndo(null);
            }}
          >
            Undo
          </button>
          <button className="text-muted-foreground hover:text-foreground" onClick={() => setView('trash')}>
            View Trash
          </button>
        </div>
      )}
      {(inTrash ? trashAll.length > 0 : all.length > 0) && (
        <div className="flex h-9 shrink-0 items-center gap-2 border-b px-2 text-[11px]">
          {selecting ? (
            <>
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  className="size-3.5 accent-[var(--primary)]"
                  checked={allState === 'all'}
                  ref={(el) => {
                    if (el) el.indeterminate = allState === 'some';
                  }}
                  onChange={() => setPicked(toggleAllVisible(visibleIds, picked))}
                  aria-label={`Select all ${visibleIds.length} shown`}
                />
                All {visibleIds.length} shown <span className="text-muted-foreground">({scopeLabel})</span>
              </label>
              <div className="flex-1" />
              {inTrash ? (
                <>
                  <Button size="sm" variant="ghost" className="h-7 px-2 text-[11px]" disabled={pickedNotes.length === 0} onClick={restorePicked}>
                    <RotateCcw className="size-3.5" /> Restore ({pickedNotes.length})
                  </Button>
                  <ConfirmDeleteDialog
                    title={`Delete ${pickedNotes.length} note${pickedNotes.length === 1 ? '' : 's'} forever?`}
                    description={`${pickedNotes.length} note${pickedNotes.length === 1 ? '' : 's'}${pickedMedia ? ` and ${pickedMedia} attachment${pickedMedia === 1 ? '' : 's'}` : ''} will be permanently removed from this device.`}
                    onConfirm={purgePicked}
                    trigger={
                      <Button size="sm" variant="ghost" className="h-7 px-2 text-[11px] text-destructive" disabled={pickedNotes.length === 0}>
                        <Trash2 className="size-3.5" /> Delete forever ({pickedNotes.length})
                      </Button>
                    }
                  />
                </>
              ) : (
                <Button size="sm" variant="ghost" className="h-7 px-2 text-[11px] text-destructive" disabled={pickedNotes.length === 0} onClick={trashPicked}>
                  <Trash2 className="size-3.5" /> Move to Trash ({pickedNotes.length})
                </Button>
              )}
              <Button
                size="sm"
                variant="secondary"
                className="h-7 px-2 text-[11px]"
                onClick={() => {
                  setSelecting(false);
                  setPicked(new Set());
                }}
              >
                Done
              </Button>
            </>
          ) : (
            <>
              <span className="flex-1 truncate text-muted-foreground">
                {inTrash
                  ? `${trash.length} in Trash · deleted forever after ${TRASH_DAYS} days`
                  : `${filtered.length} note${filtered.length === 1 ? '' : 's'} · ${scopeLabel}`}
              </span>
              <Button size="sm" variant="ghost" className="h-7 px-2 text-[11px]" onClick={() => setSelecting(true)}>
                <ListChecks className="size-3.5" /> Select
              </Button>
              {inTrash && (
                <ConfirmDeleteDialog
                  title="Empty the Trash?"
                  description={`All ${trashAll.length} note${trashAll.length === 1 ? '' : 's'} in the Trash${trashMedia ? ` and ${trashMedia} attachment${trashMedia === 1 ? '' : 's'}` : ''} will be permanently removed from this device.`}
                  onConfirm={emptyTrash}
                  trigger={
                    <Button size="sm" variant="ghost" className="h-7 px-2 text-[11px] text-destructive">
                      Empty Trash
                    </Button>
                  }
                />
              )}
            </>
          )}
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {inTrash && trashAll.length === 0 && (
          <div className="p-4 text-center text-xs text-muted-foreground">
            <p className="font-medium text-foreground">Trash is empty</p>
            <p className="mt-1">Deleted notes stay here for {TRASH_DAYS} days so you can restore them.</p>
          </div>
        )}
        {inTrash &&
          trash.map((n) => (
            <TrashCard key={n.id} note={n} selecting={selecting} checked={picked.has(n.id)} onToggle={() => toggle(n.id)} />
          ))}
        {!inTrash && notes && all.length === 0 && (
          <div className="p-4 text-center text-xs text-muted-foreground">
            <p className="font-medium text-foreground">No personal notes yet</p>
            <p className="mt-1">Select a structure and press “New” to write a note linked to it — from class, a book, a video…</p>
          </div>
        )}
        {!inTrash && all.length > 0 && filtered.length === 0 && <p className="p-4 text-center text-xs text-muted-foreground">No notes match these filters.</p>}
        {!inTrash && groups.map((g) => (
          <div key={g.day} className="mb-3">
            <p className="sticky top-0 z-[1] mb-1 bg-card/90 px-1 py-0.5 text-[11px] font-medium text-muted-foreground backdrop-blur">{dayLabel(g.day)}</p>
            <div className="space-y-1.5">
              {g.notes.map((n) => (
                <NoteCard key={n.id} note={n} selecting={selecting} checked={picked.has(n.id)} onToggle={() => toggle(n.id)} />
              ))}
            </div>
          </div>
        ))}
      </div>
      <BackupBanner status={status} lastExport={lastExport} persisted={persisted} onExport={download} />
      <div className="flex items-center gap-1.5 border-t p-2 text-[11px] text-muted-foreground">
        <span className="flex-1">
          {filtered.length} of {all.length} notes · stored on this device{persisted ? ' (protected)' : ''}
        </span>
        <Button size="sm" variant="ghost" className="h-6 px-2 text-[11px]" onClick={download} title="Export a backup (includes media)">
          <Download className="size-3" /> Export
        </Button>
        <Button size="sm" variant="ghost" className="h-6 px-2 text-[11px]" onClick={() => importRef.current?.click()}>
          <Upload className="size-3" /> Import
        </Button>
        <input
          ref={importRef}
          type="file"
          accept="application/json"
          hidden
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (file) await importFile(file);
            e.target.value = '';
          }}
        />
      </div>
    </div>
  );
}

function FilterChip({ active, children, ...rest }: { active: boolean; children: React.ReactNode } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...rest}
      className={cn(
        'flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] transition-colors disabled:opacity-40',
        active ? 'border-primary/60 bg-primary/20 text-foreground' : 'text-muted-foreground hover:bg-accent/60',
      )}
    >
      {children}
    </button>
  );
}

export function NoteCard({
  note: n,
  compact,
  selecting,
  checked,
  onToggle,
}: {
  note: Note;
  compact?: boolean;
  selecting?: boolean;
  checked?: boolean;
  onToggle?: () => void;
}) {
  const noteEditor = useNoteEditor();
  const { inModule, openFeature, openModule } = useOpenInModule();
  const mod = noteModule(n);
  const featureName = useFeatureName();
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => (selecting ? onToggle?.() : noteEditor.send({ type: 'OPEN', noteId: n.id }))}
      onKeyDown={(e) => e.key === 'Enter' && (selecting ? onToggle?.() : noteEditor.send({ type: 'OPEN', noteId: n.id }))}
      aria-pressed={selecting ? checked : undefined}
      className={cn(
        'cursor-pointer rounded-lg border bg-background/40 p-2 text-xs transition-colors hover:bg-accent/40',
        selecting && checked && 'border-destructive/60 bg-destructive/10',
      )}
    >
      <div className="flex items-start gap-2">
        {selecting && <input type="checkbox" readOnly checked={!!checked} className="mt-0.5 size-3.5 shrink-0 accent-[var(--destructive)]" aria-label={`Select ${n.title}`} tabIndex={-1} />}
        <p className="min-w-0 flex-1 font-medium leading-snug">{n.title}</p>
        {n.attachments.length > 0 && (
          <span className="flex items-center gap-0.5 text-muted-foreground">
            <Paperclip className="size-3" />
            {n.attachments.length}
          </span>
        )}
        {!inModule && !selecting && mod?.route && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              openModule(n);
            }}
            className="-my-0.5 flex shrink-0 items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] text-primary hover:bg-primary/10"
            title={`Open ${mod.title}`}
          >
            Open module <ArrowUpRight className="size-3" />
          </button>
        )}
      </div>
      <p className="mt-0.5 text-[11px] text-muted-foreground">
        {[mod?.title, n.topic, n.source && [n.source.title, n.source.detail].filter(Boolean).join(' · ')].filter(Boolean).join(' — ')}
      </p>
      {!compact && n.body && <p className="mt-1 line-clamp-2 text-muted-foreground">{n.body}</p>}
      {(n.features.length > 0 || n.tags.length > 0) && (
        <div className="mt-1.5 flex flex-wrap gap-1">
          {n.features.map((id) => (
            <Badge
              key={id}
              variant="secondary"
              className="cursor-pointer text-[10px]"
              onClick={(e) => {
                e.stopPropagation();
                openFeature(id, n);
              }}
            >
              {featureName(id)}
            </Badge>
          ))}
          {n.tags.map((t) => (
            <Badge key={t} variant="outline" className="text-[10px]">
              #{t}
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
}

function BackupBanner({ status, lastExport, persisted, onExport }: { status: ReturnType<typeof backupStatus>; lastExport: string | null; persisted: boolean; onExport: () => void }) {
  if (status === 'none-needed' || status === 'ok') return null;
  return (
    <div className="mx-2 mb-2 flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-2 text-[11px]">
      <Download className="mt-0.5 size-3.5 shrink-0 text-amber-600 dark:text-amber-300" />
      <div className="flex-1">
        <p className="font-medium text-foreground">{status === 'never' ? 'Back up your notes' : 'New notes since your last backup'}</p>
        <p className="text-muted-foreground">
          Notes live only in this browser{persisted ? '' : ' and may be cleared by the browser'}. Export a backup file
          {lastExport ? ` (last: ${new Date(lastExport).toLocaleDateString()})` : ''} — it can be imported later into your account.
        </p>
      </div>
      <Button size="sm" variant="secondary" className="h-6 px-2 text-[11px]" onClick={onExport}>
        Export
      </Button>
    </div>
  );
}

/** A note in the Trash: deleted date, days left, Restore / Delete forever. */
function TrashCard({ note: n, selecting, checked, onToggle }: { note: Note; selecting: boolean; checked: boolean; onToggle: () => void }) {
  const left = trashDaysLeft(n, new Date());
  const mod = noteModule(n);
  return (
    <div
      role={selecting ? 'button' : undefined}
      onClick={selecting ? onToggle : undefined}
      className={cn('mb-1.5 rounded-lg border border-dashed bg-background/30 p-2 text-xs', selecting && 'cursor-pointer', selecting && checked && 'border-destructive/60 bg-destructive/10')}
    >
      <div className="flex items-start gap-2">
        {selecting && <input type="checkbox" readOnly checked={checked} className="mt-0.5 size-3.5 shrink-0 accent-[var(--destructive)]" aria-label={`Select ${n.title}`} tabIndex={-1} />}
        <div className="min-w-0 flex-1">
          <p className="font-medium leading-snug text-muted-foreground line-through decoration-muted-foreground/40">{n.title}</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {[mod?.title, `Deleted ${new Date(n.trashedAt!).toLocaleDateString()}`, left === 0 ? 'deleting soon' : `${left} day${left === 1 ? '' : 's'} left`].filter(Boolean).join(' · ')}
          </p>
        </div>
        {!selecting && (
          <div className="flex shrink-0 gap-1">
            <Button size="sm" variant="secondary" className="h-6 px-2 text-[11px]" onClick={() => notesRepo.restore(n.id)}>
              <RotateCcw className="size-3" /> Restore
            </Button>
            <ConfirmDeleteDialog
              title="Delete this note forever?"
              description={`“${n.title}”${n.attachments.length ? ` and its ${n.attachments.length} attachment${n.attachments.length === 1 ? '' : 's'}` : ''} will be permanently removed from this device.`}
              onConfirm={() => notesRepo.remove(n.id)}
              trigger={
                <Button size="sm" variant="ghost" className="h-6 px-2 text-[11px] text-destructive" aria-label="Delete forever">
                  <Trash2 className="size-3" />
                </Button>
              }
            />
          </div>
        )}
      </div>
    </div>
  );
}
