import { useMemo, useState } from 'react';
import { useAtom } from 'jotai';
import { ArrowRight, FlaskConical, GraduationCap, HeartPulse, Landmark, Moon, Search, Sigma, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '@/components/ui/select';
import { themeAtom } from '@/core/state/atoms';
import { cn } from '@/lib/utils';
import { filterModules, moduleLevelsLabel, MODULES, sortModules, SUBJECTS, type LearningModule } from './model/catalog';
import { BANDS, LEVELS } from './model/levels';
import { navigate } from './router';
import { HUB_NAME, hubLevelAtom, hubSubjectAtom } from './state';

const ICONS: Record<string, typeof Sigma> = { HeartPulse, FlaskConical, Sigma, Landmark };
const ALL = '__all__';

/** Landing page: pick your level, browse subjects and modules. */
export function Landing() {
  const [theme, setTheme] = useAtom(themeAtom);
  const [level, setLevel] = useAtom(hubLevelAtom);
  const [subject, setSubject] = useAtom(hubSubjectAtom);
  const [text, setText] = useState('');
  const modules = useMemo(() => sortModules(filterModules(MODULES, { level: level || undefined, subject: subject || undefined, text })), [level, subject, text]);
  const bySubject = SUBJECTS.map((s) => ({ s, items: modules.filter((m) => m.subject === s.id) })).filter((g) => g.items.length);

  return (
    <div className="scene-backdrop h-full overflow-y-auto">
      <header className="mx-auto flex max-w-6xl items-center gap-3 px-6 py-5">
        <GraduationCap className="size-6 text-primary" />
        <span className="text-lg font-semibold tracking-tight">{HUB_NAME}</span>
        <div className="flex-1" />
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

      <main className="mx-auto max-w-6xl space-y-10 px-6 pb-16">
        {bySubject.length === 0 && (
          <div className="rounded-xl border bg-card/70 p-8 text-center text-sm text-muted-foreground">
            Nothing for this level yet. Try “Any level”, or check back — new subjects are on the way.
          </div>
        )}
        {bySubject.map(({ s, items }) => {
          const Icon = ICONS[s.icon] ?? Sigma;
          return (
            <section key={s.id}>
              <div className="mb-3 flex items-center gap-2">
                <span className="grid size-8 place-items-center rounded-lg" style={{ background: `${s.color}26`, color: s.color }}>
                  <Icon className="size-4" />
                </span>
                <div>
                  <h2 className="text-lg font-semibold">{s.name}</h2>
                  <p className="text-xs text-muted-foreground">{s.description}</p>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((m) => (
                  <ModuleCard key={m.id} module={m} color={s.color} />
                ))}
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

function ModuleCard({ module: m, color }: { module: LearningModule; color: string }) {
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
