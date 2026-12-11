/**
 * Callout column layout (pure): place labels near their anchor's screen y, in a
 * column, without overlaps, kept inside [top, bottom]. Like an atlas plate.
 */
export interface CalloutBox {
  id: string;
  /** Desired centre y (the anchor's screen y). */
  y: number;
  /** Label height. */
  h: number;
}

export function stackCallouts(items: CalloutBox[], top: number, bottom: number, gap = 6): Record<string, number> {
  const sorted = [...items].sort((a, b) => a.y - b.y);
  const ys: number[] = [];
  // Downward pass: no overlap with the previous label.
  sorted.forEach((it, i) => {
    const prev = i > 0 ? ys[i - 1]! + sorted[i - 1]!.h / 2 + gap : top;
    ys.push(Math.max(it.y, prev + it.h / 2));
  });
  // Upward pass: pull back inside the bottom edge, keeping order.
  for (let i = sorted.length - 1; i >= 0; i--) {
    const limit = i === sorted.length - 1 ? bottom : ys[i + 1]! - sorted[i + 1]!.h / 2 - gap;
    ys[i] = Math.min(ys[i]!, limit - sorted[i]!.h / 2);
  }
  const out: Record<string, number> = {};
  sorted.forEach((it, i) => (out[it.id] = ys[i]!));
  return out;
}
