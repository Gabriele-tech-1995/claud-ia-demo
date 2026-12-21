/** Accessori rigidi agganciati alle ossa: orecchini (testa), orologio (avambraccio sinistro), anello, occhiali. */
import * as THREE from 'three';
import { HEAD, headShape } from '../body/head';
import type { Rig } from '../rig/skeleton';
import { attach } from '../body/skinning';
import { metalMaterial } from './fabric';

export type Earrings = 'cerchi-oro' | 'perle' | 'nessuno';
export type Watch = 'acciaio' | 'oro' | 'nessuno';
export type Ring = 'fede-oro' | 'nessuno';
export type Glasses = 'nessuno' | 'sottili';

export function earrings(rig: Rig, kind: Earrings): THREE.Object3D[] {
  if (kind === 'nessuno') return [];
  const out: THREE.Object3D[] = [];
  for (const s of [1, -1]) {
    const lobe = new THREE.Vector3(0.071 * s, 1.569, -0.006);
    let m: THREE.Object3D;
    if (kind === 'cerchi-oro') {
      m = new THREE.Mesh(new THREE.TorusGeometry(0.0095, 0.0018, 10, 36), metalMaterial('oro'));
      m.position.copy(lobe).add(new THREE.Vector3(0.002 * s, -0.009, 0.0));
      m.rotation.y = Math.PI / 2 - 0.25 * s;
    } else {
      m = new THREE.Mesh(new THREE.SphereGeometry(0.0048, 20, 14), metalMaterial('perla'));
      m.position.copy(lobe).add(new THREE.Vector3(0.002 * s, -0.003, 0.002));
    }
    out.push(attach(rig, 'Head', m));
  }
  return out;
}

/** orologio sul polso sinistro, quadrante sul dorso (come nel master) */
export function watch(rig: Rig, kind: Watch): THREE.Object3D[] {
  if (kind === 'nessuno') return [];
  const fore = rig.rest.get('LeftForeArm')!, hand = rig.rest.get('LeftHand')!;
  const axis = hand.clone().sub(fore).normalize();
  const at = hand.clone().addScaledVector(axis, -0.032);
  const grp = new THREE.Group();
  const metal = metalMaterial(kind === 'oro' ? 'oro' : 'acciaio');
  const bracelet = new THREE.Mesh(new THREE.TorusGeometry(0.027, 0.0045, 8, 32), metal);
  bracelet.scale.set(1, 0.8, 1.6);
  grp.add(bracelet);
  // quadrante verso il dorso della mano
  const hq = new THREE.Quaternion();
  rig.restWorld.get('LeftHand')!.decompose(new THREE.Vector3(), hq, new THREE.Vector3());
  const dorsum = new THREE.Vector3(0, 0, 1).applyQuaternion(hq);
  const caseM = new THREE.Mesh(new THREE.CylinderGeometry(0.0145, 0.0145, 0.007, 32), metal);
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.012, 32), new THREE.MeshPhysicalMaterial({ color: '#eef0f2', roughness: 0.15, clearcoat: 1 }));
  const dial = new THREE.Group();
  face.position.y = 0.0036;
  face.rotation.x = -Math.PI / 2;
  dial.add(caseM, face);
  // il gruppo è orientato con l'asse dell'anello lungo l'avambraccio
  grp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), axis);
  grp.position.copy(at);
  const local = dorsum.clone().sub(axis.clone().multiplyScalar(dorsum.dot(axis))).normalize();
  dial.position.copy(at).addScaledVector(local, 0.024);
  dial.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), local);
  return [attach(rig, 'LeftForeArm', grp), attach(rig, 'LeftForeArm', dial)];
}

export function ring(rig: Rig, kind: Ring): THREE.Object3D[] {
  if (kind === 'nessuno') return [];
  const m = new THREE.Mesh(new THREE.TorusGeometry(0.0088, 0.0016, 8, 28), metalMaterial('oro'));
  m.rotation.x = Math.PI / 2;
  m.position.y = 0.012;
  rig.bone('LeftHandRing1').add(m);
  return [m];
}

export function glasses(rig: Rig, kind: Glasses): THREE.Object3D[] {
  if (kind === 'nessuno') return [];
  const mat = metalMaterial('oro');
  const grp = new THREE.Group();
  const eyeY = HEAD.c.y + 0.04 * HEAD.b;
  const zf = headShape(new THREE.Vector3(0, 0.04, 1).normalize()).z + 0.016;
  for (const s of [1, -1]) {
    const lens = new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.0011, 8, 40), mat);
    lens.scale.set(1.15, 0.85, 1);
    lens.position.set(0.032 * s, eyeY - 0.002, zf - 0.006);
    grp.add(lens);
    const temple = new THREE.Mesh(new THREE.CylinderGeometry(0.0009, 0.0009, 0.1, 6), mat);
    temple.rotation.x = Math.PI / 2;
    temple.position.set(0.069 * s, eyeY + 0.002, zf - 0.06);
    grp.add(temple);
  }
  const bridge = new THREE.Mesh(new THREE.TorusGeometry(0.008, 0.001, 6, 16, Math.PI), mat);
  bridge.position.set(0, eyeY + 0.002, zf - 0.004);
  grp.add(bridge);
  return [attach(rig, 'Head', grp)];
}
