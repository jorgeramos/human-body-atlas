/**
 * Cardiac cycle model (left heart, Wiggers-diagram style).
 *
 * Curves are authored as keyframes *within each phase* (p ∈ [0,1]) so the
 * same shapes stretch correctly at any heart rate. Reference timing is a
 * resting adult at 75 bpm (cycle 0.8 s). Values are textbook-typical, not
 * patient data: EDV 120 mL, ESV 50 mL (SV 70 mL, EF ≈ 58%), BP ≈ 120/80.
 */
import { clamp, smooth } from '../../../core/model/easing';

export type PhaseId =
  | 'atrial-systole'
  | 'isovolumetric-contraction'
  | 'rapid-ejection'
  | 'reduced-ejection'
  | 'isovolumetric-relaxation'
  | 'rapid-filling'
  | 'diastasis';

export type ValveId = 'tricuspid' | 'mitral' | 'pulmonary' | 'aortic';

export interface PhaseDef {
  id: PhaseId;
  name: string;
  /** Ventricular systole or diastole. */
  ventricle: 'systole' | 'diastole';
  /** Duration at 75 bpm (s). */
  refDuration: number;
  /** Whether the duration scales like systole (true) or absorbs the rest of the cycle (false). */
  systolicTiming: boolean;
  avOpen: boolean;
  semilunarOpen: boolean;
  summary: string;
  ecg: string;
  sound?: string;
}

export const PHASES: readonly PhaseDef[] = [
  {
    id: 'atrial-systole',
    name: 'Atrial systole',
    ventricle: 'diastole',
    refDuration: 0.11,
    systolicTiming: true,
    avOpen: true,
    semilunarOpen: false,
    summary:
      'The atria contract ("atrial kick"), topping up the ventricles with the last ~15–25% of their filling volume to reach end-diastolic volume (EDV). Produces the a wave in the atrial/jugular venous pressure.',
    ecg: 'Follows the P wave (atrial depolarization); the QRS begins near the end of this phase.',
    sound: 'S4 (if present — pathological in adults) occurs here: atrial contraction against a stiff ventricle (e.g. LV hypertrophy).',
  },
  {
    id: 'isovolumetric-contraction',
    name: 'Isovolumetric contraction',
    ventricle: 'systole',
    refDuration: 0.05,
    systolicTiming: true,
    avOpen: false,
    semilunarOpen: false,
    summary:
      'Ventricular pressure rises above atrial pressure, closing the AV valves, but is still below aortic/pulmonary pressure — all four valves are closed, so volume is constant while pressure climbs steeply. Highest myocardial O₂ demand. The bulging tricuspid valve produces the c wave.',
    ecg: 'QRS complex (ventricular depolarization) just precedes and overlaps this phase.',
    sound: 'S1 — closure of the mitral and tricuspid valves ("lub").',
  },
  {
    id: 'rapid-ejection',
    name: 'Rapid ejection',
    ventricle: 'systole',
    refDuration: 0.11,
    systolicTiming: true,
    avOpen: false,
    semilunarOpen: true,
    summary:
      'LV pressure exceeds aortic pressure (~80 mmHg) and the aortic valve opens; ~70% of the stroke volume is ejected. Ventricular and aortic pressures peak (~120 mmHg). Atrial pressure falls (x descent) as the AV ring is pulled toward the apex.',
    ecg: 'ST segment.',
  },
  {
    id: 'reduced-ejection',
    name: 'Reduced ejection',
    ventricle: 'systole',
    refDuration: 0.14,
    systolicTiming: true,
    avOpen: false,
    semilunarOpen: true,
    summary:
      'Ventricular repolarization begins; pressure and outflow fall. Blood keeps moving forward by momentum even as LV pressure dips just below aortic pressure. Atria fill from the veins (rising v wave). Ends at end-systolic volume (ESV).',
    ecg: 'T wave (ventricular repolarization).',
  },
  {
    id: 'isovolumetric-relaxation',
    name: 'Isovolumetric relaxation',
    ventricle: 'diastole',
    refDuration: 0.08,
    systolicTiming: true,
    avOpen: false,
    semilunarOpen: false,
    summary:
      'Semilunar valves snap shut as ventricular pressure falls below arterial pressure — the brief backflow produces the dicrotic notch (incisura) on the aortic trace. All valves closed again; pressure plunges at constant volume (ESV). Atrial pressure peaks (v wave).',
    ecg: 'End of the T wave.',
    sound: 'S2 — closure of the aortic (A2) and pulmonary (P2) valves ("dub"); physiological splitting on inspiration.',
  },
  {
    id: 'rapid-filling',
    name: 'Rapid filling',
    ventricle: 'diastole',
    refDuration: 0.13,
    systolicTiming: false,
    avOpen: true,
    semilunarOpen: false,
    summary:
      'Ventricular pressure falls below atrial pressure, the AV valves open, and blood stored in the atria rushes in (y descent; E wave on mitral Doppler). Most ventricular filling happens here — passively.',
    ecg: 'TP segment (electrical diastole).',
    sound: 'S3 (if present) — rapid filling into a dilated/volume-overloaded ventricle; normal in children, athletes and pregnancy.',
  },
  {
    id: 'diastasis',
    name: 'Reduced filling (diastasis)',
    ventricle: 'diastole',
    refDuration: 0.18,
    systolicTiming: false,
    avOpen: true,
    semilunarOpen: false,
    summary:
      'Slow filling as atrial and ventricular pressures equalize. This is the phase that shortens most when heart rate rises — which is why tachycardia impairs filling and coronary perfusion (the LV is perfused mainly in diastole).',
    ecg: 'P wave appears near the end (SA node fires → atrial depolarization).',
  },
];

export const REF_HR = 75;
export const HR_MIN = 40;
export const HR_MAX = 180;
const SYSTOLIC_EXPONENT = 0.6;

export interface Timing {
  heartRate: number;
  period: number;
  /** Start time of each phase (s), aligned with PHASES. */
  starts: number[];
  durations: number[];
}

/** Phase timing at a heart rate. Systolic-type phases scale gently; filling absorbs the rest. */
export function timingFor(heartRate: number): Timing {
  const hr = clamp(heartRate, HR_MIN, HR_MAX);
  const period = 60 / hr;
  const k = (REF_HR / hr) ** SYSTOLIC_EXPONENT;
  const durations = PHASES.map((p) => (p.systolicTiming ? p.refDuration * k : 0));
  const used = durations.reduce((a, b) => a + b, 0);
  const rest = period - used;
  const rfIndex = PHASES.findIndex((p) => p.id === 'rapid-filling');
  const dsIndex = PHASES.findIndex((p) => p.id === 'diastasis');
  const rapid = Math.min(PHASES[rfIndex]!.refDuration * k, rest * 0.7);
  durations[rfIndex] = rapid;
  durations[dsIndex] = rest - rapid;
  const starts: number[] = [];
  let acc = 0;
  for (const d of durations) {
    starts.push(acc);
    acc += d;
  }
  return { heartRate: hr, period, starts, durations };
}

export interface PhaseAt {
  index: number;
  phase: PhaseDef;
  /** Progress within the phase, 0..1. */
  progress: number;
  /** Time within the cycle (s). */
  cycleTime: number;
}

export function phaseAt(timing: Timing, time: number): PhaseAt {
  const t = ((time % timing.period) + timing.period) % timing.period;
  let index = PHASES.length - 1;
  for (let i = 0; i < PHASES.length; i++) {
    if (t < timing.starts[i]! + timing.durations[i]!) {
      index = i;
      break;
    }
  }
  const progress = clamp((t - timing.starts[index]!) / timing.durations[index]!);
  return { index, phase: PHASES[index]!, progress, cycleTime: t };
}

/** Keyframes per phase: [progress, value][] — first at 0, last at 1. */
export type PhaseKeys = readonly (readonly [number, number])[];
export type SignalDef = Record<PhaseId, PhaseKeys>;

export const SIGNALS = {
  lvPressure: {
    'atrial-systole': [[0, 5], [0.5, 9], [1, 10]],
    'isovolumetric-contraction': [[0, 10], [1, 80]],
    'rapid-ejection': [[0, 80], [0.7, 120], [1, 119]],
    'reduced-ejection': [[0, 119], [0.5, 108], [1, 99]],
    'isovolumetric-relaxation': [[0, 99], [0.5, 40], [1, 6]],
    'rapid-filling': [[0, 6], [0.3, 2], [1, 4]],
    diastasis: [[0, 4], [1, 5]],
  },
  aorticPressure: {
    'atrial-systole': [[0, 82], [1, 80]],
    'isovolumetric-contraction': [[0, 80], [1, 79.5]],
    'rapid-ejection': [[0, 79.5], [0.7, 118], [1, 117]],
    'reduced-ejection': [[0, 117], [0.5, 110], [1, 101]],
    'isovolumetric-relaxation': [[0, 101], [0.15, 95], [0.35, 99], [1, 96]],
    'rapid-filling': [[0, 96], [1, 90]],
    diastasis: [[0, 90], [1, 82]],
  },
  laPressure: {
    'atrial-systole': [[0, 6], [0.5, 10], [1, 8]],
    'isovolumetric-contraction': [[0, 8], [0.5, 9.5], [1, 7]],
    'rapid-ejection': [[0, 7], [1, 4]],
    'reduced-ejection': [[0, 4], [1, 9]],
    'isovolumetric-relaxation': [[0, 9], [1, 12]],
    'rapid-filling': [[0, 12], [0.4, 6], [1, 5]],
    diastasis: [[0, 5], [1, 6]],
  },
  lvVolume: {
    'atrial-systole': [[0, 105], [1, 120]],
    'isovolumetric-contraction': [[0, 120], [1, 120]],
    'rapid-ejection': [[0, 120], [1, 72]],
    'reduced-ejection': [[0, 72], [1, 50]],
    'isovolumetric-relaxation': [[0, 50], [1, 50]],
    'rapid-filling': [[0, 50], [1, 92]],
    diastasis: [[0, 92], [1, 105]],
  },
  laVolume: {
    'atrial-systole': [[0, 58], [1, 35]],
    'isovolumetric-contraction': [[0, 35], [1, 37]],
    'rapid-ejection': [[0, 37], [1, 48]],
    'reduced-ejection': [[0, 48], [1, 60]],
    'isovolumetric-relaxation': [[0, 60], [1, 65]],
    'rapid-filling': [[0, 65], [1, 50]],
    diastasis: [[0, 50], [1, 58]],
  },
  ecg: {
    'atrial-systole': [[0, 0], [0.55, 0], [0.65, -0.1], [0.85, 1], [1, 0.3]],
    'isovolumetric-contraction': [[0, 0.3], [0.25, -0.25], [0.5, 0], [1, 0]],
    'rapid-ejection': [[0, 0], [1, 0]],
    'reduced-ejection': [[0, 0], [0.25, 0.08], [0.6, 0.3], [0.95, 0], [1, 0]],
    'isovolumetric-relaxation': [[0, 0], [1, 0]],
    'rapid-filling': [[0, 0], [1, 0]],
    diastasis: [[0, 0], [0.55, 0], [0.75, 0.15], [0.95, 0], [1, 0]],
  },
} as const satisfies Record<string, SignalDef>;

export type SignalId = keyof typeof SIGNALS;

/** Cosine-interpolate a phase's keyframes at progress p. */
export function sampleKeys(keys: PhaseKeys, p: number): number {
  const x = clamp(p);
  for (let i = 1; i < keys.length; i++) {
    const [p1, v1] = keys[i]!;
    if (x <= p1) {
      const [p0, v0] = keys[i - 1]!;
      return v0 + (v1 - v0) * smooth((x - p0) / (p1 - p0));
    }
  }
  return keys[keys.length - 1]![1];
}

export function sampleSignal(signal: SignalId, at: PhaseAt): number {
  return sampleKeys(SIGNALS[signal][at.phase.id], at.progress);
}

/** Smooth open/closed window that may wrap past the end of the cycle. */
export function windowLevel(t: number, start: number, length: number, period: number, ramp: number): number {
  const since = (((t - start) % period) + period) % period;
  if (since >= length) return 0;
  return Math.min(1, since / ramp, (length - since) / ramp);
}

const VALVE_RAMP = 0.02;

/** Valve openness 0..1 at time t. AV valves (tricuspid/mitral) share timing, as do semilunar valves. */
export function valveOpenness(timing: Timing, valve: ValveId, time: number): number {
  const t = phaseAt(timing, time).cycleTime;
  const av = valve === 'tricuspid' || valve === 'mitral';
  // Find the contiguous open window (may wrap from rapid filling through atrial systole).
  const open = PHASES.map((p) => (av ? p.avOpen : p.semilunarOpen));
  let startIdx = open.findIndex((o, i) => o && !open[(i - 1 + open.length) % open.length]);
  let length = 0;
  for (let k = 0; k < PHASES.length; k++) {
    const i = (startIdx + k) % PHASES.length;
    if (!open[i]) break;
    length += timing.durations[i]!;
  }
  return windowLevel(t, timing.starts[startIdx]!, length, timing.period, VALVE_RAMP);
}

/** Numerical derivative of LV volume (mL/s). */
export function lvVolumeRate(timing: Timing, time: number, h = 0.002): number {
  const a = sampleSignal('lvVolume', phaseAt(timing, time - h));
  const b = sampleSignal('lvVolume', phaseAt(timing, time + h));
  return (b - a) / (2 * h);
}

export interface FlowLevels {
  /** Ventricular outflow (aortic / pulmonary), 0..1. */
  ejection: number;
  /** AV inflow (E and A waves), 0..1. */
  filling: number;
}

/** Normalized flow levels derived from LV volume change. */
export function flowLevels(timing: Timing, time: number): FlowLevels {
  const rate = lvVolumeRate(timing, time);
  // Peak rates at reference timing: ~ (120-72)/0.11 ejection, ~(92-50)/0.13 filling, scaled by HR factor.
  const k = timing.durations[2]! / PHASES[2]!.refDuration;
  const peakEject = (1.6 * (120 - 72)) / (0.11 * k);
  const peakFill = (1.6 * (92 - 50)) / (timing.durations[5]! || 1);
  return {
    ejection: clamp(-rate / peakEject),
    filling: clamp(rate / Math.max(peakFill, 1)),
  };
}

export type ConductionNode = 'sa' | 'atria' | 'av' | 'his' | 'bundles' | 'purkinje';

/** Electrical activation (0..1) of each conduction-system element at time t. */
export function conduction(timing: Timing, time: number): Record<ConductionNode, number> {
  const t = phaseAt(timing, time).cycleTime;
  const T = timing.period;
  const as = PHASES.findIndex((p) => p.id === 'atrial-systole');
  const ds = PHASES.findIndex((p) => p.id === 'diastasis');
  // Align with the ECG keyframes: P onset at 55% of diastasis, QRS onset at 55% of atrial systole.
  const pOnset = timing.starts[ds]! + 0.55 * timing.durations[ds]!;
  const qOnset = timing.starts[as]! + 0.55 * timing.durations[as]!;
  const pr = (((qOnset - pOnset) % T) + T) % T;
  const r = 0.008;
  return {
    sa: windowLevel(t, pOnset - 0.01, 0.04, T, r),
    atria: windowLevel(t, pOnset, Math.min(0.08, pr * 0.6), T, r),
    av: windowLevel(t, pOnset + pr * 0.35, pr * 0.65, T, r),
    his: windowLevel(t, qOnset - 0.02, 0.03, T, r),
    bundles: windowLevel(t, qOnset, 0.03, T, r),
    purkinje: windowLevel(t, qOnset + 0.015, 0.05, T, r),
  };
}

/** Derived haemodynamic summary at a heart rate (for the readout). */
export function haemodynamics(heartRate: number) {
  const edv = 120;
  const esv = 50;
  const sv = edv - esv;
  const hr = clamp(heartRate, HR_MIN, HR_MAX);
  return {
    edv,
    esv,
    sv,
    ef: sv / edv,
    cardiacOutput: (sv * hr) / 1000,
    systolic: 120,
    diastolic: 80,
    map: 80 + (120 - 80) / 3,
  };
}
