import {
  ACESFilmicToneMapping,
  Box3,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  MeshPhysicalMaterial,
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
  private raf = 0;
  private last = performance.now();
  private down = new Vector2();
  private ro: ResizeObserver;
  selected: string | null = null;
  onSelect: (hotspot: ExhibitHotspot | null) => void = () => {};

  constructor(private readonly host: HTMLElement) {
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = ACESFilmicToneMapping;
    host.appendChild(this.renderer.domElement);
    Object.assign(this.labels.domElement.style, { position: 'absolute', inset: '0', pointerEvents: 'none' });
    host.appendChild(this.labels.domElement);
    this.scene.environment = new PMREMGenerator(this.renderer).fromScene(new RoomEnvironment(), 0.04).texture;
    const key = new DirectionalLight(0xffffff, 1.5);
    key.position.set(1, 2, 2);
    const rim = new DirectionalLight(0x9fc3ff, 0.9);
    rim.position.set(-2, 1, -2);
    this.scene.add(new HemisphereLight(0xdfe9ff, 0x1a2140, 0.6), key, rim);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    const el = this.renderer.domElement;
    el.addEventListener('pointerdown', (e) => this.down.set(e.clientX, e.clientY));
    el.addEventListener('pointerup', (e) => {
      if (this.down.distanceTo(new Vector2(e.clientX, e.clientY)) > 4) return;
      this.select(this.pick(e.clientX, e.clientY)?.id ?? null);
    });
    el.addEventListener('pointermove', (e) => {
      el.style.cursor = this.pick(e.clientX, e.clientY) ? 'pointer' : '';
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
      div.className = 'hotspot flex items-center gap-1.5';
      div.style.setProperty('--hs-color', h.color ?? '#fff');
      div.innerHTML = `<span class="dot"></span><span class="tag"></span>`;
      div.querySelector('.tag')!.textContent = h.name;
      div.addEventListener('click', (e) => {
        e.stopPropagation();
        this.select(h.id);
      });
      const label = new CSS2DObject(div);
      const box = new Box3().setFromObject(h.object);
      const front = box.getCenter(new Vector3()).setZ(box.max.z);
      h.object.add(label);
      label.position.copy(h.object.worldToLocal(front));
      this.labelEls.set(h.id, div);
    }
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
    this.exhibit?.setParam?.(id, value);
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
  };
}
