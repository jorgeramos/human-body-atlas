/**
 * Percentage shares rounded with the largest-remainder method so the displayed
 * values always sum to exactly 100 (at the given number of decimals).
 */
export function percentShares(values: readonly number[], decimals = 1): number[] {
  const total = values.reduce((a, b) => a + b, 0);
  if (values.length === 0 || total <= 0) return values.map(() => 0);
  const unit = 10 ** decimals;
  const exact = values.map((v) => (v / total) * 100 * unit);
  const floors = exact.map(Math.floor);
  let remaining = 100 * unit - floors.reduce((a, b) => a + b, 0);
  const order = exact.map((e, i) => ({ i, r: e - Math.floor(e) })).sort((a, b) => b.r - a.r || a.i - b.i);
  for (const { i } of order) {
    if (remaining <= 0) break;
    floors[i]! += 1;
    remaining -= 1;
  }
  return floors.map((f) => f / unit);
}

/** Format a length in millimetres: ≥1 mm → "10 mm", smaller → micrometres "50 µm". */
export function formatMm(mm: number): string {
  if (mm >= 1) return `${Number(mm.toFixed(1))} mm`;
  return `${Math.round(mm * 1000)} µm`;
}
