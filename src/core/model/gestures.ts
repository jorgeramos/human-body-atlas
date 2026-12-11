/**
 * Wheel / trackpad gesture mapping (pure, tested):
 *  - pinch (browsers report it as wheel + ctrlKey) → zoom
 *  - Shift or ⌘ + two-finger swipe → pan
 *  - Option/Alt + two-finger swipe → orbit
 *  - plain wheel / two-finger scroll → default (zoom by OrbitControls)
 */
export type WheelAction = 'zoom' | 'pan' | 'orbit' | 'default';

export interface WheelModifiers {
  ctrlKey: boolean;
  shiftKey: boolean;
  metaKey: boolean;
  altKey: boolean;
}

export function classifyWheel(m: WheelModifiers): WheelAction {
  if (m.ctrlKey) return 'zoom';
  if (m.shiftKey || m.metaKey) return 'pan';
  if (m.altKey) return 'orbit';
  return 'default';
}

/** Some browsers move vertical wheel delta to the X axis while Shift is held; recover both axes. */
export function panDeltas(dx: number, dy: number, shiftKey: boolean): [number, number] {
  if (shiftKey && dy === 0 && dx !== 0) return [0, dx];
  return [dx, dy];
}

/** Exponential zoom factor for a wheel delta (pinch deltas are small, so they are amplified). */
export function zoomFactor(dy: number, pinch: boolean): number {
  return Math.exp(dy * (pinch ? 0.01 : 0.002));
}
