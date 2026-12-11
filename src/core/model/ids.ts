/**
 * Stable-id policy: ids are permanent. Display names, routes and grouping may change;
 * ids never do. When an id genuinely has to change (merge / split / move), add an
 * alias `old → new`; every lookup resolves through `resolveAlias`, so stored data
 * (notes, favourites, backups, URLs) keeps working without rewriting it.
 */
export type Aliases = Readonly<Record<string, string>>;

/** Follow alias chains (a → b → c). Throws on cycles. Unknown ids are returned unchanged. */
export function resolveAlias(aliases: Aliases, id: string): string {
  const seen = new Set<string>();
  let cur = id;
  while (Object.prototype.hasOwnProperty.call(aliases, cur)) {
    if (seen.has(cur)) throw new Error(`Alias cycle at "${cur}"`);
    seen.add(cur);
    cur = aliases[cur]!;
  }
  return cur;
}

/** Problems in an alias table: cycles, targets that don't exist, or live ids that are also aliased. */
export function aliasErrors(aliases: Aliases, liveIds: ReadonlySet<string>, kind: string): string[] {
  const errors: string[] = [];
  for (const from of Object.keys(aliases)) {
    if (liveIds.has(from)) errors.push(`${kind} alias "${from}" is still a live id`);
    try {
      const to = resolveAlias(aliases, from);
      if (!liveIds.has(to)) errors.push(`${kind} alias "${from}" resolves to unknown "${to}"`);
    } catch {
      errors.push(`${kind} alias "${from}" is part of a cycle`);
    }
  }
  return errors;
}
