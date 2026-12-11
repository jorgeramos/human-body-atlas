import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  Box3,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshPhysicalMaterial,
  NormalBlending,
  Object3D,
  PerspectiveCamera,
  PMREMGenerator,
  Raycaster,
  Scene,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
  type Material,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CSS2DObject, CSS2DRenderer } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import type { createStore } from 'jotai';
import { hiddenAtom, hoveredAtom, labelsAtom, navModeAtom, selectedAtom, themeAtom, type Theme } from '../state/atoms';
import { applyNavMode, attachTrackpadGestures } from './nav';
import { isolateVisibility, type TreeNode } from '../model/tree';
import { easeInOutCubic } from '../model/easing';
import { ghost } from './materials';

export type { Theme, TreeNode };
type JotaiStore = ReturnType<typeof createStore>;

/** Camera pose, used to restore the view (e.g. when leaving isolate mode). */
export interface CameraPose {
  position: [number, number, number];
  target: [number, number, number];
}

export interface ModelSpec {
  url: string;
  /** Tree root id/name for this model. */
  rootId: string;
  rootName: string;
  /** Optional: map raw node name → display name / colour / hotspot. */
  style: (rawName: string) => { color: string; opacity?: number; ghost?: boolean; hotspot?: boolean };
}

interface Entry {
  node: TreeNode;
  object: Object3D;
  meshes: Mesh[];
  parent: string | null;
  label?: CSS2DObject;
}

/**
 * Framework-agnostic 3D engine. State lives in Jotai atoms (shared with React);
 * the engine reads/writes them through the store and renders accordingly.
 */
export class Engine {
  readonly tree: TreeNode[] = [];
  private readonly entries = new Map<string, Entry>();
  private readonly meshOwner = new Map<Mesh, string>();
  private readonly renderer: WebGLRenderer;
  private readonly labelRenderer: CSS2DRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(35, 1, 0.005, 50);
  private readonly controls: OrbitControls;
  private readonly world = new Group();
  private readonly raycaster = new Raycaster();
  private readonly pointer = new Vector2();
  private readonly ghosts: { mat: ReturnType<typeof ghost> }[] = [];
  private flight: { from: [Vector3, Vector3]; to: [Vector3, Vector3]; t: number; dur: number } | null = null;
  private frameHooks: ((dt: number) => void)[] = [];
  private raf = 0;
  private last = performance.now();
  private downAt = new Vector2();

  private unsubs: (() => void)[] = [];
  private prevSelected: string | null = null;
  private prevHovered: string | null = null;

  constructor(
    private readonly host: HTMLElement,
    readonly store: JotaiStore,
  ) {

    this.renderer = new WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.setClearColor(0x000000, 0);
    host.appendChild(this.renderer.domElement);

    this.labelRenderer = new CSS2DRenderer();
    Object.assign(this.labelRenderer.domElement.style, { position: 'absolute', inset: '0', pointerEvents: 'none' });
    host.appendChild(this.labelRenderer.domElement);

    const pmrem = new PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.add(new HemisphereLight(0xdfe9ff, 0x1a2140, 0.6));
    const key = new DirectionalLight(0xffffff, 1.6);
    key.position.set(1.5, 2, 2.5);
    const rim = new DirectionalLight(0x9fc3ff, 1.1);
    rim.position.set(-2, 1, -2.5);
    this.scene.add(key, rim, this.world);

    this.camera.position.set(0, 0.15, 3.1);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 0.08;
    this.controls.maxDistance = 6;
    this.controls.target.set(0, 0.05, 0);

    const el = this.renderer.domElement;
    el.style.touchAction = 'none';
    el.addEventListener('pointermove', this.onMove);
    el.addEventListener('pointerdown', (e) => this.downAt.set(e.clientX, e.clientY));
    el.addEventListener('pointerup', this.onUp);
    el.addEventListener('dblclick', () => {
      const id = this.store.get(hoveredAtom);
      if (id) this.focus(id);
    });
    window.addEventListener('resize', this.resize);
    this.resize();

    const sub = (a: Parameters<JotaiStore['sub']>[0], fn: () => void) => this.unsubs.push(this.store.sub(a, fn));
    sub(hiddenAtom, () => this.applyVisibility());
    sub(selectedAtom, () => {
      const id = this.store.get(selectedAtom);
      this.paint(this.prevSelected, 'none');
      this.paint(id, 'selected');
      this.prevSelected = id;
      this.applyLabels();
    });
    sub(hoveredAtom, () => {
      const id = this.store.get(hoveredAtom);
      const sel = this.store.get(selectedAtom);
      if (this.prevHovered !== sel) this.paint(this.prevHovered, 'none');
      if (id && id !== sel) this.paint(id, 'hover');
      this.prevHovered = id;
      el.style.cursor = id ? 'pointer' : '';
    });
    sub(labelsAtom, () => this.applyLabels());
    sub(navModeAtom, () => applyNavMode(this.controls, this.store.get(navModeAtom)));
    applyNavMode(this.controls, this.store.get(navModeAtom));
    this.unsubs.push(attachTrackpadGestures(el, this.camera, this.controls));
    sub(themeAtom, () => this.applyTheme(this.store.get(themeAtom)));
    this.applyTheme(this.store.get(themeAtom));
    this.loop();
  }

  // ---------- Loading ----------

  async load(specs: ModelSpec[]): Promise<void> {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    await Promise.all(
      specs.map(async (spec) => {
        const gltf = await loader.loadAsync(spec.url);
        this.ingest(spec, gltf.scene);
      }),
    );
    // Stable order: same as specs.
    this.tree.sort((a, b) => specs.findIndex((s) => s.rootId === a.id) - specs.findIndex((s) => s.rootId === b.id));
    this.applyVisibility();
    this.applyLabels();
  }

  private ingest(spec: ModelSpec, root: Object3D): void {
    const rootNode: TreeNode = { id: spec.rootId, name: spec.rootName, children: [] };
    this.entries.set(rootNode.id, { node: rootNode, object: root, meshes: [], parent: null });
    this.tree.push(rootNode);

    const visit = (obj: Object3D, parentNode: TreeNode) => {
      for (const child of obj.children) {
        const raw = child.name;
        const id = raw || child.uuid;
        const style = spec.style(raw);
        const node: TreeNode = { id, name: prettyName(raw), children: [], color: style.color, hotspot: style.hotspot };
        const entry: Entry = { node, object: child, meshes: [], parent: parentNode.id };
        this.entries.set(id, entry);
        parentNode.children.push(node);
        if (child instanceof Mesh) {
          if (style.ghost) {
            const mat = ghost(style.color, 1);
            this.ghosts.push({ mat });
            child.material = mat;
            child.renderOrder = 10;
          } else {
            const opacity = style.opacity ?? 1;
            child.material = new MeshPhysicalMaterial({
              color: style.color,
              roughness: 0.45,
              clearcoat: 0.5,
              clearcoatRoughness: 0.4,
              sheen: 0.3,
              transparent: opacity < 1,
              opacity,
              depthWrite: opacity >= 1,
            });
            this.meshOwner.set(child, id);
          }
          child.userData.baseEmissive = 0;
        }
        visit(child, node);
      }
      // Collect meshes for every ancestor so groups highlight/focus as a whole.
    };
    visit(root, rootNode);
    // glTF files usually wrap everything in one top node ("HRA_heart"); flatten it into the root.
    while (rootNode.children.length === 1 && rootNode.children[0]!.children.length > 0) {
      const only = rootNode.children[0]!;
      rootNode.children = only.children;
      for (const c of only.children) this.entries.get(c.id)!.parent = rootNode.id;
      this.entries.delete(only.id);
    }
    for (const e of this.entries.values()) {
      if (e.meshes.length) continue;
      e.object.traverse((o) => {
        if (o instanceof Mesh && this.meshOwner.has(o)) e.meshes.push(o);
      });
    }
    // Leaf node structures with hotspots get a CSS2D label.
    for (const e of this.entries.values()) {
      if (!e.node.hotspot || e.label) continue;
      e.label = this.makeLabel(e);
    }
    this.world.add(root);
  }

  private makeLabel(e: Entry): CSS2DObject {
    const div = document.createElement('div');
    div.className = 'hotspot flex items-center gap-1.5';
    div.style.setProperty('--hs-color', e.node.color ?? '#fff');
    div.innerHTML = `<span class="dot"></span><span class="tag">${e.node.name}</span>`;
    div.addEventListener('pointerdown', (ev) => ev.stopPropagation());
    div.addEventListener('click', (ev) => {
      ev.stopPropagation();
      this.select(e.node.id);
    });
    div.addEventListener('dblclick', (ev) => {
      ev.stopPropagation();
      this.focus(e.node.id);
    });
    div.addEventListener('mouseenter', () => this.hover(e.node.id));
    div.addEventListener('mouseleave', () => this.hover(null));
    const label = new CSS2DObject(div);
    // Parent to the structure so the hotspot follows its transforms (pulsing, exploded layers…).
    e.object.updateMatrixWorld(true);
    label.position.copy(e.object.worldToLocal(this.surfacePoint(e)));
    e.object.add(label);
    return label;
  }

  /** A point on the structure's surface facing the viewer-ish side (anterior), for hotspot placement. */
  private surfacePoint(e: Entry): Vector3 {
    const box = new Box3();
    for (const m of e.meshes) box.expandByObject(m);
    const c = box.getCenter(new Vector3());
    // Nudge towards the front so the dot is not buried inside the mesh.
    const pts: Vector3[] = [];
    for (const m of e.meshes) {
      const pos = m.geometry.getAttribute('position');
      const step = Math.max(1, Math.floor(pos.count / 400));
      for (let i = 0; i < pos.count; i += step) pts.push(new Vector3().fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld));
    }
    if (!pts.length) return c;
    // Closest vertex to the centre's anterior projection.
    const probe = c.clone().setZ(box.max.z);
    let best = pts[0]!;
    for (const p of pts) if (p.distanceToSquared(probe) < best.distanceToSquared(probe)) best = p;
    return best;
  }

  // ---------- Public API ----------

  select(id: string | null): void {
    this.store.set(selectedAtom, id);
  }

  hover(id: string | null): void {
    if (this.store.get(hoveredAtom) !== id) this.store.set(hoveredAtom, id);
  }

  setVisible(id: string, visible: boolean): void {
    const hidden = { ...this.store.get(hiddenAtom) };
    if (visible) delete hidden[id];
    else hidden[id] = true;
    this.store.set(hiddenAtom, hidden);
  }

  /** Effective visibility (a node is hidden if it or any ancestor is hidden). */
  isVisible(id: string): boolean {
    const hidden = this.store.get(hiddenAtom);
    for (let cur: string | null = id; cur; cur = this.entries.get(cur)?.parent ?? null) {
      if (hidden[cur]) return false;
    }
    return true;
  }

  /** Visibility map showing only this node (body outline kept for orientation). */
  isolatedVisibility(id: string): Record<string, boolean> {
    return isolateVisibility(this.tree, id, ['body']);
  }

  setHidden(hidden: Record<string, boolean>): void {
    this.store.set(hiddenAtom, hidden);
  }

  cameraPose(): CameraPose {
    return { position: this.camera.position.toArray(), target: this.controls.target.toArray() };
  }

  setCameraPose(p: CameraPose): void {
    this.flyTo(new Vector3(...p.position), new Vector3(...p.target));
  }

  showAll(): void {
    this.store.set(hiddenAtom, {});
  }

  focus(id: string): void {
    const e = this.entries.get(id);
    if (!e || !e.meshes.length) return;
    const box = new Box3();
    for (const m of e.meshes) box.expandByObject(m);
    const center = box.getCenter(new Vector3());
    const radius = Math.max(box.getSize(new Vector3()).length() / 2, 0.02);
    const dist = radius / Math.sin((this.camera.fov * Math.PI) / 360) * 1.15;
    const dir = this.camera.position.clone().sub(this.controls.target).normalize();
    this.flyTo(center.clone().addScaledVector(dir, dist), center);
  }

  flyTo(position: Vector3, target: Vector3, dur = 0.9): void {
    this.flight = { from: [this.camera.position.clone(), this.controls.target.clone()], to: [position, target], t: 0, dur };
  }

  /** Dolly towards (factor < 1) or away from (factor > 1) the orbit target. */
  zoomBy(factor: number): void {
    const t = this.controls.target.clone();
    this.flyTo(this.camera.position.clone().sub(t).multiplyScalar(factor).add(t), t, 0.35);
  }

  /** Frame a node from a direction (world space), e.g. [0, 0, 1] = anterior view. Profile-independent. */
  viewFrom(id: string, dir: [number, number, number], padding = 1.15): void {
    const box = new Box3();
    for (const m of this.meshes(id)) box.expandByObject(m);
    if (box.isEmpty()) return;
    const center = box.getCenter(new Vector3());
    const radius = box.getSize(new Vector3()).length() / 2;
    const dist = (radius / Math.sin((this.camera.fov * Math.PI) / 360)) * padding;
    this.flyTo(center.clone().addScaledVector(new Vector3(...dir).normalize(), dist), center);
  }

  resetView(): void {
    if (this.has('body')) this.viewFrom('body', [0, 0.05, 1], 0.62);
    else this.flyTo(new Vector3(0, 0.15, 3.1), new Vector3(0, 0.05, 0));
  }

  onFrame(fn: (dt: number) => void): void {
    this.frameHooks.push(fn);
  }

  nodeInfo(id: string): { node: TreeNode; path: TreeNode[] } | null {
    const e = this.entries.get(id);
    if (!e) return null;
    const path: TreeNode[] = [];
    for (let cur = e.parent; cur; cur = this.entries.get(cur)?.parent ?? null) path.unshift(this.entries.get(cur)!.node);
    return { node: e.node, path };
  }

  // ---------- Module integration ----------

  /** Register a procedural object (its named descendants become tree nodes) under an existing node. */
  addNode(parentId: string, node: TreeNode, object: Object3D, opts: { pickable?: boolean } = {}): void {
    const parent = this.entries.get(parentId);
    if (!parent) throw new Error(`Unknown parent node "${parentId}"`);
    parent.node.children.push(node);
    const register = (n: TreeNode, obj: Object3D, parentNodeId: string) => {
      const entry: Entry = { node: n, object: obj, meshes: [], parent: parentNodeId };
      this.entries.set(n.id, entry);
      obj.traverse((o) => {
        if (o instanceof Mesh) {
          entry.meshes.push(o);
          if (opts.pickable !== false && !this.meshOwner.has(o)) this.meshOwner.set(o, n.id);
        }
      });
      for (const c of n.children) {
        const childObj = obj.getObjectByName(c.id);
        if (childObj) register(c, childObj, n.id);
      }
      if (n.hotspot) entry.label = this.makeLabel(entry);
    };
    parent.object.add(object);
    object.updateMatrixWorld(true);
    register(node, object, parentId);
    // Ancestors gain the new meshes for highlight/focus.
    for (let cur: string | null = parentId; cur; cur = this.entries.get(cur)?.parent ?? null) {
      this.entries.get(cur)!.meshes.push(...this.entries.get(node.id)!.meshes);
    }
    this.applyVisibility();
  }

  /** Add a non-pickable helper object (e.g. particle systems) to the scene. */
  addHelper(obj: Object3D): void {
    this.world.add(obj);
  }

  has(id: string): boolean {
    return this.entries.has(id);
  }

  object(id: string): Object3D | undefined {
    return this.entries.get(id)?.object;
  }

  meshes(id: string): Mesh[] {
    return this.entries.get(id)?.meshes ?? [];
  }

  /** World-space bounding-box centre of a node. */
  center(id: string): Vector3 {
    const box = new Box3();
    for (const m of this.meshes(id)) box.expandByObject(m);
    return box.getCenter(new Vector3());
  }

  /** World-space vertices of a node's meshes (subsampled). */
  vertices(id: string, max = 2000): Vector3[] {
    const out: Vector3[] = [];
    for (const m of this.meshes(id)) {
      m.updateMatrixWorld(true);
      const pos = m.geometry.getAttribute('position');
      const step = Math.max(1, Math.floor(pos.count / max));
      for (let i = 0; i < pos.count; i += step) out.push(new Vector3().fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld));
    }
    return out;
  }

  /** Override opacity for every mesh under a node (1 = opaque). */
  setOpacity(id: string, opacity: number): void {
    for (const m of this.meshes(id)) {
      const mat = m.material;
      // Only tissue materials: particles/ghost shells keep their own opacity.
      if (!(mat instanceof MeshPhysicalMaterial)) continue;
      const base = (m.userData.baseOpacity ??= mat.opacity) as number;
      mat.opacity = Math.min(base, opacity);
      const transparent = mat.opacity < 1;
      if (mat.transparent !== transparent) {
        mat.transparent = transparent;
        mat.needsUpdate = true;
      }
      mat.depthWrite = !transparent;
    }
  }

  /** Is this node currently hovered or selected (so modules should not override its emissive)? */
  isEmphasized(id: string): boolean {
    const hovered = this.store.get(hoveredAtom);
    const selected = this.store.get(selectedAtom);
    for (let cur: string | null = id; cur; cur = this.entries.get(cur)?.parent ?? null) {
      if (cur === hovered || cur === selected) return true;
    }
    return false;
  }

  allNodes(): TreeNode[] {
    return [...this.entries.values()].map((e) => e.node);
  }

  dispose(): void {
    cancelAnimationFrame(this.raf);
    this.unsubs.forEach((u) => u());
    window.removeEventListener('resize', this.resize);
    this.renderer.dispose();
    this.host.innerHTML = '';
  }

  // ---------- Internals ----------

  private applyVisibility(): void {
    for (const [id, e] of this.entries) e.object.visible = !this.store.get(hiddenAtom)[id];
    this.applyLabels();
  }

  private applyLabels(): void {
    const labels = this.store.get(labelsAtom);
    const selected = this.store.get(selectedAtom);
    for (const [id, e] of this.entries) {
      if (!e.label) continue;
      const vis = this.isVisible(id);
      e.label.visible = vis && (labels || id === selected);
      e.label.element.classList.toggle('is-selected', id === selected);
    }
  }

  private paint(id: string | null, mode: 'none' | 'hover' | 'selected'): void {
    if (!id) return;
    const e = this.entries.get(id);
    if (!e) return;
    for (const m of e.meshes) {
      const mat = m.material;
      if (!(mat instanceof MeshPhysicalMaterial)) continue;
      if (mode === 'none') mat.emissive.setRGB(0, 0, 0);
      else mat.emissive.copy(mat.color).multiplyScalar(mode === 'selected' ? 0.75 : 0.35);
    }
  }

  private applyTheme(theme: Theme): void {
    for (const g of this.ghosts) {
      const dark = theme === 'dark';
      g.mat.uniforms.uColor!.value = new Color(dark ? '#8fc1ff' : '#3a5a8c');
      g.mat.uniforms.uStrength!.value = dark ? 0.9 : 0.75;
      g.mat.blending = dark ? AdditiveBlending : NormalBlending;
      g.mat.needsUpdate = true;
    }
    this.renderer.toneMappingExposure = theme === 'dark' ? 1.05 : 0.95;
  }

  private pick(clientX: number, clientY: number): string | null {
    const r = this.renderer.domElement.getBoundingClientRect();
    this.pointer.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const targets = [...this.meshOwner.keys()].filter((m) => this.isVisibleObject(m));
    const hit = this.raycaster.intersectObjects(targets, false)[0];
    return hit ? (this.meshOwner.get(hit.object as Mesh) ?? null) : null;
  }

  private isVisibleObject(o: Object3D): boolean {
    for (let cur: Object3D | null = o; cur; cur = cur.parent) if (!cur.visible) return false;
    return true;
  }

  private onMove = (e: PointerEvent) => {
    if (e.buttons) return;
    const id = this.pick(e.clientX, e.clientY);
    this.hover(id);
  };

  private lastTap = { t: 0, id: null as string | null };

  private onUp = (e: PointerEvent) => {
    if (this.downAt.distanceTo(new Vector2(e.clientX, e.clientY)) > 6) return; // was a drag
    const id = this.pick(e.clientX, e.clientY);
    this.select(id);
    // Double-tap (touch) → zoom to the tapped structure (mouse uses dblclick).
    const now = performance.now();
    if (e.pointerType !== 'mouse' && id && this.lastTap.id === id && now - this.lastTap.t < 350) this.focus(id);
    this.lastTap = { t: now, id };
  };

  private resize = () => {
    const w = this.host.clientWidth || 1;
    const h = this.host.clientHeight || 1;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.labelRenderer.setSize(w, h);
    // setSize clears the canvas; keep the frozen frame visible while suspended.
    if (this.suspended) this.renderer.render(this.scene, this.camera);
  };

  private suspended = false;

  /** Stop rendering & animation (e.g. while a media viewer covers the body). The last frame stays visible. */
  suspend(): void {
    this.suspended = true;
    cancelAnimationFrame(this.raf);
  }

  resume(): void {
    if (!this.suspended) return;
    this.suspended = false;
    this.last = performance.now();
    this.loop();
  }

  private loop = () => {
    if (this.suspended) return;
    this.raf = requestAnimationFrame(this.loop);
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (this.flight) {
      const f = this.flight;
      f.t += dt / f.dur;
      const k = easeInOutCubic(f.t);
      this.camera.position.lerpVectors(f.from[0], f.to[0], k);
      this.controls.target.lerpVectors(f.from[1], f.to[1], k);
      if (f.t >= 1) this.flight = null;
    }
    // Pulse the selected structure.
    const sel = this.store.get(selectedAtom);
    if (sel) {
      const k = 0.55 + 0.25 * Math.sin(now / 220);
      for (const m of this.entries.get(sel)?.meshes ?? []) {
        const mat = m.material;
        if (mat instanceof MeshPhysicalMaterial) mat.emissive.copy(mat.color).multiplyScalar(k);
      }
    }
    const far = this.camera.position.distanceTo(this.controls.target) > 1.2;
    this.labelRenderer.domElement.classList.toggle('hotspots-compact', far);
    for (const fn of this.frameHooks) fn(dt);
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    this.labelRenderer.render(this.scene, this.camera);
  };
}

/** HRA_left_common_carotid_artery_b → "Left common carotid artery (b)". */
export function prettyName(raw: string): string {
  let s = raw.replace(/^(VH_[MF]|HRA)_/, '');
  let side = '';
  const m = s.match(/_(L|R)(_.*)?$/);
  if (m) {
    side = m[1] === 'L' ? ' (left)' : ' (right)';
    s = s.replace(/_(L|R)(?=_|$)/, '');
  }
  s = s.replace(/_(sup|inf)$/, (_, x: string) => ` ${x === 'sup' ? 'superior' : 'inferior'}`);
  s = s.replace(/_([a-c])$/, ' ($1)');
  s = s.replace(/_/g, ' ').replace(/\bopthalmic\b/g, 'ophthalmic').replace(/\bposetrior\b/g, 'posterior');
  return s.charAt(0).toUpperCase() + s.slice(1) + side;
}

export type { Material };
