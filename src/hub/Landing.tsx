import { useMemo, useState } from 'react';
import { useAtom, useAtomValue } from 'jotai';
import { ArrowRight, FlaskConical, GraduationCap, HeartPulse, Landmark, LayoutGrid, List, Moon, Search, Sigma, Star, Sun } from 'lucide-react';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '@/components/ui/select';
import { themeAtom } from '@/core/state/atoms';
import { cn } from '@/lib/utils';
import { allTags, resolveModuleId, resolveSubjectId, filterModules, moduleLevelsLabel, MODULES, sortModules, SUBJECTS, toggleFavorite, type LearningModule } from './model/catalog';
import { BANDS, LEVELS } from './model/levels';
import { navigate } from './router';
import { BackupMenu } from '@/app/notes/BackupMenu';
import { useAllNotes } from '@/app/notes/useNotes';
import { noteModule } from '@/app/notes/useOpenInModule';
import { notesFilterAtom } from '@/core/state/atoms';
import { NotebookPen } from 'lucide-react';
import { useSetAtom } from 'jotai';
import { HUB_NAME, hubFavoritesAtom, hubFavoritesOnlyAtom, hubLevelAtom, hubSortAtom, hubStatusAtom, hubSubjectAtom, hubTagAtom, hubViewAtom } from './state';

const TAGS = allTags(MODULES);

const ICONS: Record<string, typeof Sigma> = { HeartPulse, FlaskConical, Sigma, Landmark };
const ALL = '__all__';

/** Landing page: pick your level, browse subjects and modules. */
export function Landing() {
  const [theme, setTheme] = useAtom(themeAtom);
  const [level, setLevel] = useAtom(hubLevelAtom);
  const [storedSubject, setSubject] = useAtom(hubSubjectAtom);
  // Stored ids may be retired ones (e.g. v0.1 'medicine') — always resolve through aliases.
  const subject = storedSubject ? resolveSubjectId(storedSubject) : '';
  const [text, setText] = useState('');
  const [view, setView] = useAtom(hubViewAtom);
  const [favList] = useAtom(hubFavoritesAtom);
  const [favOnly, setFavOnly] = useAtom(hubFavoritesOnlyAtom);
  const [status, setStatus] = useAtom(hubStatusAtom);
  const [tag, setTag] = useAtom(hubTagAtom);
  const [sort, setSort] = useAtom(hubSortAtom);
  const favorites = useMemo(() => new Set(favList.map(resolveModuleId)), [favList]);
  const modules = useMemo(
    () =>
      sortModules(
        filterModules(MODULES, {
          level: level || undefined,
          subject: subject || undefined,
          text,
          status: status || undefined,
          tag: tag || undefined,
          favorites: favOnly ? favorites : undefined,
        }),
        sort,
        favorites,
      ),
    [level, subject, text, status, tag, favOnly, favorites, sort],
  );
  const allNotes = useAllNotes();
  const noteCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const n of allNotes ?? []) {
      const id = noteModule(n)?.id;
      if (id) m.set(id, (m.get(id) ?? 0) + 1);
    }
    return m;
  }, [allNotes]);
  const grouped = sort === 'subject';
  const groups = grouped
    ? SUBJECTS.map((s) => ({ s, items: modules.filter((m) => m.subject === s.id) })).filter((g) => g.items.length)
    : [{ s: null, items: modules }].filter((g) => g.items.length);
  const filtersActive = !!(favOnly || status || tag || subject || level || text);

  return (
    <div className="scene-backdrop h-full overflow-y-auto">
      <header className="mx-auto flex max-w-6xl items-center gap-3 px-6 py-5">
        <GraduationCap className="size-6 text-primary" />
        <span className="text-lg font-semibold tracking-tight">{HUB_NAME}</span>
        <div className="flex-1" />
        <BackupMenu />
        <Button size="icon" variant="ghost" aria-label="Toggle theme" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
          {theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
        </Button>
      </header>

      <section className="mx-auto max-w-6xl px-6 pb-8 pt-6">
        <h1 className="max-w-3xl text-4xl font-semibold leading-tight tracking-tight md:text-5xl">Learn by exploring.</h1>
        <p className="mt-3 max-w-2xl text-base text-muted-foreground">
          Interactive 3D models, study guides and your own notes — organised by subject and by level, from grade school to medical school.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 rounded-xl border bg-card/80 p-1.5 pl-3 backdrop-blur">
            <span className="text-sm text-muted-foreground">I’m in</span>
            <Select value={level || ALL} onValueChange={(v) => setLevel(v === ALL ? '' : v)}>
              <SelectTrigger className="h-9 w-60 border-0 bg-transparent text-sm font-medium shadow-none">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Any level — show everything</SelectItem>
                {BANDS.map((b) => (
                  <SelectGroup key={b.id}>
                    <SelectLabel>{b.label}</SelectLabel>
                    {LEVELS.filter((l) => l.band === b.id).map((l) => (
                      <SelectItem key={l.id} value={l.id}>
                        {l.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="relative min-w-60 flex-1 md:max-w-sm">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Search modules…" className="h-11 rounded-xl bg-card/80 pl-9 backdrop-blur" />
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Chip active={!subject} onClick={() => setSubject('')}>
            All subjects
          </Chip>
          {SUBJECTS.map((s) => {
            const Icon = ICONS[s.icon] ?? Sigma;
            return (
              <Chip key={s.id} active={subject === s.id} onClick={() => setSubject(subject === s.id ? '' : s.id)} color={s.color}>
                <Icon className="size-3.5" /> {s.name}
              </Chip>
            );
          })}
        </div>
      </section>

      <div className="mx-auto mb-5 flex max-w-6xl flex-wrap items-center gap-2 px-6">
        <button
          onClick={() => setFavOnly(!favOnly)}
          aria-pressed={favOnly}
          className={cn('flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors', favOnly ? 'border-amber-400/60 bg-amber-400/15 text-amber-600 dark:text-amber-300' : 'bg-card/70 hover:bg-accent/60')}
        >
          <Star className={cn('size-3.5', favOnly && 'fill-current')} /> Favourites{favList.length ? ` (${favList.length})` : ''}
        </button>
        <ToggleGroup type="single" size="sm" value={status || 'all'} onValueChange={(v) => v && setStatus(v === 'all' ? '' : (v as 'available' | 'planned'))} className="rounded-lg border bg-card/70">
          <ToggleGroupItem value="all" className="h-8 px-3 text-xs">All</ToggleGroupItem>
          <ToggleGroupItem value="available" className="h-8 px-3 text-xs">Available</ToggleGroupItem>
          <ToggleGroupItem value="planned" className="h-8 px-3 text-xs">Planned</ToggleGroupItem>
        </ToggleGroup>
        <Select value={tag || ALL} onValueChange={(v) => setTag(v === ALL ? '' : v)}>
          <SelectTrigger size="sm" className="h-8 w-36 bg-card/70 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL} className="text-xs">Any tag</SelectItem>
            {TAGS.map((t) => (
              <SelectItem key={t} value={t} className="text-xs">#{t}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {filtersActive && (
          <button
            className="text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
            onClick={() => {
              setFavOnly(false);
              setStatus('');
              setTag('');
              setSubject('');
              setLevel('');
              setText('');
            }}
          >
            Clear filters
          </button>
        )}
        <div className="flex-1" />
        <span className="text-xs text-muted-foreground">{modules.length} module{modules.length === 1 ? '' : 's'}</span>
        <Select value={sort} onValueChange={(v) => setSort(v as typeof sort)}>
          <SelectTrigger size="sm" className="h-8 w-40 bg-card/70 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="subject" className="text-xs">Group by subject</SelectItem>
            <SelectItem value="recommended" className="text-xs">Favourites first</SelectItem>
            <SelectItem value="title" className="text-xs">A–Z</SelectItem>
          </SelectContent>
        </Select>
        <ToggleGroup type="single" size="sm" value={view} onValueChange={(v) => v && setView(v as 'grid' | 'list')} className="rounded-lg border bg-card/70" aria-label="Layout">
          <ToggleGroupItem value="grid" className="size-8" aria-label="Grid view" title="Grid view">
            <LayoutGrid className="size-4" />
          </ToggleGroupItem>
          <ToggleGroupItem value="list" className="size-8" aria-label="List view" title="List view">
            <List className="size-4" />
          </ToggleGroupItem>
        </ToggleGroup>
      </div>

      <main className="mx-auto max-w-6xl space-y-10 px-6 pb-16">
        {groups.length === 0 && (
          <div className="rounded-xl border bg-card/70 p-8 text-center text-sm text-muted-foreground">
            {favOnly && favList.length === 0
              ? 'No favourites yet — tap the ☆ on a module to add it.'
              : 'Nothing matches these filters yet. Try “Any level” or clear the filters — new subjects are on the way.'}
          </div>
        )}
        {groups.map(({ s, items }) => {
          const Icon = s ? (ICONS[s.icon] ?? Sigma) : Sigma;
          return (
            <section key={s?.id ?? 'all'}>
              {s && (
                <div className="mb-3 flex items-center gap-2">
                  <span className="grid size-8 place-items-center rounded-lg" style={{ background: `${s.color}26`, color: s.color }}>
                    <Icon className="size-4" />
                  </span>
                  <div>
                    <h2 className="text-lg font-semibold">{s.name}</h2>
                    <p className="text-xs text-muted-foreground">{s.description}</p>
                  </div>
                </div>
              )}
              <div className={view === 'grid' ? 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3' : 'flex flex-col gap-2'}>
                {items.map((m) => {
                  const subj = SUBJECTS.find((x) => x.id === m.subject)!;
                  const notes = noteCounts.get(m.id) ?? 0;
                  return view === 'grid' ? (
                    <ModuleCard key={m.id} module={m} color={subj.color} notes={notes} />
                  ) : (
                    <ModuleRow key={m.id} module={m} color={subj.color} subject={subj.name} notes={notes} />
                  );
                })}
              </div>
            </section>
          );
        })}
      </main>

      <footer className="mx-auto max-w-6xl px-6 pb-8 text-xs text-muted-foreground">
        Educational use only — not medical advice. 3D anatomy models: HuBMAP Human Reference Atlas (CC BY 4.0). Your notes stay on your device.
      </footer>
    </div>
  );
}

function ModuleCard({ module: m, color, notes }: { module: LearningModule; color: string; notes: number }) {
  const available = m.status === 'available';
  return (
    <article
      className={cn(
        'group flex flex-col rounded-2xl border bg-card/85 p-5 shadow-sm backdrop-blur transition',
        available ? 'cursor-pointer hover:-translate-y-0.5 hover:shadow-lg' : 'opacity-70',
      )}
      onClick={() => available && m.route && navigate(m.route)}
    >
      <div className="mb-3 h-1 w-10 rounded-full" style={{ background: color }} />
      <div className="flex items-start gap-2">
        <h3 className="flex-1 text-base font-semibold leading-snug">{m.title}</h3>
        {!available && <Badge variant="outline">Planned</Badge>}
        <FavoriteButton id={m.id} />
      </div>
      <p className="mt-1.5 flex-1 text-sm text-muted-foreground">{m.summary}</p>
      <div className="mt-4 flex flex-wrap items-center gap-1.5">
        <Badge variant="secondary" className="gap-1">
          <GraduationCap className="size-3" /> {moduleLevelsLabel(m)}
        </Badge>
        {m.tags?.map((t) => (
          <Badge key={t} variant="outline" className="text-[10px]">
            {t}
          </Badge>
        ))}
        <NotesCount moduleId={m.id} count={notes} />
      </div>
      {available && (
        <Button className="mt-4 w-fit" size="sm" onClick={(e) => (e.stopPropagation(), m.route && navigate(m.route))}>
          Open <ArrowRight className="size-4" />
        </Button>
      )}
    </article>
  );
}

function Chip({ active, color, children, onClick }: { active: boolean; color?: string; children: React.ReactNode; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={cn('flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors', active ? 'border-transparent text-white' : 'bg-card/70 hover:bg-accent/60')}
      style={active ? { background: color ?? 'var(--primary)' } : undefined}
    >
      {children}
    </button>
  );
}

function FavoriteButton({ id }: { id: string }) {
  const [favs, setFavs] = useAtom(hubFavoritesAtom);
  const resolved = favs.map(resolveModuleId);
  const on = resolved.includes(id);
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        setFavs(toggleFavorite(resolved, id));
      }}
      aria-pressed={on}
      aria-label={on ? 'Remove from favourites' : 'Add to favourites'}
      title={on ? 'Remove from favourites' : 'Add to favourites'}
      className={cn('-mr-1 -mt-1 grid size-8 shrink-0 place-items-center rounded-md transition-colors hover:bg-accent/60', on ? 'text-amber-400' : 'text-muted-foreground')}
    >
      <Star className={cn('size-4', on && 'fill-current')} />
    </button>
  );
}

function ModuleRow({ module: m, color, subject, notes }: { module: LearningModule; color: string; subject: string; notes: number }) {
  const available = m.status === 'available';
  const favs = useAtomValue(hubFavoritesAtom);
  return (
    <article
      className={cn('flex items-center gap-3 rounded-xl border bg-card/85 px-4 py-3 backdrop-blur transition', available ? 'cursor-pointer hover:bg-accent/40' : 'opacity-70')}
      onClick={() => available && m.route && navigate(m.route)}
    >
      <span className="h-8 w-1 shrink-0 rounded-full" style={{ background: color }} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <h3 className="truncate text-sm font-semibold">{m.title}</h3>
          {!available && <Badge variant="outline" className="text-[10px]">Planned</Badge>}
          {favs.map(resolveModuleId).includes(m.id) && <span className="sr-only">Favourite</span>}
        </div>
        <p className="truncate text-xs text-muted-foreground">
          {subject} · {m.summary}
        </p>
      </div>
      <Badge variant="secondary" className="hidden shrink-0 gap-1 sm:flex">
        <GraduationCap className="size-3" /> {moduleLevelsLabel(m)}
      </Badge>
      <NotesCount moduleId={m.id} count={notes} />
      <FavoriteButton id={m.id} />
      {available && (
        <Button size="sm" variant="secondary" className="h-8" onClick={(e) => (e.stopPropagation(), m.route && navigate(m.route))}>
          Open <ArrowRight className="size-4" />
        </Button>
      )}
    </article>
  );
}

/** "3 notes" chip: opens My notes filtered to this module. Hidden when there are none. */
function NotesCount({ moduleId, count }: { moduleId: string; count: number }) {
  const setFilter = useSetAtom(notesFilterAtom);
  if (!count) return null;
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        setFilter((f) => ({ ...f, module: moduleId }));
        navigate('/notes');
      }}
      className="flex shrink-0 items-center gap-1 rounded-full border border-primary/40 bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary hover:bg-primary/20"
      title="Open my notes for this module"
    >
      <NotebookPen className="size-3" /> {count} note{count === 1 ? '' : 's'}
    </button>
  );
}
