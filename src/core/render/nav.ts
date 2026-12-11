import { MOUSE, Spherical, TOUCH, Vector3, type PerspectiveCamera } from 'three';
import { classifyWheel, panDeltas, zoomFactor } from '../model/gestures';
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

import type { NavMode } from '../state/atoms';
export type { NavMode };

/**
 * Map a navigation mode onto OrbitControls for mouse, trackpad and touch.
 * Secondary buttons keep their usual meaning; two-finger touch always pinch-zooms + pans.
 */
export function applyNavMode(controls: OrbitControls, mode: NavMode): void {
  const primary = mode === 'orbit' ? MOUSE.ROTATE : mode === 'pan' ? MOUSE.PAN : MOUSE.DOLLY;
  controls.mouseButtons = { LEFT: primary, MIDDLE: MOUSE.DOLLY, RIGHT: mode === 'pan' ? MOUSE.ROTATE : MOUSE.PAN };
  controls.touches = { ONE: mode === 'pan' ? TOUCH.PAN : TOUCH.ROTATE, TWO: TOUCH.DOLLY_PAN };
  controls.screenSpacePanning = true;
}


/**
 * Trackpad gestures on top of OrbitControls: modifier + two-finger swipe pans/orbits,
 * pinch zooms. Plain wheel falls through to OrbitControls.
 */
export function attachTrackpadGestures(el: HTMLElement, camera: PerspectiveCamera, controls: OrbitControls): () => void {
  const offset = new Vector3();
  const right = new Vector3();
  const up = new Vector3();
  const sph = new Spherical();
  const onWheel = (e: WheelEvent) => {
    const action = classifyWheel(e);
    if (action === 'default') return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const target = controls.target;
    offset.copy(camera.position).sub(target);
    if (action === 'zoom') {
      offset.multiplyScalar(zoomFactor(e.deltaY, true));
      const len = Math.min(controls.maxDistance, Math.max(controls.minDistance, offset.length()));
      offset.setLength(len);
      camera.position.copy(target).add(offset);
    } else if (action === 'pan') {
      const [dx, dy] = panDeltas(e.deltaX, e.deltaY, e.shiftKey);
      const k = (offset.length() * Math.tan((camera.fov * Math.PI) / 360) * 2) / (el.clientHeight || 1);
      right.setFromMatrixColumn(camera.matrix, 0).multiplyScalar(dx * k);
      up.setFromMatrixColumn(camera.matrix, 1).multiplyScalar(-dy * k);
      camera.position.add(right).add(up);
      target.add(right).add(up);
    } else {
      sph.setFromVector3(offset);
      sph.theta -= e.deltaX * 0.006;
      sph.phi = Math.min(Math.PI - 0.01, Math.max(0.01, sph.phi - e.deltaY * 0.006));
      offset.setFromSpherical(sph);
      camera.position.copy(target).add(offset);
    }
    controls.update();
  };
  el.addEventListener('wheel', onWheel, { capture: true, passive: false });
  return () => el.removeEventListener('wheel', onWheel, { capture: true });
}
