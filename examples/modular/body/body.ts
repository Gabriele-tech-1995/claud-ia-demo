/**
 * Corpo del manichino: solo le parti che possono restare scoperte (collo e scollo, braccia, mani, gambe).
 * Il busto è sempre coperto da un capo. Tutto è legato allo scheletro comune.
 */
import * as THREE from 'three';
import { CLAUDIA_IDENTITY as ID } from '../identity/claudia';
import { FACE_MORPHS } from '../rig/contract';
import { FINGER_LAYOUT, type Rig } from '../rig/skeleton';
import { buildHead, type Head } from './head';
import { autoSkin, profile, skinned, tube, attach } from './skinning';

export interface Body {
  group: THREE.Group;
  head: Head;
  skin: THREE.MeshStandardMaterial;
  /** parti del corpo che un capo può nascondere */
  parts: Record<'braccia' | 'gambe' | 'scollo', THREE.Object3D[]>;
}

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export function buildBody(rig: Rig): Body {
  const group = new THREE.Group();
  group.name = 'corpo';
  const head = buildHead(rig, FACE_MORPHS);
  const skin = new THREE.MeshStandardMaterial({ color: ID.colors.skin, roughness: 0.62 });
  group.add(head.mesh);
  const parts: Body['parts'] = { braccia: [], gambe: [], scollo: [] };

  // collo e scollo (si allarga verso il petto, sotto i capi)
  const neck = tube({
    points: [v(0, 1.3, 0.0), v(0, 1.4, -0.012), v(0, 1.47, -0.02), v(0, 1.56, -0.02)],
    rx: profile([0, 0.12], [0.3, 0.075], [0.5, 0.053], [1, 0.05]),
    rz: profile([0, 0.085], [0.3, 0.06], [0.5, 0.047], [1, 0.045]),
    rings: 24, radial: 32,
  });
  autoSkin(neck, rig, ['Spine1', 'Spine2', 'Neck', 'Head'], 4);
  const neckMesh = skinned(neck, skin, rig, 'collo');
  group.add(neckMesh);
  parts.scollo.push(neckMesh);

  // orecchie
  for (const s of [1, -1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), skin);
    ear.scale.set(0.009, 0.027, 0.016);
    ear.position.set(0.069 * s, 1.594, -0.012);
    ear.rotation.y = 0.25 * s;
    attach(rig, 'Head', ear);
  }

  for (const side of ['Left', 'Right'] as const) {
    // braccia
    const pts = [`${side}Shoulder`, `${side}Arm`, `${side}ForeArm`, `${side}Hand`].map((n) => rig.rest.get(n)!.clone());
    pts[0].lerp(pts[1], 0.5);
    const arm = tube({ points: pts, rx: profile([0, 0.036], [0.35, 0.031], [0.6, 0.026], [1, 0.021]), rings: 40, radial: 20, capEnd: true });
    autoSkin(arm, rig, [`${side}Shoulder`, `${side}Arm`, `${side}ForeArm`, `${side}Hand`]);
    const armMesh = skinned(arm, skin, rig, `braccio-${side}`);
    group.add(armMesh);
    parts.braccia.push(armMesh);

    // mani: palmo rigido sull'osso della mano, dita a segmenti rigidi (nessuna deformazione alle nocche)
    const hand = new THREE.Group();
    const palm = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.045, 6, 16), skin);
    palm.scale.set(1, 1, 0.38);
    palm.position.set(0, 0.048, 0);
    hand.add(palm);
    const wrist = new THREE.Mesh(new THREE.SphereGeometry(0.024, 16, 12), skin);
    wrist.scale.set(1, 1, 0.75);
    hand.add(wrist);
    rig.bone(`${side}Hand`).add(hand);
    const nails = new THREE.MeshStandardMaterial({ color: ID.colors.nails, roughness: 0.3 });
    for (const f of Object.keys(FINGER_LAYOUT)) {
      const lay = FINGER_LAYOUT[f];
      const r0 = f === 'Thumb' ? 0.0098 : f === 'Pinky' ? 0.0068 : 0.0082;
      for (let k = 0; k < 3; k++) {
        const len = lay.seg[k];
        const r = r0 * (1 - 0.08 * k);
        const seg = new THREE.Mesh(new THREE.CapsuleGeometry(r, Math.max(len - r, 0.002), 4, 10), skin);
        seg.position.y = len / 2;
        rig.bone(`${side}Hand${f}${k + 1}`).add(seg);
        if (k === 2) {
          const nail = new THREE.Mesh(new THREE.SphereGeometry(r * 0.85, 10, 8), nails);
          nail.scale.set(1, 1.3, 0.35);
          nail.position.set(0, len * 0.62, r * 0.72);
          rig.bone(`${side}Hand${f}${k + 1}`).add(nail);
        }
      }
    }

    // gambe (si vedono con la gonna)
    const lp = [`${side}UpLeg`, `${side}Leg`, `${side}Foot`].map((n) => rig.rest.get(n)!.clone());
    const leg = tube({ points: lp, rx: profile([0, 0.072], [0.45, 0.05], [0.52, 0.044], [0.75, 0.046], [1, 0.03]), rings: 40, radial: 24 });
    autoSkin(leg, rig, ['Hips', `${side}UpLeg`, `${side}Leg`, `${side}Foot`]);
    const legMesh = skinned(leg, skin, rig, `gamba-${side}`);
    group.add(legMesh);
    parts.gambe.push(legMesh);
  }
  return { group, head, skin, parts };
}
