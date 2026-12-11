import { describe, expect, it } from 'vitest';
import {
  conduction,
  flowLevels,
  haemodynamics,
  HR_MAX,
  HR_MIN,
  lvVolumeRate,
  PHASES,
  phaseAt,
  REF_HR,
  sampleKeys,
  sampleSignal,
  SIGNALS,
  timingFor,
  valveOpenness,
  windowLevel,
  type PhaseId,
  type SignalId,
  type Timing,
  type ValveId,
} from '../../../../src/modules/cardiovascular/logic/cycle';

const HRS = [30, 40, 60, 75, 100, 140, 180, 200];
const idx = (id: PhaseId) => PHASES.findIndex((p) => p.id === id);
const mid = (t: Timing, id: PhaseId) => t.starts[idx(id)]! + t.durations[idx(id)]! / 2;
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

describe('PHASES', () => {
  it('lists seven phases in cycle order with consistent valve states', () => {
    expect(PHASES.map((p) => p.id)).toEqual([
      'atrial-systole',
      'isovolumetric-contraction',
      'rapid-ejection',
      'reduced-ejection',
      'isovolumetric-relaxation',
      'rapid-filling',
      'diastasis',
    ]);
    for (const p of PHASES) expect(p.avOpen && p.semilunarOpen).toBe(false);
    expect(sum(PHASES.map((p) => p.refDuration))).toBeCloseTo(60 / REF_HR, 12);
  });
});

describe('timingFor', () => {
  it.each(HRS)('durations sum to the period and starts are cumulative at %i bpm', (hr) => {
    const t = timingFor(hr);
    const clamped = Math.min(HR_MAX, Math.max(HR_MIN, hr));
    expect(t.heartRate).toBe(clamped);
    expect(t.period).toBeCloseTo(60 / clamped, 12);
    expect(sum(t.durations)).toBeCloseTo(t.period, 12);
    expect(t.starts[0]).toBe(0);
    for (let i = 1; i < PHASES.length; i++) expect(t.starts[i]).toBeCloseTo(t.starts[i - 1]! + t.durations[i - 1]!, 12);
    for (const d of t.durations) expect(d).toBeGreaterThan(0);
  });

  it('clamps to 40..180 bpm', () => {
    expect(timingFor(30)).toEqual(timingFor(40));
    expect(timingFor(200)).toEqual(timingFor(180));
  });

  it('matches reference durations at 75 bpm', () => {
    const t = timingFor(REF_HR);
    t.durations.forEach((d, i) => expect(d).toBeCloseTo(PHASES[i]!.refDuration, 12));
  });

  it('diastasis absorbs most of the shortening as HR rises', () => {
    const slow = timingFor(60);
    const fast = timingFor(150);
    const ds = idx('diastasis');
    const re = idx('rapid-ejection');
    expect(slow.durations[ds]! - fast.durations[ds]!).toBeGreaterThan(slow.durations[re]! - fast.durations[re]!);
    // At max HR rapid filling is limited to 70% of what's left.
    const max = timingFor(HR_MAX);
    const rf = idx('rapid-filling');
    expect(max.durations[rf]! / (max.durations[rf]! + max.durations[ds]!)).toBeCloseTo(0.7, 12);
  });
});

describe('phaseAt', () => {
  const t = timingFor(75);

  it('finds the phase and progress, wrapping time', () => {
    const a = phaseAt(t, mid(t, 'rapid-ejection'));
    expect(a.phase.id).toBe('rapid-ejection');
    expect(a.index).toBe(idx('rapid-ejection'));
    expect(a.progress).toBeCloseTo(0.5, 12);
    expect(phaseAt(t, 0).phase.id).toBe('atrial-systole');
    expect(phaseAt(t, 0).progress).toBe(0);
    expect(phaseAt(t, t.period * 3 + 0.2).cycleTime).toBeCloseTo(0.2, 9);
    const neg = phaseAt(t, -0.01);
    expect(neg.phase.id).toBe('diastasis');
    expect(neg.cycleTime).toBeCloseTo(t.period - 0.01, 12);
    expect(phaseAt(t, t.starts[2]!).phase.id).toBe('rapid-ejection');
  });

  it('falls back to the last phase when time is beyond all windows', () => {
    const short: Timing = { ...t, durations: t.durations.map(() => 0.01) };
    const at = phaseAt(short, 0.75);
    expect(at.index).toBe(PHASES.length - 1);
    expect(at.progress).toBe(1);
  });
});

describe('signals', () => {
  const ids = Object.keys(SIGNALS) as SignalId[];

  it.each(ids)('%s keyframes start at 0, end at 1 and are continuous across phases (cyclically)', (id) => {
    for (let i = 0; i < PHASES.length; i++) {
      const keys = SIGNALS[id][PHASES[i]!.id];
      const next = SIGNALS[id][PHASES[(i + 1) % PHASES.length]!.id];
      expect(keys[0]![0]).toBe(0);
      expect(keys.at(-1)![0]).toBe(1);
      for (let k = 1; k < keys.length; k++) expect(keys[k]![0]).toBeGreaterThan(keys[k - 1]![0]);
      expect(keys.at(-1)![1], `${id} ${PHASES[i]!.id}`).toBe(next[0]![1]);
    }
  });

  it.each(ids)('%s sampled signal is continuous over the cycle at several heart rates', (id) => {
    for (const hr of [50, 75, 160]) {
      const t = timingFor(hr);
      const values = Object.values(SIGNALS[id]).flat().map((k) => k[1]);
      const range = Math.max(...values) - Math.min(...values) || 1;
      let prev = sampleSignal(id, phaseAt(t, 0));
      const N = 4000;
      for (let i = 1; i <= N; i++) {
        const v = sampleSignal(id, phaseAt(t, (i / N) * t.period));
        expect(Math.abs(v - prev)).toBeLessThan(range * 0.25);
        prev = v;
      }
    }
  });

  it('sampleKeys interpolates with cosine easing and clamps progress', () => {
    const keys = [
      [0, 0],
      [0.5, 10],
      [1, 20],
    ] as const;
    expect(sampleKeys(keys, 0)).toBe(0);
    expect(sampleKeys(keys, 0.25)).toBeCloseTo(5, 12);
    expect(sampleKeys(keys, 0.5)).toBe(10);
    expect(sampleKeys(keys, 1)).toBe(20);
    expect(sampleKeys(keys, -1)).toBe(0);
    expect(sampleKeys(keys, 2)).toBe(20);
    // Keys that stop short of 1 hold the last value.
    expect(sampleKeys([[0, 1], [0.5, 2]], 0.8)).toBe(2);
  });

  it('textbook values: EDV 120, ESV 50, peak LV ~120 mmHg, aortic ~80 diastolic', () => {
    const t = timingFor(75);
    expect(sampleSignal('lvVolume', phaseAt(t, t.starts[idx('isovolumetric-contraction')]!))).toBe(120);
    expect(sampleSignal('lvVolume', phaseAt(t, mid(t, 'isovolumetric-relaxation')))).toBe(50);
    expect(sampleSignal('lvPressure', phaseAt(t, t.starts[2]! + 0.7 * t.durations[2]!))).toBeCloseTo(120, 9);
    expect(sampleSignal('aorticPressure', phaseAt(t, t.starts[1]! + t.durations[1]!))).toBeCloseTo(79.5, 9);
  });
});

describe('windowLevel', () => {
  it('ramps up, holds, ramps down and is zero outside', () => {
    expect(windowLevel(0.5, 1, 1, 10, 0.1)).toBe(0);
    expect(windowLevel(1, 1, 1, 10, 0.1)).toBe(0);
    expect(windowLevel(1.05, 1, 1, 10, 0.1)).toBeCloseTo(0.5, 12);
    expect(windowLevel(1.5, 1, 1, 10, 0.1)).toBe(1);
    expect(windowLevel(1.95, 1, 1, 10, 0.1)).toBeCloseTo(0.5, 12);
    expect(windowLevel(2, 1, 1, 10, 0.1)).toBe(0);
  });

  it('wraps across the end of the period and handles negative times', () => {
    expect(windowLevel(0.5, 9.5, 2, 10, 0.1)).toBe(1);
    expect(windowLevel(-0.2, 9.5, 2, 10, 0.1)).toBe(1);
    expect(windowLevel(2, 9.5, 2, 10, 0.1)).toBe(0);
  });
});

describe('valveOpenness', () => {
  const avOpen: PhaseId[] = ['rapid-filling', 'diastasis', 'atrial-systole'];
  const slOpen: PhaseId[] = ['rapid-ejection', 'reduced-ejection'];

  it.each([60, 75, 100])('at %i bpm, AV valves open in filling/atrial systole, semilunar in ejection', (hr) => {
    const t = timingFor(hr);
    for (const p of PHASES) {
      const time = mid(t, p.id);
      for (const v of ['tricuspid', 'mitral'] as ValveId[]) {
        expect(valveOpenness(t, v, time), `${v} ${p.id}`).toBe(avOpen.includes(p.id) ? 1 : 0);
      }
      for (const v of ['pulmonary', 'aortic'] as ValveId[]) {
        expect(valveOpenness(t, v, time), `${v} ${p.id}`).toBe(slOpen.includes(p.id) ? 1 : 0);
      }
    }
  });

  it('at max HR the open/closed pattern still holds', () => {
    const t = timingFor(HR_MAX);
    for (const p of PHASES) {
      const time = mid(t, p.id);
      const av = valveOpenness(t, 'mitral', time);
      const sl = valveOpenness(t, 'aortic', time);
      if (avOpen.includes(p.id)) expect(av).toBeGreaterThan(0);
      else expect(av).toBe(0);
      if (slOpen.includes(p.id)) expect(sl).toBeGreaterThan(0);
      else expect(sl).toBe(0);
    }
  });

  it('opens and closes smoothly (no jumps)', () => {
    const t = timingFor(75);
    let prev = valveOpenness(t, 'aortic', 0);
    for (let i = 1; i <= 2000; i++) {
      const v = valveOpenness(t, 'aortic', (i / 2000) * t.period);
      expect(Math.abs(v - prev)).toBeLessThan(0.1);
      prev = v;
    }
  });
});

describe('flow', () => {
  const t = timingFor(75);

  it('lvVolumeRate is negative in ejection, positive in filling, ~0 isovolumetric', () => {
    expect(lvVolumeRate(t, mid(t, 'rapid-ejection'))).toBeLessThan(0);
    expect(lvVolumeRate(t, mid(t, 'rapid-filling'))).toBeGreaterThan(0);
    expect(lvVolumeRate(t, mid(t, 'isovolumetric-relaxation'))).toBeCloseTo(0, 9);
    expect(lvVolumeRate(t, mid(t, 'isovolumetric-relaxation'), 0.01)).toBeCloseTo(0, 9);
  });

  it.each([60, 75, 140])('flowLevels at %i bpm are 0..1 and phase-appropriate', (hr) => {
    const tt = timingFor(hr);
    const ej = flowLevels(tt, mid(tt, 'rapid-ejection'));
    expect(ej.ejection).toBeGreaterThan(0.3);
    expect(ej.filling).toBe(0);
    const fill = flowLevels(tt, mid(tt, 'rapid-filling'));
    expect(fill.filling).toBeGreaterThan(0.3);
    expect(fill.ejection).toBe(0);
    const iso = flowLevels(tt, mid(tt, 'isovolumetric-contraction'));
    expect(iso.ejection).toBeCloseTo(0, 9);
    expect(iso.filling).toBeCloseTo(0, 9);
    for (let i = 0; i < 200; i++) {
      const f = flowLevels(tt, (i / 200) * tt.period);
      for (const v of [f.ejection, f.filling]) {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(1);
      }
    }
  });

  it('flowLevels guards a zero-length rapid-filling phase', () => {
    const zero: Timing = { ...t, durations: t.durations.map((d, i) => (i === 5 ? 0 : d)) };
    const f = flowLevels(zero, mid(t, 'rapid-ejection'));
    expect(Number.isFinite(f.ejection)).toBe(true);
    expect(Number.isFinite(f.filling)).toBe(true);
  });
});

describe('conduction', () => {
  it.each([60, 75, 120])('activates SA → atria → AV → His → bundles → Purkinje in order at %i bpm', (hr) => {
    const t = timingFor(hr);
    const as = idx('atrial-systole');
    const ds = idx('diastasis');
    const pOnset = t.starts[ds]! + 0.55 * t.durations[ds]!;
    const qOnset = t.starts[as]! + 0.55 * t.durations[as]!;
    expect(conduction(t, pOnset + 0.01).sa).toBe(1);
    expect(conduction(t, pOnset + 0.02).atria).toBe(1);
    expect(conduction(t, qOnset - 0.01).his).toBe(1);
    expect(conduction(t, qOnset + 0.015).bundles).toBe(1);
    expect(conduction(t, qOnset + 0.04).purkinje).toBe(1);
    // AV node is active between P onset and QRS (window may wrap past the cycle end).
    const pr = (((qOnset - pOnset) % t.period) + t.period) % t.period;
    expect(conduction(t, pOnset + pr * 0.7).av).toBe(1);
    // Everything quiet mid-ejection.
    const quiet = conduction(t, mid(t, 'reduced-ejection'));
    expect(Object.values(quiet).every((v) => v === 0)).toBe(true);
  });
});

describe('haemodynamics', () => {
  it('derives SV, EF, CO and MAP, clamping HR', () => {
    const h = haemodynamics(75);
    expect(h).toMatchObject({ edv: 120, esv: 50, sv: 70, systolic: 120, diastolic: 80 });
    expect(h.ef).toBeCloseTo(70 / 120, 12);
    expect(h.cardiacOutput).toBeCloseTo(5.25, 12);
    expect(h.map).toBeCloseTo(93.333, 3);
    expect(haemodynamics(30).cardiacOutput).toBeCloseTo((70 * 40) / 1000, 12);
    expect(haemodynamics(200).cardiacOutput).toBeCloseTo((70 * 180) / 1000, 12);
  });
});
