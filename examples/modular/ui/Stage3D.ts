/** Scena three.js della pagina di prova: luci, telecamera, controlli, ciclo di disegno. Nessun React. */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Claudia3D } from '../character';

export type View = 'busto' | 'figura' | 'volto';
const VIEWS: Record<View, { pos: [number, number, number]; target: [number, number, number] }> = {
  busto: { pos: [0.15, 1.35, 1.45], target: [0, 1.28, 0] },
  figura: { pos: [0.3, 1.1, 3.1], target: [0, 0.92, 0] },
  volto: { pos: [0.06, 1.6, 0.55], target: [0, 1.59, 0] },
};

export class Stage3D {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(28, 1, 0.05, 20);
  readonly controls: OrbitControls;
  readonly claudia = new Claudia3D();
  private raf = 0;
  private ro: ResizeObserver;
  fps = 0;
  private frames = 0;
  private fpsT = 0;
  /** il ciclo di disegno si può fermare (verifiche automatiche: si disegna solo il fotogramma da guardare) */
  running = true;

  constructor(private host: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 0.95;
    host.appendChild(this.renderer.domElement);
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.55;
    const key = new THREE.DirectionalLight('#fff2e2', 2.1);
    key.position.set(-1.2, 2.6, 2.2);
    const rim = new THREE.DirectionalLight('#dfe8ff', 1.1);
    rim.position.set(1.5, 2.2, -2);
    const fill = new THREE.HemisphereLight('#fff8ee', '#5b5246', 0.55);
    this.scene.add(key, rim, fill, this.claudia.group);
    // ombra di contatto (sfumatura radiale, nessun calcolo di ombre)
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!;
    const grd = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    grd.addColorStop(0, 'rgba(40,30,20,0.45)');
    grd.addColorStop(1, 'rgba(40,30,20,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 128);
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.6), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.002;
    this.scene.add(shadow);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.minDistance = 0.35;
    this.controls.maxDistance = 5;
    this.controls.enablePan = false;
    this.setView('busto');
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.resize();
    const loop = (t: number) => {
      this.raf = requestAnimationFrame(loop);
      if (!this.running) return;
      this.render(t);
    };
    this.raf = requestAnimationFrame(loop);
  }

  render(t = performance.now()) {
    this.claudia.update(t);
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    this.frames++;
    if (t - this.fpsT > 1000) {
      this.fps = Math.round((this.frames * 1000) / (t - this.fpsT));
      this.frames = 0;
      this.fpsT = t;
    }
  }

  setView(v: View) {
    const p = VIEWS[v];
    this.camera.position.set(...p.pos);
    this.controls.target.set(...p.target);
    this.controls.update();
  }

  private resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.claudia.host.dispose();
    this.controls.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
