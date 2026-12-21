/**
 * Claudia 3D: un solo personaggio = scheletro + corpo + guardaroba + animatore + adattatore della regia.
 * Nessun file di questa cartella conosce React: la pagina di prova (ui/) e, in futuro, Roots lo usano allo stesso modo.
 */
import * as THREE from 'three';
import { buildRig, type Rig } from './rig/skeleton';
import { buildBody, type Body } from './body/body';
import { Wardrobe } from './wardrobe/wardrobe';
import { Animator } from './motion/animator';
import { retarget, type Clip3D, type MotionSource } from './motion/retarget';
import { Avatar3DHost } from './direction/Avatar3DHost';
import { CLAUDIA_IDENTITY } from './identity/claudia';
import type { Aspetto } from './config/aspetto';

// riferimento di movimento estratto dalle clip approvate (tools/modular/estrai_movimento.py)
const MOTION = import.meta.glob<MotionSource>('./motion/data/*.json', { eager: true, import: 'default' });

export class Claudia3D {
  readonly group = new THREE.Group();
  readonly rig: Rig;
  readonly body: Body;
  readonly wardrobe: Wardrobe;
  readonly animator: Animator;
  readonly host: Avatar3DHost;
  readonly clips = new Map<string, Clip3D>();
  private last = 0;

  constructor() {
    this.group.name = 'Claudia';
    this.rig = buildRig();
    this.body = buildBody(this.rig);
    this.group.add(this.rig.root, this.body.group);
    this.wardrobe = new Wardrobe(this.rig, this.body, this.group);
    for (const src of Object.values(MOTION)) this.clips.set(src.clip, retarget(src, CLAUDIA_IDENTITY.face.restSmile));
    this.animator = new Animator(this.rig, this.body.head);
    this.host = new Avatar3DHost(this.animator, this.clips);
  }

  /** veste Claudia: ricostruisce solo gli slot cambiati; scheletro e animazione in corso non si fermano */
  apply(a: Aspetto) {
    const t0 = performance.now();
    this.wardrobe.apply(a);
    this.animator.springs = this.wardrobe.hasPonytail;
    return { ms: performance.now() - t0, slots: [...this.wardrobe.lastRebuilt] };
  }

  update(now: number) {
    const dt = this.last ? (now - this.last) / 1000 : 0;
    this.last = now;
    this.animator.update(now, dt);
    this.host.tick();
    this.group.visible = this.host.opacity > 0.01;
  }

  /** triangoli e oggetti disegnati: per tenere d'occhio il costo su telefono */
  stats() {
    let tris = 0, meshes = 0;
    this.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && m.visible) {
        meshes++;
        const g = m.geometry;
        tris += (g.index ? g.index.count : g.getAttribute('position').count) / 3;
      }
    });
    return { tris: Math.round(tris), meshes };
  }
}
