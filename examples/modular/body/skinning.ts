/**
 * Strumenti di costruzione condivisi da corpo e guardaroba.
 *
 *  - `tube`: superficie a sezione ellittica lungo un percorso (busto, maniche, gambe, coda…);
 *  - `autoSkin`: pesi di skinning per prossimità ai segmenti delle ossa indicate (al massimo 4 per vertice);
 *  - `skinned`: crea la SkinnedMesh legata allo scheletro comune (stesse ossa per corpo, vestiti e capelli);
 *  - `attach`: aggancia un oggetto rigido a un osso (orecchini, orologio, anello, occhiali).
 *
 * Ogni capo usa lo STESSO scheletro e la stessa regola di pesi: per questo le animazioni valgono per tutti
 * i capi senza essere rifatte, e un capo segue il corpo senza attraversarlo (stessa deformazione + margine).
 */
import * as THREE from 'three';
import type { Rig } from '../rig/skeleton';

export type Profile = (t: number) => number;
export interface TubeOpts {
  points: THREE.Vector3[];
  rx: Profile;
  rz?: Profile;
  /** spostamento del centro della sezione, in funzione di t (es. pancia/seno, schiena) */
  shift?: (t: number) => THREE.Vector3;
  /** direzione che orienta l'asse "profondità" dell'ellisse (default: avanti, +Z) */
  front?: THREE.Vector3;
  rings?: number;
  radial?: number;
  capStart?: boolean;
  capEnd?: boolean;
  /** deformazione libera della sezione: (angolo, t) → moltiplicatore del raggio */
  section?: (a: number, t: number) => number;
}

export function tube(o: TubeOpts): THREE.BufferGeometry {
  const rings = o.rings ?? 32, radial = o.radial ?? 32;
  const curve = new THREE.CatmullRomCurve3(o.points, false, 'centripetal');
  const front = (o.front ?? new THREE.Vector3(0, 0, 1)).clone().normalize();
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    const c = curve.getPointAt(t);
    const T = curve.getTangentAt(t).normalize();
    let Z = front.clone().sub(T.clone().multiplyScalar(front.dot(T)));
    if (Z.lengthSq() < 1e-6) Z = new THREE.Vector3(0, 0, 1);
    Z.normalize();
    const X = new THREE.Vector3().crossVectors(T, Z).normalize();
    if (o.shift) c.add(o.shift(t));
    const rx = o.rx(t), rz = (o.rz ?? o.rx)(t);
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      const k = o.section ? o.section(a, t) : 1;
      const p = c.clone().addScaledVector(X, Math.cos(a) * rx * k).addScaledVector(Z, Math.sin(a) * rz * k);
      pos.push(p.x, p.y, p.z);
      uv.push(j / radial, t);
    }
  }
  const row = radial + 1;
  for (let i = 0; i < rings; i++)
    for (let j = 0; j < radial; j++) {
      const a = i * row + j, b = a + row;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  const cap = (ring: number, flip: boolean) => {
    const c = curve.getPointAt(ring / rings);
    if (o.shift) c.add(o.shift(ring / rings));
    const ci = pos.length / 3;
    pos.push(c.x, c.y, c.z);
    uv.push(0.5, ring / rings);
    for (let j = 0; j < radial; j++) {
      const a = ring * row + j;
      if (flip) idx.push(ci, a + 1, a);
      else idx.push(ci, a, a + 1);
    }
  };
  if (o.capStart) cap(0, false);
  if (o.capEnd) cap(rings, true);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Profilo per punti di controllo [t, valore], interpolato in modo morbido. */
export function profile(...pts: [number, number][]): Profile {
  return (t) => {
    if (t <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) {
      if (t <= pts[i][0]) {
        const [t0, v0] = pts[i - 1], [t1, v1] = pts[i];
        const k = (t - t0) / (t1 - t0);
        const s = k * k * (3 - 2 * k);
        return v0 + (v1 - v0) * s;
      }
    }
    return pts[pts.length - 1][1];
  };
}

/** segmento di un osso: dalla sua posizione a quella del primo figlio (o un piccolo tratto lungo il suo asse) */
function segmentOf(rig: Rig, name: string): [THREE.Vector3, THREE.Vector3] {
  const b = rig.bone(name);
  const a = rig.rest.get(name)!;
  const child = b.children.find((c) => (c as THREE.Bone).isBone && !/Eye|Jaw|Hair|Shoulder|UpLeg|Thumb|Index|Ring|Pinky/.test(c.name));
  if (child && rig.rest.get(child.name)) return [a, rig.rest.get(child.name)!];
  const q = new THREE.Quaternion();
  rig.restWorld.get(name)!.decompose(new THREE.Vector3(), q, new THREE.Vector3());
  const dir = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
  return [a, a.clone().addScaledVector(dir, 0.06)];
}

const tmp = new THREE.Vector3();
function distToSegment(p: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3) {
  const ab = tmp.copy(b).sub(a);
  const t = THREE.MathUtils.clamp(p.clone().sub(a).dot(ab) / Math.max(ab.lengthSq(), 1e-9), 0, 1);
  return p.distanceTo(a.clone().addScaledVector(ab, t));
}

/**
 * Pesi per prossimità ai segmenti delle ossa candidate: w = 1/d^k, i 4 più forti, normalizzati.
 * `sharp` alto = più rigido (meno «gomma» alle articolazioni).
 */
export function autoSkin(g: THREE.BufferGeometry, rig: Rig, candidates: string[], sharp = 6) {
  const segs = candidates.map((n) => ({ i: rig.skeleton.bones.indexOf(rig.bone(n)), s: segmentOf(rig, n) }));
  const P = g.getAttribute('position');
  const si: number[] = [], sw: number[] = [];
  const p = new THREE.Vector3();
  for (let v = 0; v < P.count; v++) {
    p.fromBufferAttribute(P, v);
    const w = segs.map((s) => ({ i: s.i, w: 1 / Math.pow(distToSegment(p, s.s[0], s.s[1]) + 0.004, sharp) }));
    w.sort((a, b) => b.w - a.w);
    const top = w.slice(0, 4);
    while (top.length < 4) top.push({ i: 0, w: 0 });
    const sum = top.reduce((s, x) => s + x.w, 0) || 1;
    for (const x of top) {
      si.push(x.i);
      sw.push(x.w / sum);
    }
  }
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  return g;
}

/** tutti i vertici su un solo osso */
export function rigidSkin(g: THREE.BufferGeometry, rig: Rig, bone: string) {
  const i = rig.skeleton.bones.indexOf(rig.bone(bone));
  const n = g.getAttribute('position').count;
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Array(n * 4).fill(0).map((_, k) => (k % 4 === 0 ? i : 0)), 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(new Array(n * 4).fill(0).map((_, k) => (k % 4 === 0 ? 1 : 0)), 4));
  return g;
}

export function skinned(g: THREE.BufferGeometry, mat: THREE.Material, rig: Rig, name: string): THREE.SkinnedMesh {
  const m = new THREE.SkinnedMesh(g, mat);
  m.name = name;
  m.bind(rig.skeleton, new THREE.Matrix4());
  m.frustumCulled = false;
  return m;
}

/** Aggancia un oggetto, costruito in coordinate di riposo assolute, a un osso (resta rigido rispetto all'osso). */
export function attach(rig: Rig, bone: string, obj: THREE.Object3D) {
  const b = rig.bone(bone);
  const inv = rig.restWorld.get(bone)!.clone().invert();
  obj.applyMatrix4(inv);
  b.add(obj);
  return obj;
}
