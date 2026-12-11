import { formatLevels, isLevel, levelRange } from './levels';
import { aliasErrors, resolveAlias, type Aliases } from '../../core/model/ids';

/**
 * The learning hub catalogue: subjects → modules, each module tagged with the
 * education levels it suits. Pure data + helpers (tested).
 *
 * ID POLICY: subject and module ids are OPAQUE, MACHINE-GENERATED and PERMANENT
 * (`sub_…` / `mod_…`, see scripts/new-id.mjs). Never hand-write or edit one; refer to them
 * in code through SUBJECT_IDS / MODULE_IDS. Titles, routes and the subject a module
 * belongs to can change freely. If an id must be retired (merge/split), add `old → new`
 * to the alias tables — stored data (note context, favourites, backups) resolves through them.
 */

/** Developer-facing handles → permanent ids. The keys are code-only and may be renamed. */
export const SUBJECT_IDS = {
  medicine: 'sub_ZTBeR6QyjefgvF',
  science: 'sub_4XGZNY7WhaW2tD',
  math: 'sub_JxeCMhM1K2yTi4',
  history: 'sub_rs8Y6YMy31GqVx',
} as const;

export const MODULE_IDS = {
  cardiovascular: 'mod_W0f508ACZCh2H0',
  respiratory: 'mod_fWdTJsGRPMQDw5',
  cell: 'mod_K9ak7PmkQbQ7jB',
  algebra1: 'mod_10FTyG2yiQYyHJ',
  worldTimeline: 'mod_Zhv2ZWTPVVTvzg',
} as const;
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
  /** Hash route, e.g. "/anatomy/cardiovascular" (available modules only). Changeable — add a ROUTE_ALIASES entry. */
  route?: string;
  tags?: string[];
  /** Note feature-id prefixes owned by this module (used to infer a legacy note's module). */
  featurePrefixes?: string[];
}

export const SUBJECTS: readonly Subject[] = [
  { id: SUBJECT_IDS.medicine, name: 'Medicine & anatomy', description: 'Explore the human body in 3D — systems, structures and how they work.', color: '#d7263d', icon: 'HeartPulse' },
  { id: SUBJECT_IDS.science, name: 'Science', description: 'Biology, chemistry and physics through interactive models.', color: '#2a9d8f', icon: 'FlaskConical' },
  { id: SUBJECT_IDS.math, name: 'Math', description: 'From arithmetic to calculus, with visual intuition first.', color: '#4f6bed', icon: 'Sigma' },
  { id: SUBJECT_IDS.history, name: 'History', description: 'Timelines, maps and the stories behind them.', color: '#c9822b', icon: 'Landmark' },
];

export const MODULES: readonly LearningModule[] = [
  {
    id: MODULE_IDS.cardiovascular,
    subject: SUBJECT_IDS.medicine,
    title: 'Cardiovascular system',
    summary: 'Heart chambers, valves, coronaries and the systemic circulation in 3D — animated blood flow, the cardiac cycle (Wiggers diagram), interactive exhibits and personal study notes.',
    levels: [...levelRange('g9', 'c4'), 'med'],
    status: 'available',
    route: '/anatomy/cardiovascular',
    tags: ['3D', 'anatomy', 'physiology', 'notes'],
    featurePrefixes: ['HRA_', 'cv.'],
  },
  {
    id: MODULE_IDS.respiratory,
    subject: SUBJECT_IDS.medicine,
    title: 'Respiratory system',
    summary: 'Airways, lungs and gas exchange.',
    levels: [...levelRange('c1', 'c4'), 'med'],
    status: 'planned',
  },
  {
    id: MODULE_IDS.cell,
    subject: SUBJECT_IDS.science,
    title: 'The cell',
    summary: 'Organelles and what they do, explored in 3D.',
    levels: levelRange('g7', 'c1'),
    status: 'planned',
  },
  {
    id: MODULE_IDS.algebra1,
    subject: SUBJECT_IDS.math,
    title: 'Algebra I',
    summary: 'Variables, equations and graphs.',
    levels: levelRange('g8', 'g9'),
    status: 'planned',
  },
  {
    id: MODULE_IDS.worldTimeline,
    subject: SUBJECT_IDS.history,
    title: 'World history timeline',
    summary: 'Civilisations and turning points on one interactive timeline.',
    levels: levelRange('g6', 'g12'),
    status: 'planned',
  },
];

/** Retired subject id → current id. Never delete entries. (v0.1 used readable ids.) */
export const SUBJECT_ALIASES: Aliases = {
  medicine: SUBJECT_IDS.medicine,
  science: SUBJECT_IDS.science,
  math: SUBJECT_IDS.math,
  history: SUBJECT_IDS.history,
};
/** Retired module id → current id. Never delete entries. (v0.1 used readable ids.) */
export const MODULE_ALIASES: Aliases = {
  'anatomy.cardiovascular': MODULE_IDS.cardiovascular,
  'anatomy.respiratory': MODULE_IDS.respiratory,
  'science.cell': MODULE_IDS.cell,
  'math.algebra-1': MODULE_IDS.algebra1,
  'history.world-timeline': MODULE_IDS.worldTimeline,
};

export const resolveModuleId = (id: string) => resolveAlias(MODULE_ALIASES, id);
export const resolveSubjectId = (id: string) => resolveAlias(SUBJECT_ALIASES, id);

/** Shape of permanent ids. */
export const ID_PATTERN = { subject: /^sub_[0-9A-Za-z]{14}$/, module: /^mod_[0-9A-Za-z]{14}$/ };
/** Retired route → current route (old shared links keep working). */
export const ROUTE_ALIASES: Aliases = {};

export function findSubject(id: string, subjects: readonly Subject[] = SUBJECTS, aliases: Aliases = SUBJECT_ALIASES): Subject | undefined {
  const real = resolveAlias(aliases, id);
  return subjects.find((s) => s.id === real);
}

export function findModule(id: string, modules: readonly LearningModule[] = MODULES, aliases: Aliases = MODULE_ALIASES): LearningModule | undefined {
  const real = resolveAlias(aliases, id);
  return modules.find((m) => m.id === real);
}

export function resolveRoute(route: string, aliases: Aliases = ROUTE_ALIASES): string {
  return resolveAlias(aliases, route);
}

/** The module that owns any of these note feature ids (by prefix), if exactly determinable. */
export function moduleForFeatures(features: readonly string[], modules: readonly LearningModule[] = MODULES): LearningModule | undefined {
  for (const f of features) {
    const m = modules.find((x) => x.featurePrefixes?.some((p) => f.startsWith(p)));
    if (m) return m;
  }
  return undefined;
}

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

export function validateCatalog(
  subjects: readonly Subject[],
  modules: readonly LearningModule[],
  aliases: { subjects?: Aliases; modules?: Aliases; routes?: Aliases } = { subjects: SUBJECT_ALIASES, modules: MODULE_ALIASES, routes: ROUTE_ALIASES },
): string[] {
  const errors: string[] = [];
  const sids = new Set<string>();
  for (const s of subjects) {
    if (!ID_PATTERN.subject.test(s.id)) errors.push(`subject "${s.id}" must be a generated sub_… id`);
    if (sids.has(s.id)) errors.push(`duplicate subject "${s.id}"`);
    sids.add(s.id);
  }
  const mids = new Set<string>();
  const routes = new Set<string>();
  for (const m of modules) {
    if (!ID_PATTERN.module.test(m.id)) errors.push(`module "${m.id}" must be a generated mod_… id`);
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
  errors.push(...aliasErrors(aliases.subjects ?? {}, sids, 'subject'));
  errors.push(...aliasErrors(aliases.modules ?? {}, mids, 'module'));
  errors.push(...aliasErrors(aliases.routes ?? {}, routes, 'route'));
  return errors;
}

/**
 * Note-context normaliser for the notes model: resolves retired module/subject ids
 * through the alias tables, or infers the module from the note's linked features.
 */
export function noteContext(existing: { module?: string; subject?: string } | undefined, features: string[]): { module?: string; subject?: string } | undefined {
  if (existing?.module) return { module: resolveModuleId(existing.module) };
  if (existing?.subject) return { subject: resolveSubjectId(existing.subject) };
  const m = moduleForFeatures(features);
  return m ? { module: m.id } : undefined;
}
