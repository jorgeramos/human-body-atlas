import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';
import type { Rng } from '../../../core/model/random';

/** Coloured-pencil canvas texture helpers shared by illustrated exhibits. */

export function canvas(size = 512): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return [c, c.getContext('2d')!];
}

export function toTexture(c: HTMLCanvasElement, repeat = 1): CanvasTexture {
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 8;
  return t;
}

/** Coloured-pencil fill: base tone + many short semi-transparent strokes. */
export function pencil(ctx: CanvasRenderingContext2D, rng: Rng, base: string, strokes: string[], n = 2600, angle = -0.6, len = 18) {
  const s = ctx.canvas.width;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, s, s);
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const x = rng() * s;
    const y = rng() * s;
    const a = angle + (rng() - 0.5) * 0.5;
    const l = len * (0.5 + rng());
    ctx.strokeStyle = strokes[Math.floor(rng() * strokes.length)]!;
    ctx.lineWidth = 0.6 + rng() * 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    ctx.stroke();
  }
}

/** Recursive branching vessel drawn on a canvas. */
export function branch(ctx: CanvasRenderingContext2D, rng: Rng, x: number, y: number, ang: number, len: number, width: number, color: string, depth: number) {
  if (depth === 0 || width < 0.6) return;
  const x2 = x + Math.cos(ang) * len;
  const y2 = y + Math.sin(ang) * len;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + Math.cos(ang + 0.3) * len * 0.5, y + Math.sin(ang + 0.3) * len * 0.5, x2, y2);
  ctx.stroke();
  const kids = 1 + Math.floor(rng() * 2.2);
  for (let k = 0; k < kids; k++) {
    branch(ctx, rng, x2, y2, ang + (rng() - 0.5) * 1.4, len * (0.6 + rng() * 0.25), width * 0.68, color, depth - 1);
  }
}

