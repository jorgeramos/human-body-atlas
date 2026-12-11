/**
 * Body profiles and content availability.
 *
 * A body profile is a body variant the atlas can display (its own 3D models and
 * measurements). Today: male and female reference bodies. The model is deliberately
 * not binary — further profiles (e.g. intersex variations, developmental stages) can be
 * added with their own anatomy without changing content that is global.
 *
 * Every content entity may declare `availability`:
 *  - global (default): available on every body profile
 *  - profiles: only on the listed profiles (must list at least one known profile)
 */
export interface BodyProfileDef {
  id: string;
  label: string;
  description: string;
}

export const BODY_PROFILES: readonly BodyProfileDef[] = [
  { id: 'male', label: 'Male', description: 'Adult male reference body (HRA VH_M).' },
  { id: 'female', label: 'Female', description: 'Adult female reference body (HRA VH_F).' },
];

export const DEFAULT_PROFILE = 'male';

export type Availability = { scope: 'global' } | { scope: 'profiles'; profiles: string[] };

export const GLOBAL: Availability = { scope: 'global' };

export const onlyFor = (...profiles: string[]): Availability => ({ scope: 'profiles', profiles });

export interface HasAvailability {
  availability?: Availability;
}

/** Is the entity available on the given body profile? Missing availability = global. */
export function isAvailable(entity: HasAvailability, profileId: string): boolean {
  const a = entity.availability;
  return !a || a.scope === 'global' || a.profiles.includes(profileId);
}

export function availableFor<T extends HasAvailability>(items: readonly T[], profileId: string): T[] {
  return items.filter((i) => isAvailable(i, profileId));
}

/** Human-readable scope, e.g. "All bodies" or "Female only". */
export function availabilityLabel(a: Availability | undefined, profiles: readonly BodyProfileDef[] = BODY_PROFILES): string {
  if (!a || a.scope === 'global') return 'All bodies';
  const names = a.profiles.map((id) => profiles.find((p) => p.id === id)?.label ?? id);
  return `${names.join(' & ')} only`;
}

/** Validation errors for an availability declaration. */
export function availabilityErrors(a: Availability | undefined, where: string, known: readonly string[] = BODY_PROFILES.map((p) => p.id)): string[] {
  if (!a || a.scope === 'global') return [];
  const errors: string[] = [];
  if (a.profiles.length === 0) errors.push(`${where}: profile-limited availability must list at least one profile`);
  for (const p of a.profiles) if (!known.includes(p)) errors.push(`${where}: unknown body profile "${p}"`);
  if (new Set(a.profiles).size !== a.profiles.length) errors.push(`${where}: duplicate profiles`);
  return errors;
}
