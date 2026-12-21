/**
 * Scheletro del manichino procedurale, nella posa di riposo del master (bind pose):
 * braccia lungo i fianchi, avambracci in avanti, mani unite davanti all'addome (la sinistra, con l'orologio, sopra).
 * Coordinate in metri, piedi a y = 0, personaggio rivolto verso +Z; la sinistra di Claudia è +X.
 */
import * as THREE from 'three';
import { FINGERS, type BoneName } from './contract';

type V = [number, number, number];
interface JointDef { name: BoneName; parent: BoneName | null; at: V }

const L = (x: number) => x; // sinistra di Claudia = +X
const R = (x: number) => -x;

/** posizioni assolute delle articolazioni (m) */
function joints(): JointDef[] {
  const j: JointDef[] = [
    { name: 'Hips', parent: null, at: [0, 0.99, 0] },
    { name: 'Spine', parent: 'Hips', at: [0, 1.09, -0.005] },
    { name: 'Spine1', parent: 'Spine', at: [0, 1.2, -0.01] },
    { name: 'Spine2', parent: 'Spine1', at: [0, 1.32, -0.012] },
    { name: 'Neck', parent: 'Spine2', at: [0, 1.445, -0.02] },
    { name: 'Head', parent: 'Neck', at: [0, 1.53, -0.005] },
    { name: 'HeadTop', parent: 'Head', at: [0, 1.7, -0.005] },
    { name: 'Jaw', parent: 'Head', at: [0, 1.545, 0.0] },
    { name: 'LeftEye', parent: 'Head', at: [L(0.031), 1.6, 0.07] },
    { name: 'RightEye', parent: 'Head', at: [R(0.031), 1.6, 0.07] },
  ];
  for (const [side, s] of [['Left', L], ['Right', R]] as const) {
    j.push(
      { name: `${side}Shoulder`, parent: 'Spine2', at: [s(0.035), 1.415, -0.015] },
      { name: `${side}Arm`, parent: `${side}Shoulder`, at: [s(0.165), 1.4, -0.025] },
      { name: `${side}ForeArm`, parent: `${side}Arm`, at: [s(0.183), 1.14, -0.035] },
      // polsi davanti all'addome: la mano sinistra un po' più avanti e più in alto (sta sopra la destra)
      { name: `${side}Hand`, parent: `${side}ForeArm`, at: side === 'Left' ? [0.075, 1.0, 0.15] : [-0.085, 0.985, 0.135] },
      { name: `${side}UpLeg`, parent: 'Hips', at: [s(0.088), 0.95, 0] },
      { name: `${side}Leg`, parent: `${side}UpLeg`, at: [s(0.098), 0.52, 0.012] },
      { name: `${side}Foot`, parent: `${side}Leg`, at: [s(0.104), 0.085, -0.01] },
    );
  }
  return j;
}

/**
 * Dita: nel sistema locale della mano (asse +Y lungo la mano verso le dita, +Z dorso, +X verso il pollice per la destra).
 * Restituite come offset relativi all'osso precedente; le mani a riposo sono semiaperte e rilassate.
 */
const FINGER_LAYOUT: Record<string, { base: V; seg: number[] }> = {
  Thumb: { base: [0.022, 0.018, 0.008], seg: [0.034, 0.03, 0.026] },
  Index: { base: [0.019, 0.088, 0], seg: [0.04, 0.025, 0.021] },
  Middle: { base: [0.004, 0.092, 0], seg: [0.044, 0.028, 0.022] },
  Ring: { base: [-0.011, 0.088, 0], seg: [0.041, 0.026, 0.021] },
  Pinky: { base: [-0.024, 0.08, 0], seg: [0.032, 0.02, 0.018] },
};
export { FINGER_LAYOUT };

export interface Rig {
  root: THREE.Bone;
  bones: Map<string, THREE.Bone>;
  skeleton: THREE.Skeleton;
  /** posizione assoluta di riposo di ogni osso (per costruire le geometrie) */
  rest: Map<string, THREE.Vector3>;
  /** matrice assoluta di riposo di ogni osso (per agganciare capi e accessori anche mentre lei si muove) */
  restWorld: Map<string, THREE.Matrix4>;
  bone(name: string): THREE.Bone;
}

/** Orienta un osso con l'asse +Y verso il figlio e +Z il più possibile verso `hint` (convenzione Mixamo-like). */
function basis(dir: THREE.Vector3, hint: THREE.Vector3): THREE.Quaternion {
  const y = dir.clone().normalize();
  let z = hint.clone().sub(y.clone().multiplyScalar(hint.dot(y)));
  if (z.lengthSq() < 1e-6) z = new THREE.Vector3(0, 0, 1).sub(y.clone().multiplyScalar(y.z));
  z.normalize();
  const x = new THREE.Vector3().crossVectors(y, z).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}

export function buildRig(): Rig {
  const defs = joints();
  const child: Record<string, string> = {
    Hips: 'Spine', Spine: 'Spine1', Spine1: 'Spine2', Spine2: 'Neck', Neck: 'Head', Head: 'HeadTop',
    LeftShoulder: 'LeftArm', LeftArm: 'LeftForeArm', LeftForeArm: 'LeftHand',
    RightShoulder: 'RightArm', RightArm: 'RightForeArm', RightForeArm: 'RightHand',
    LeftUpLeg: 'LeftLeg', LeftLeg: 'LeftFoot', RightUpLeg: 'RightLeg', RightLeg: 'RightFoot',
  };
  const at = new Map<string, THREE.Vector3>(defs.map((d) => [d.name, new THREE.Vector3(...d.at)]));
  const worldQ = new Map<string, THREE.Quaternion>();
  const fwd = new THREE.Vector3(0, 0, 1);
  for (const d of defs) {
    const c = child[d.name];
    if (c) worldQ.set(d.name, basis(at.get(c)!.clone().sub(at.get(d.name)!), fwd));
    else if (d.name.endsWith('Foot')) worldQ.set(d.name, basis(new THREE.Vector3(0, -0.4, 1), new THREE.Vector3(0, 1, 0)));
    else if (d.name.endsWith('Hand')) {
      // mano: prosegue l'avambraccio, dorso verso l'esterno-alto; le due mani si sovrappongono davanti al corpo
      const side = d.name.startsWith('Left') ? 1 : -1;
      const fore = at.get(d.name)!.clone().sub(at.get(d.name.replace('Hand', 'ForeArm'))!).normalize();
      const dir = fore.clone().add(new THREE.Vector3(-side * 0.55, -0.35, 0.05)).normalize();
      worldQ.set(d.name, basis(dir, new THREE.Vector3(side * 0.2, 0.6, 0.75)));
    } else worldQ.set(d.name, worldQ.get(d.parent ?? 'Hips')?.clone() ?? new THREE.Quaternion());
  }
  // le dita: ossa figlie della mano
  for (const side of ['Left', 'Right'] as const) {
    const hand = `${side}Hand`;
    const hq = worldQ.get(hand)!, hp = at.get(hand)!;
    const mir = side === 'Left' ? -1 : 1; // il pollice sta dalla parte interna
    for (const f of FINGERS) {
      const lay = FINGER_LAYOUT[f];
      let prev = hand;
      let pos = hp.clone().add(new THREE.Vector3(lay.base[0] * mir, lay.base[1], lay.base[2]).applyQuaternion(hq));
      // dita leggermente piegate a riposo (curl crescente), pollice verso l'interno
      let q = hq.clone();
      if (f === 'Thumb') q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.25, 0, mir * 0.65)));
      for (let k = 0; k < 3; k++) {
        const name = `${hand}${f}${k + 1}`;
        defs.push({ name: name as BoneName, parent: prev as BoneName, at: [pos.x, pos.y, pos.z] });
        at.set(name, pos.clone());
        const curl = f === 'Thumb' ? 0.15 : 0.32 + 0.12 * k;
        q = q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -curl)); // verso il palmo (-Z)
        worldQ.set(name, q.clone());
        pos = pos.clone().add(new THREE.Vector3(0, lay.seg[k], 0).applyQuaternion(q));
        prev = name;
      }
    }
  }
  // capelli: catena per la coda (molla secondaria), sotto la testa
  const hairPts: V[] = [[0, 1.6, -0.1], [0, 1.53, -0.115], [0, 1.45, -0.115], [0, 1.37, -0.105]];
  hairPts.forEach((p, i) => {
    const name = `Hair${i}` as BoneName;
    defs.push({ name, parent: (i === 0 ? 'Head' : `Hair${i - 1}`) as BoneName, at: p });
    at.set(name, new THREE.Vector3(...p));
    const nxt = hairPts[Math.min(i + 1, hairPts.length - 1)];
    const dir = i < hairPts.length - 1 ? new THREE.Vector3(...nxt).sub(new THREE.Vector3(...p)) : new THREE.Vector3(0, -1, 0.05);
    worldQ.set(name, basis(dir, new THREE.Vector3(0, 0, -1)));
  });

  const bones = new Map<string, THREE.Bone>();
  for (const d of defs) {
    const b = new THREE.Bone();
    b.name = d.name;
    bones.set(d.name, b);
  }
  for (const d of defs) {
    const b = bones.get(d.name)!;
    const wq = worldQ.get(d.name)!;
    if (d.parent) {
      const p = bones.get(d.parent)!;
      p.add(b);
      const pq = worldQ.get(d.parent)!;
      const pp = at.get(d.parent)!;
      b.position.copy(at.get(d.name)!.clone().sub(pp).applyQuaternion(pq.clone().invert()));
      b.quaternion.copy(pq.clone().invert().multiply(wq));
    } else {
      b.position.copy(at.get(d.name)!);
      b.quaternion.copy(wq);
    }
  }
  const root = bones.get('Hips')!;
  root.updateMatrixWorld(true);
  const list = [...bones.values()];
  const skeleton = new THREE.Skeleton(list);
  const restWorld = new Map(list.map((b) => [b.name, b.matrixWorld.clone()]));
  return {
    root, bones, skeleton, rest: at, restWorld,
    bone(name: string) {
      const b = bones.get(name);
      if (!b) throw new Error('osso mancante: ' + name);
      return b;
    },
  };
}
