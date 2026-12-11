import {
  ACESFilmicToneMapping,
  Box3,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  MeshPhysicalMaterial,
  Object3D,
  PerspectiveCamera,
  PMREMGenerator,
  Raycaster,
  Scene,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CSS2DObject, CSS2DRenderer } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import type { Exhibit, ExhibitHotspot } from './exhibit';
import { applyNavMode, attachTrackpadGestures, type NavMode } from './nav';
import { stackCallouts } from '../model/callouts';

/**
 * Standalone viewer for media: interactive exhibits and user 3D models.
 * Independent renderer, camera and controls — nothing here touches the body scene.
 */
export class MiniViewer {
  private readonly renderer = new WebGLRenderer({ antialias: true, alpha: true });
  private readonly labels = new CSS2DRenderer();
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(35, 1, 0.001, 100);
  private readonly controls: OrbitControls;
  private readonly raycaster = new Raycaster();
  private exhibit: Exhibit | null = null;
  private owner = new Map<Mesh, ExhibitHotspot>();
  private labelEls = new Map<string, HTMLElement>();
  /** Atlas-style callouts: a left column of labels with leader lines drawn in SVG. */
  private overlay = document.createElement('div');
  private svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  private callouts: { id: string; el: HTMLElement; anchor: Object3D; line: SVGPathElement; dot: SVGCircleElement }[] = [];
  private raf = 0;
  private last = performance.now();
  private down = new Vector2();
  private ro: ResizeObserver;
  private detachGestures: () => void;
  selected: string | null = null;
  onSelect: (hotspot: ExhibitHotspot | null) => void = () => {};
  /** Called when a param changes through direct manipulation (drag on the model). */
  onParamChange: (id: string, value: number) => void = () => {};
  private params = new Map<string, number>();
  private drag: { startY: number; startValue: number; moved: boolean } | null = null;

  constructor(private readonly host: HTMLElement) {
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.78;
    host.appendChild(this.renderer.domElement);
    Object.assign(this.labels.domElement.style, { position: 'absolute', inset: '0', pointerEvents: 'none' });
    host.appendChild(this.labels.domElement);
    Object.assign(this.overlay.style, { position: 'absolute', inset: '0', pointerEvents: 'none', overflow: 'hidden' });
    Object.assign(this.svg.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', overflow: 'visible' });
    this.overlay.appendChild(this.svg);
    host.appendChild(this.overlay);
    this.scene.environment = new PMREMGenerator(this.renderer).fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.45;
    const key = new DirectionalLight(0xffffff, 1.1);
    key.position.set(1, 2, 2);
    const rim = new DirectionalLight(0x9fc3ff, 0.9);
    rim.position.set(-2, 1, -2);
    this.scene.add(new HemisphereLight(0xdfe9ff, 0x1a2140, 0.35), key, rim);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.detachGestures = attachTrackpadGestures(this.renderer.domElement, this.camera, this.controls);
    const el = this.renderer.domElement;
    el.style.touchAction = 'none';
    // Capture phase: runs before OrbitControls so a drag on the model can adjust a param instead of orbiting.
    el.addEventListener(
      'pointerdown',
      (e) => {
        this.down.set(e.clientX, e.clientY);
        const dp = this.exhibit?.dragParam;
        if (!dp || e.button !== 0 || !this.pick(e.clientX, e.clientY)) return;
        e.stopImmediatePropagation();
        this.drag = { startY: e.clientY, startValue: this.params.get(dp.id) ?? 0, moved: false };
        el.setPointerCapture(e.pointerId);
      },
      { capture: true },
    );
    el.addEventListener('pointermove', (e) => {
      const dp = this.exhibit?.dragParam;
      if (!this.drag || !dp) return;
      const p = this.exhibit!.params?.find((x) => x.id === dp.id);
      if (!p) return;
      const dy = this.drag.startY - e.clientY;
      if (Math.abs(dy) > 3) this.drag.moved = true;
      const v = Math.min(p.max, Math.max(p.min, this.drag.startValue + (dy / dp.pixelsPerRange) * (p.max - p.min)));
      this.setParam(dp.id, v);
      this.onParamChange(dp.id, v);
    });
    el.addEventListener('pointerup', (e) => {
      const dragged = this.drag?.moved;
      this.drag = null;
      if (dragged || this.down.distanceTo(new Vector2(e.clientX, e.clientY)) > 4) return;
      this.select(this.pick(e.clientX, e.clientY)?.id ?? null);
    });
    el.addEventListener('pointermove', (e) => {
      if (this.drag) return;
      el.style.cursor = this.pick(e.clientX, e.clientY) ? (this.exhibit?.dragParam ? 'ns-resize' : 'pointer') : '';
    });
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.resize();
    this.loop();
  }

  show(exhibit: Exhibit): void {
    this.clear();
    this.exhibit = exhibit;
    this.scene.add(exhibit.root);
    exhibit.root.updateMatrixWorld(true);
    for (const h of exhibit.hotspots) {
      h.object.traverse((o) => {
        if (o instanceof Mesh) this.owner.set(o, h);
      });
      const div = document.createElement('div');
      const callout = h.index != null;
      div.style.setProperty('--hs-color', h.color ?? '#fff');
      div.addEventListener('click', (e) => {
        e.stopPropagation();
        this.select(h.id);
      });
      const anchor = new Object3D();
      if (h.anchor) anchor.position.set(...h.anchor);
      else {
        const box = new Box3().setFromObject(h.object);
        anchor.position.copy(h.object.worldToLocal(box.getCenter(new Vector3()).setZ(box.max.z)));
      }
      h.object.add(anchor);
      if (callout) {
        div.className = 'hotspot callout-text';
        div.style.position = 'absolute';
        div.innerHTML = `<span class="callout-title"><b class="callout-num"></b><span class="callout-name"></span></span><span class="callout-desc"></span>`;
        div.querySelector('.callout-num')!.textContent = String(h.index);
        div.querySelector('.callout-name')!.textContent = h.name;
        div.querySelector('.callout-desc')!.textContent = h.description ?? '';
        this.overlay.appendChild(div);
        const ns = 'http://www.w3.org/2000/svg';
        const line = document.createElementNS(ns, 'path');
        line.setAttribute('class', 'callout-leader');
        const dot = document.createElementNS(ns, 'circle');
        dot.setAttribute('r', '4');
        dot.setAttribute('class', 'callout-dot');
        dot.style.setProperty('--hs-color', h.color ?? '#fff');
        this.svg.append(line, dot);
        this.callouts.push({ id: h.id, el: div, anchor, line, dot });
      } else {
        div.className = 'hotspot flex items-center gap-1.5';
        div.innerHTML = `<span class="dot"></span><span class="tag"></span>`;
        div.querySelector('.tag')!.textContent = h.name;
        anchor.add(new CSS2DObject(div));
      }
      this.labelEls.set(h.id, div);
    }
    this.params = new Map((exhibit.params ?? []).map((p) => [p.id, p.value]));
    this.camera.position.set(...exhibit.view.position);
    this.controls.target.set(...exhibit.view.target);
    this.controls.update();
  }

  /** Load a user glTF/GLB; every named mesh becomes a hotspot. */
  async showModel(url: string): Promise<void> {
    const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url);
    const root = gltf.scene;
    const box = new Box3().setFromObject(root);
    const size = box.getSize(new Vector3()).length() || 1;
    const center = box.getCenter(new Vector3());
    root.position.sub(center);
    const hotspots: ExhibitHotspot[] = [];
    root.traverse((o) => {
      if (o instanceof Mesh && o.name && hotspots.length < 40) hotspots.push({ id: o.uuid, name: o.name.replace(/_/g, ' '), object: o });
    });
    this.show({ root, hotspots, view: { position: [0, size * 0.15, size * 1.4], target: [0, 0, 0] } });
  }

  setParam(id: string, value: number): void {
    this.params.set(id, value);
    this.exhibit?.setParam?.(id, value);
  }

  setNavMode(mode: NavMode): void {
    applyNavMode(this.controls, mode);
  }

  zoomBy(factor: number): void {
    const t = this.controls.target;
    this.camera.position.sub(t).multiplyScalar(factor).add(t);
  }

  fit(): void {
    if (!this.exhibit) return;
    this.camera.position.set(...this.exhibit.view.position);
    this.controls.target.set(...this.exhibit.view.target);
  }

  select(id: string | null): void {
    this.selected = id;
    for (const [hid, el] of this.labelEls) el.classList.toggle('is-selected', hid === id);
    for (const [mesh, h] of this.owner) {
      const m = mesh.material as MeshPhysicalMaterial;
      if (m.emissive) m.emissive.setScalar(h.id === id ? 0.25 : 0);
    }
    this.onSelect(this.exhibit?.hotspots.find((h) => h.id === id) ?? null);
  }

  dispose(): void {
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.detachGestures();
    this.clear();
    this.renderer.dispose();
    this.host.innerHTML = '';
  }

  private clear(): void {
    if (!this.exhibit) return;
    this.scene.remove(this.exhibit.root);
    this.exhibit.root.traverse((o) => {
      if (o instanceof CSS2DObject) o.element.remove();
    });
    for (const c of this.callouts) {
      c.el.remove();
      c.line.remove();
      c.dot.remove();
    }
    this.callouts = [];
    this.exhibit.dispose?.();
    this.exhibit = null;
    this.owner.clear();
    this.labelEls.clear();
  }

  private pick(x: number, y: number): ExhibitHotspot | null {
    const r = this.renderer.domElement.getBoundingClientRect();
    this.raycaster.setFromCamera(new Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1), this.camera);
    const hit = this.raycaster.intersectObjects([...this.owner.keys()], false)[0];
    return hit ? (this.owner.get(hit.object as Mesh) ?? null) : null;
  }

  private resize(): void {
    const w = this.host.clientWidth || 1;
    const h = this.host.clientHeight || 1;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.labels.setSize(w, h);
  }

  private loop = () => {
    this.raf = requestAnimationFrame(this.loop);
    const now = performance.now();
    this.exhibit?.update?.(Math.min(0.05, (now - this.last) / 1000));
    this.last = now;
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    this.labels.render(this.scene, this.camera);
    this.layoutCallouts();
  };

  private readonly tmp = new Vector3();

  /** Column of labels on the left, each joined to its anchor by an elbow leader line. */
  private layoutCallouts(): void {
    if (!this.callouts.length) return;
    const w = this.host.clientWidth;
    const h = this.host.clientHeight;
    const pts = this.callouts.map((c) => {
      c.anchor.getWorldPosition(this.tmp).project(this.camera);
      return { c, x: (this.tmp.x * 0.5 + 0.5) * w, y: (-this.tmp.y * 0.5 + 0.5) * h, vis: this.tmp.z < 1, lh: c.el.offsetHeight, lw: c.el.offsetWidth };
    });
    const minX = Math.min(...pts.map((p) => p.x));
    const maxW = Math.max(...pts.map((p) => p.lw));
    const right = Math.max(maxW + 10, Math.min(minX - 48, w * 0.42));
    const ys = stackCallouts(pts.map((p) => ({ id: p.c.id, y: p.y, h: p.lh })), 8, h - 8, 6);
    for (const p of pts) {
      const y = ys[p.c.id]!;
      p.c.el.style.transform = `translate(${right - p.lw}px, ${y - p.lh / 2}px)`;
      p.c.el.style.visibility = p.vis ? '' : 'hidden';
      const elbow = right + 14;
      p.c.line.setAttribute('d', `M ${right} ${y} L ${elbow} ${y} L ${p.x} ${p.y}`);
      p.c.line.style.visibility = p.vis ? '' : 'hidden';
      p.c.dot.setAttribute('cx', String(p.x));
      p.c.dot.setAttribute('cy', String(p.y));
    }
  }
}
