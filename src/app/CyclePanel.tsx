import { useEffect, useMemo, useRef, useState } from 'react';
import { useAtom } from 'jotai';
import { useSelector } from '@xstate/react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { cycleSpeedAtom, heartRateAtom, mediaViewAtom, themeAtom } from '@/core/state/atoms';
import { useAtomValue } from 'jotai';
import { HR_MAX, HR_MIN, haemodynamics, PHASES, phaseAt, sampleSignal, timingFor, valveOpenness, type ValveId } from '@/modules/cardiovascular/logic/cycle';
import { cn } from '@/lib/utils';
import { useCardio } from './useEngine';
import { useMachines } from './machines';

const VALVES: { id: ValveId; name: string }[] = [
  { id: 'tricuspid', name: 'Tricuspid' },
  { id: 'pulmonary', name: 'Pulmonary' },
  { id: 'mitral', name: 'Mitral' },
  { id: 'aortic', name: 'Aortic' },
];

/** Cardiac-cycle monitor: Wiggers diagram, phase explainer, playback controls. */
export function CyclePanel() {
  const cardio = useCardio();
  const { playback } = useMachines();
  const playing = useSelector(playback, (s) => s.matches('playing'));
  const [hr, setHr] = useAtom(heartRateAtom);
  const [speed, setSpeed] = useAtom(cycleSpeedAtom);
  const [theme] = useAtom(themeAtom);
  const mediaOpen = !!useAtomValue(mediaViewAtom);
  const [phaseIndex, setPhaseIndex] = useState(0);
  const [valves, setValves] = useState<Record<ValveId, boolean>>({ tricuspid: true, mitral: true, pulmonary: false, aortic: false });
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const timing = useMemo(() => timingFor(hr), [hr]);
  const hd = haemodynamics(hr);

  useEffect(() => {
    if (mediaOpen) return; // body suspended while media is open — no need to redraw
    let raf = 0;
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const at = cardio.phase();
      setPhaseIndex((p) => (p === at.index ? p : at.index));
      setValves((prev) => {
        const next = Object.fromEntries(VALVES.map((v) => [v.id, valveOpenness(cardio.timing, v.id, cardio.time) > 0.5])) as Record<ValveId, boolean>;
        return VALVES.every((v) => prev[v.id] === next[v.id]) ? prev : next;
      });
      const canvas = canvasRef.current;
      if (canvas) drawWiggers(canvas, cardio.timing, at.cycleTime, theme === 'dark');
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [cardio, theme, mediaOpen]);

  const phase = PHASES[phaseIndex]!;
  return (
    <div className="absolute bottom-3 left-[var(--left-inset)] right-[var(--right-inset)] flex h-[232px] min-w-[520px] flex-col gap-2 overflow-hidden rounded-xl border bg-card/85 p-3 shadow-xl backdrop-blur-md">
      <div className="flex h-9 shrink-0 items-center gap-2">
        <Button size="icon" variant="ghost" className="size-7" onClick={() => playback.send({ type: 'STEP', direction: -1 })} aria-label="Previous phase">
          <ChevronLeft className="size-4" />
        </Button>
        <Button size="icon" variant="secondary" className="size-8" onClick={() => playback.send({ type: 'TOGGLE' })} aria-label={playing ? 'Pause' : 'Play'}>
          {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
        </Button>
        <Button size="icon" variant="ghost" className="size-7" onClick={() => playback.send({ type: 'STEP', direction: 1 })} aria-label="Next phase">
          <ChevronRight className="size-4" />
        </Button>
        <div className="ml-1 min-w-0 flex-1">
          <p className="text-[11px] text-muted-foreground">
            Phase {phaseIndex + 1}/7 · ventricular {phase.ventricle}
          </p>
          <p className="truncate text-sm font-semibold">{phase.name}</p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="w-16 text-right tabular-nums">{hr} bpm</span>
          <Slider className="w-28" min={HR_MIN} max={HR_MAX} step={1} value={[hr]} onValueChange={([v]) => setHr(v!)} />
        </div>
        <ToggleGroup type="single" size="sm" value={String(speed)} onValueChange={(v) => v && setSpeed(Number(v))} className="text-xs">
          {[0.1, 0.25, 0.5, 1].map((s) => (
            <ToggleGroupItem key={s} value={String(s)} className="h-7 px-2 text-xs">
              {s}×
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
      <div className="flex min-h-0 flex-1 gap-3">
        <canvas ref={canvasRef} className="h-full min-w-0 flex-1 rounded-md bg-background/40" />
        <div className="flex w-72 shrink-0 flex-col gap-2 text-xs">
          <div className="grid shrink-0 grid-cols-2 gap-1">
            {VALVES.map((v) => (
              <div
                key={v.id}
                className={cn(
                  'flex items-center justify-between rounded-md border px-2 py-1',
                  valves[v.id] ? 'border-emerald-500/50 bg-emerald-500/15' : 'opacity-70',
                )}
              >
                <span>{v.name}</span>
                <span className={cn('font-medium', valves[v.id] ? 'text-emerald-600 dark:text-emerald-300' : 'text-muted-foreground')}>
                  {valves[v.id] ? 'open' : 'closed'}
                </span>
              </div>
            ))}
          </div>
          <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-1">
          <p className="leading-snug">{phase.summary}</p>
          <p className="text-muted-foreground">
            <span className="font-medium text-foreground">ECG:</span> {phase.ecg}
          </p>
          {phase.sound && (
            <p className="text-muted-foreground">
              <span className="font-medium text-foreground">Sound:</span> {phase.sound}
            </p>
          )}
          </div>
          <p className="shrink-0 truncate text-[11px] text-muted-foreground">
            SV {hd.sv} mL · EF {Math.round(hd.ef * 100)}% · CO {hd.cardiacOutput.toFixed(1)} L/min · cycle {timing.period.toFixed(2)} s
          </p>
        </div>
      </div>
    </div>
  );
}

const SERIES = [
  { id: 'aorticPressure', label: 'Aortic P', color: '#ff5a5f', row: 0, min: 0, max: 130 },
  { id: 'lvPressure', label: 'LV P', color: '#ffd166', row: 0, min: 0, max: 130 },
  { id: 'laPressure', label: 'LA P', color: '#5aa9ff', row: 0, min: 0, max: 130 },
  { id: 'lvVolume', label: 'LV volume', color: '#7bdc93', row: 1, min: 40, max: 130 },
  { id: 'ecg', label: 'ECG', color: '#c9a7ff', row: 2, min: -0.4, max: 1.1 },
] as const;

function drawWiggers(canvas: HTMLCanvasElement, timing: ReturnType<typeof timingFor>, cursor: number, dark: boolean) {
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
    canvas.width = w * dpr;
    canvas.height = h * dpr;
  }
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const pad = { l: 58, r: 6, t: 14, b: 4 };
  const rows = [0.55, 0.25, 0.2];
  const plotW = w - pad.l - pad.r;
  const plotH = h - pad.t - pad.b;
  const x = (t: number) => pad.l + (t / timing.period) * plotW;
  const rowTop = (r: number) => pad.t + rows.slice(0, r).reduce((a, b) => a + b, 0) * plotH;
  const fg = dark ? 'rgba(220,230,255,' : 'rgba(30,40,70,';

  // Phase bands + labels
  PHASES.forEach((p, i) => {
    const x0 = x(timing.starts[i]!);
    const x1 = x(timing.starts[i]! + timing.durations[i]!);
    if (p.ventricle === 'systole') {
      ctx.fillStyle = fg + '0.07)';
      ctx.fillRect(x0, pad.t, x1 - x0, plotH);
    }
    ctx.strokeStyle = fg + '0.15)';
    ctx.beginPath();
    ctx.moveTo(x0, pad.t);
    ctx.lineTo(x0, h - pad.b);
    ctx.stroke();
    ctx.fillStyle = fg + '0.6)';
    ctx.font = '9px system-ui';
    const short = ['AS', 'IVC', 'RE', 'rE', 'IVR', 'RF', 'Dia'][i]!;
    ctx.fillText(short, x0 + 2, pad.t - 4);
  });
  // S1 / S2 markers
  ctx.fillStyle = fg + '0.9)';
  ctx.font = 'bold 9px system-ui';
  ctx.fillText('S1', x(timing.starts[1]!) - 6, pad.t + 9);
  ctx.fillText('S2', x(timing.starts[4]!) - 6, pad.t + 9);

  // Series
  const N = 240;
  for (const s of SERIES) {
    const top = rowTop(s.row) + 4;
    const rh = rows[s.row]! * plotH - 8;
    ctx.strokeStyle = s.color;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i <= N; i++) {
      const t = (i / N) * timing.period * 0.9999;
      const v = sampleSignal(s.id, phaseAt(timing, t));
      const y = top + rh - ((v - s.min) / (s.max - s.min)) * rh;
      if (i === 0) ctx.moveTo(x(t), y);
      else ctx.lineTo(x(t), y);
    }
    ctx.stroke();
  }
  // Legend
  ctx.font = '9px system-ui';
  let ly = pad.t + 10;
  for (const s of SERIES) {
    if (s.row !== 0) continue;
    ctx.fillStyle = s.color;
    ctx.fillText(s.label, 4, ly);
    ly += 11;
  }
  ctx.fillStyle = SERIES[3].color;
  ctx.fillText('LV vol', 4, rowTop(1) + 14);
  ctx.fillStyle = SERIES[4].color;
  ctx.fillText('ECG', 4, rowTop(2) + 14);

  // Cursor
  ctx.strokeStyle = dark ? '#ffffff' : '#111827';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x(cursor), pad.t);
  ctx.lineTo(x(cursor), h - pad.b);
  ctx.stroke();
}
