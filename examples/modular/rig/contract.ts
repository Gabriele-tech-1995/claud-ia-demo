/**
 * Contratto dello scheletro e del volto: l'unica cosa che animazioni, guardaroba e regia sanno del personaggio.
 *
 * Qualsiasi modello 3D (il manichino procedurale di questo prototipo, un personaggio Character Creator,
 * un MetaHuman esportato, un modello fatto a mano in Blender) è compatibile se:
 *  - ha le ossa con questi nomi (convenzione Mixamo, la più diffusa negli strumenti di retargeting);
 *  - ha i morph target del volto con i nomi ARKit (gli stessi che produce MediaPipe e che usano i labiali);
 *  - è in metri, con l'asse Y in alto e il personaggio rivolto verso +Z;
 *  - la posa di legame (bind pose) è la posa di riposo del master approvato: braccia lungo i fianchi, mani unite davanti.
 * Le animazioni sono salvate come differenze dalla posa di riposo, quindi valgono per proporzioni diverse.
 */

export const BONES = [
  'Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'HeadTop',
  'LeftEye', 'RightEye', 'Jaw',
  'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand',
  'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand',
  'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot',
] as const;
export type BoneName = (typeof BONES)[number] | `${'Left' | 'Right'}Hand${Finger}${1 | 2 | 3}` | `Hair${number}`;
export type Finger = 'Thumb' | 'Index' | 'Middle' | 'Ring' | 'Pinky';
export const FINGERS: Finger[] = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'];

/** Morph target del volto (sottoinsieme ARKit usato dalle animazioni e, in futuro, dal labiale). */
export const FACE_MORPHS = [
  'eyeBlinkLeft', 'eyeBlinkRight', 'eyeSquintLeft', 'eyeSquintRight', 'eyeWideLeft', 'eyeWideRight',
  'browInnerUp', 'browOuterUpLeft', 'browOuterUpRight', 'browDownLeft', 'browDownRight',
  'mouthSmileLeft', 'mouthSmileRight', 'jawOpen', 'mouthFunnel', 'mouthPucker',
  'mouthFrownLeft', 'mouthFrownRight', 'mouthPressLeft', 'mouthPressRight', 'cheekSquintLeft', 'cheekSquintRight',
] as const;
export type FaceMorph = (typeof FACE_MORPHS)[number];

/** Visemi per il futuro labiale: ogni visema è una combinazione dei morph ARKit sopra (nessun morph in più). */
export const VISEMES: Record<string, Partial<Record<FaceMorph, number>>> = {
  sil: {},
  PP: { mouthPressLeft: 0.6, mouthPressRight: 0.6 },
  FF: { jawOpen: 0.08, mouthPressLeft: 0.3, mouthPressRight: 0.3 },
  aa: { jawOpen: 0.55 },
  E: { jawOpen: 0.3, mouthSmileLeft: 0.35, mouthSmileRight: 0.35 },
  I: { jawOpen: 0.18, mouthSmileLeft: 0.45, mouthSmileRight: 0.45 },
  O: { jawOpen: 0.35, mouthFunnel: 0.6 },
  U: { jawOpen: 0.15, mouthPucker: 0.8 },
};

/** Verifica che un modello rispetti il contratto: elenca ciò che manca (vuoto = compatibile). */
export function checkContract(boneNames: Iterable<string>, morphNames: Iterable<string>): string[] {
  const b = new Set(boneNames), m = new Set(morphNames), missing: string[] = [];
  for (const n of BONES) if (n !== 'HeadTop' && !b.has(n)) missing.push('osso ' + n);
  for (const n of FACE_MORPHS) if (!m.has(n)) missing.push('morph ' + n);
  return missing;
}
