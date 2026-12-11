/** Pure helpers over the component-browser tree. */
export interface TreeNode {
  id: string;
  name: string;
  children: TreeNode[];
  /** Hex colour swatch for the browser. */
  color?: string;
  hotspot?: boolean;
}

/** Map of child id → parent id. */
export function parentIndex(roots: TreeNode[]): Map<string, string | null> {
  const out = new Map<string, string | null>();
  const visit = (n: TreeNode, parent: string | null) => {
    out.set(n.id, parent);
    n.children.forEach((c) => visit(c, n.id));
  };
  roots.forEach((r) => visit(r, null));
  return out;
}

export function ancestors(parents: Map<string, string | null>, id: string): string[] {
  const out: string[] = [];
  for (let cur = parents.get(id) ?? null; cur; cur = parents.get(cur) ?? null) out.push(cur);
  return out;
}

/** A node is visible if neither it nor any ancestor is hidden. */
export function isVisible(parents: Map<string, string | null>, hidden: Record<string, boolean>, id: string): boolean {
  if (hidden[id]) return false;
  return ancestors(parents, id).every((a) => !hidden[a]);
}

/**
 * Visibility map that shows only `id` (its whole subtree) plus the nodes in
 * `keep` (e.g. the body outline for orientation).
 */
export function isolateVisibility(roots: TreeNode[], id: string, keep: string[] = []): Record<string, boolean> {
  const parents = parentIndex(roots);
  const path = new Set([id, ...ancestors(parents, id)]);
  const hidden: Record<string, boolean> = {};
  const visit = (n: TreeNode) => {
    if (n.id === id || keep.includes(n.id)) return;
    if (path.has(n.id)) n.children.forEach(visit);
    else hidden[n.id] = true;
  };
  roots.forEach(visit);
  return hidden;
}

export function findNode(roots: TreeNode[], id: string): TreeNode | undefined {
  for (const r of roots) {
    if (r.id === id) return r;
    const f = findNode(r.children, id);
    if (f) return f;
  }
  return undefined;
}

/** Does the node or any descendant match the query? */
export function matchesQuery(n: TreeNode, q: string): boolean {
  return n.name.toLowerCase().includes(q) || n.children.some((c) => matchesQuery(c, q));
}

/** All descendant ids including the node itself. */
export function subtreeIds(n: TreeNode): string[] {
  return [n.id, ...n.children.flatMap(subtreeIds)];
}
