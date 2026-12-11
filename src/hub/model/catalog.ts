import { formatLevels, isLevel, levelRange } from './levels';

/**
 * The learning hub catalogue: subjects → modules, each module tagged with the
 * education levels it suits. Pure data + helpers (tested).
 */
export interface Subject {
  id: string;
  name: string;
  description: string;
  /** Accent colour (hex). */
  color: string;
  /** lucide icon name (resolved in the UI). */
  icon: string;
}

export type ModuleStatus = 'available' | 'planned';

export interface LearningModule {
  id: string;
  subject: string;
  title: string;
  summary: string;
  levels: string[];
  status: ModuleStatus;
  /** Hash route, e.g. "/anatomy/cardiovascular" (available modules only). */
  route?: string;
  tags?: string[];
}

export const SUBJECTS: readonly Subject[] = [
  { id: 'medicine', name: 'Medicine & anatomy', description: 'Explore the human body in 3D — systems, structures and how they work.', color: '#d7263d', icon: 'HeartPulse' },
  { id: 'science', name: 'Science', description: 'Biology, chemistry and physics through interactive models.', color: '#2a9d8f', icon: 'FlaskConical' },
  { id: 'math', name: 'Math', description: 'From arithmetic to calculus, with visual intuition first.', color: '#4f6bed', icon: 'Sigma' },
  { id: 'history', name: 'History', description: 'Timelines, maps and the stories behind them.', color: '#c9822b', icon: 'Landmark' },
];

export const MODULES: readonly LearningModule[] = [
  {
    id: 'anatomy.cardiovascular',
    subject: 'medicine',
    title: 'Cardiovascular system',
    summary: 'Heart chambers, valves, coronaries and the systemic circulation in 3D — animated blood flow, the cardiac cycle (Wiggers diagram), interactive exhibits and personal study notes.',
    levels: [...levelRange('g9', 'c4'), 'med'],
    status: 'available',
    route: '/anatomy/cardiovascular',
    tags: ['3D', 'anatomy', 'physiology', 'notes'],
  },
  {
    id: 'anatomy.respiratory',
    subject: 'medicine',
    title: 'Respiratory system',
    summary: 'Airways, lungs and gas exchange.',
    levels: [...levelRange('c1', 'c4'), 'med'],
    status: 'planned',
  },
  {
    id: 'science.cell',
    subject: 'science',
    title: 'The cell',
    summary: 'Organelles and what they do, explored in 3D.',
    levels: levelRange('g7', 'c1'),
    status: 'planned',
  },
  {
    id: 'math.algebra-1',
    subject: 'math',
    title: 'Algebra I',
    summary: 'Variables, equations and graphs.',
    levels: levelRange('g8', 'g9'),
    status: 'planned',
  },
  {
    id: 'history.world-timeline',
    subject: 'history',
    title: 'World history timeline',
    summary: 'Civilisations and turning points on one interactive timeline.',
    levels: levelRange('g6', 'g12'),
    status: 'planned',
  },
];

export interface ModuleFilter {
  level?: string;
  subject?: string;
  text?: string;
  status?: ModuleStatus;
  /** Module must carry this tag. */
  tag?: string;
  /** Only modules whose id is in this set. */
  favorites?: ReadonlySet<string>;
}

export type ModuleSort = 'recommended' | 'title' | 'subject';

export function filterModules(modules: readonly LearningModule[], f: ModuleFilter): LearningModule[] {
  const q = f.text?.trim().toLowerCase();
  return modules.filter((m) => {
    if (f.level && !m.levels.includes(f.level)) return false;
    if (f.subject && m.subject !== f.subject) return false;
    if (f.status && m.status !== f.status) return false;
    if (f.tag && !(m.tags ?? []).includes(f.tag)) return false;
    if (f.favorites && !f.favorites.has(m.id)) return false;
    if (q && ![m.title, m.summary, ...(m.tags ?? [])].join(' ').toLowerCase().includes(q)) return false;
    return true;
  });
}

/**
 * recommended: favourites first, then available before planned, then title.
 * title: A→Z. subject: by subject order, then title.
 */
export function sortModules(
  modules: readonly LearningModule[],
  sort: ModuleSort = 'recommended',
  favorites: ReadonlySet<string> = new Set(),
  subjects: readonly Subject[] = SUBJECTS,
): LearningModule[] {
  const byTitle = (a: LearningModule, b: LearningModule) => a.title.localeCompare(b.title);
  const order = new Map(subjects.map((s, i) => [s.id, i]));
  return [...modules].sort((a, b) => {
    if (sort === 'title') return byTitle(a, b);
    if (sort === 'subject') return (order.get(a.subject) ?? 99) - (order.get(b.subject) ?? 99) || byTitle(a, b);
    const fav = Number(favorites.has(b.id)) - Number(favorites.has(a.id));
    if (fav) return fav;
    if (a.status !== b.status) return a.status === 'available' ? -1 : 1;
    return byTitle(a, b);
  });
}

/** All tags used by modules, most common first. */
export function allTags(modules: readonly LearningModule[]): string[] {
  const counts = new Map<string, number>();
  for (const m of modules) for (const t of m.tags ?? []) counts.set(t, (counts.get(t) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([t]) => t);
}

/** Toggle membership of an id in a favourites list (returns a new list). */
export function toggleFavorite(list: readonly string[], id: string): string[] {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}

export function moduleLevelsLabel(m: LearningModule): string {
  return formatLevels(m.levels);
}

export function validateCatalog(subjects: readonly Subject[], modules: readonly LearningModule[]): string[] {
  const errors: string[] = [];
  const sids = new Set<string>();
  for (const s of subjects) {
    if (sids.has(s.id)) errors.push(`duplicate subject "${s.id}"`);
    sids.add(s.id);
  }
  const mids = new Set<string>();
  const routes = new Set<string>();
  for (const m of modules) {
    if (mids.has(m.id)) errors.push(`duplicate module "${m.id}"`);
    mids.add(m.id);
    if (!sids.has(m.subject)) errors.push(`module "${m.id}" has unknown subject "${m.subject}"`);
    if (m.levels.length === 0) errors.push(`module "${m.id}" has no levels`);
    for (const l of m.levels) if (!isLevel(l)) errors.push(`module "${m.id}" has unknown level "${l}"`);
    if (m.status === 'available' && !m.route) errors.push(`module "${m.id}" is available but has no route`);
    if (m.route) {
      if (!m.route.startsWith('/')) errors.push(`module "${m.id}" route must start with "/"`);
      if (routes.has(m.route)) errors.push(`duplicate route "${m.route}"`);
      routes.add(m.route);
    }
  }
  return errors;
}
