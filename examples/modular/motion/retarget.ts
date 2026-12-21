/**
 * Retargeting: dal riferimento estratto dai video (tools/modular/estrai_movimento.py) alle ossa dello scheletro.
 *
 * Principio: ogni clip approvata inizia sulla posa master, che è anche la posa di legame dello scheletro.
 * Per ogni osso si calcola la ROTAZIONE RISPETTO AL PRIMO FOTOGRAMMA della clip (non la posa assoluta):
 * così errori sistematici della stima (profondità, proporzioni del modello) si annullano, e lo stesso
 * movimento vale per qualsiasi corpo e qualsiasi vestito costruito su questo scheletro.
 *
 * Limiti dichiarati (vedi docs/modular/STUDIO.md):
 *  - la profondità (z) dei punti è stimata da una sola telecamera: si leviga e si usa con guadagno ridotto;
 *  - le dita non sono tracciate in modo affidabile: l'apertura della mano è ricavata dall'altezza del polso;
 *  - le gambe non si animano (nelle clip è ferma in piedi).
 */
import * as THREE from 'three';

export interface MotionSource {
  clip: string;
  fps: number;
  faceKeys: string[];
  poseIdx: number[];
  frames: { f?: number[]; h?: number[]; p?: number[][]; v?: number[] }[];
}

export interface Clip3D {
  name: string;
  fps: number;
  frames: number;
  duration: number;
  /** rotazione (nello spazio del personaggio) da applicare sopra la posa di riposo, per osso: n × 4 */
  bones: Record<string, Float32Array>;
  /** morph del volto, per nome ARKit: n */
  morphs: Record<string, Float32Array>;
  /** sguardo: n × 2 (imbardata, beccheggio, radianti) */
  gaze: Float32Array;
  /** apertura delle mani 0–1 (0 = rilassata come a riposo): n */
  open: { Left: Float32Array; Right: Float32Array };
}

/** guadagni per osso: 1 = il movimento misurato, < 1 = attenuato perché la stima è rumorosa */
export const GAIN = { spine: 0.85, neck: 0.4, head: 1, arm: 1, fore: 1, hand: 0.6 };

const I = { nose: 0, lSh: 11, rSh: 12, lEl: 13, rEl: 14, lWr: 15, rWr: 16, lPi: 17, rPi: 18, lIx: 19, rIx: 20, lHip: 23, rHip: 24 };

function smooth(series: THREE.Vector3[], sigma: number): THREE.Vector3[] {
  const r = Math.ceil(sigma * 3);
  const w = Array.from({ length: 2 * r + 1 }, (_, k) => Math.exp(-((k - r) ** 2) / (2 * sigma * sigma)));
  return series.map((_, i) => {
    const acc = new THREE.Vector3();
    let sw = 0;
    for (let k = -r; k <= r; k++) {
      const j = THREE.MathUtils.clamp(i + k, 0, series.length - 1);
      acc.addScaledVector(series[j], w[k + r]);
      sw += w[k + r];
    }
    return acc.multiplyScalar(1 / sw);
  });
}
function smoothScalar(s: number[], sigma: number): number[] {
  return smooth(s.map((x) => new THREE.Vector3(x, 0, 0)), sigma).map((v) => v.x);
}

/** base ortonormale da una direzione principale (y) e una secondaria (x) */
function frame(y: THREE.Vector3, x: THREE.Vector3): THREE.Quaternion {
  const Y = y.clone().normalize();
  const Z = new THREE.Vector3().crossVectors(x, Y).normalize();
  const X = new THREE.Vector3().crossVectors(Y, Z).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
}
const delta = (q0: THREE.Quaternion, qt: THREE.Quaternion) => qt.clone().multiply(q0.clone().invert());
const scaleRot = (q: THREE.Quaternion, k: number) => new THREE.Quaternion().slerp(q, k);
const ss = (a: number, b: number, x: number) => {
  const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

export function retarget(src: MotionSource, restSmile: number): Clip3D {
  const n = src.frames.length;
  // punti del corpo: MediaPipe (x destra, y giù, z verso lo schermo) → personaggio (x sua sinistra, y su, z verso chi guarda)
  const pt = (j: number) => {
    let last = new THREE.Vector3();
    const raw = src.frames.map((f) => {
      if (f.p) last = new THREE.Vector3(f.p[j][0], -f.p[j][1], -f.p[j][2]);
      return last.clone();
    });
    return smooth(raw, j >= 15 ? 2.2 : 1.4);
  };
  const P: Record<keyof typeof I, THREE.Vector3[]> = Object.fromEntries(Object.entries(I).map(([k, j]) => [k, pt(j)])) as never;
  const ref = (s: THREE.Vector3[]) => s[0].clone().add(s[1]).add(s[2]).multiplyScalar(1 / 3);
  const out: Clip3D = {
    name: src.clip, fps: src.fps, frames: n, duration: n / src.fps, bones: {}, morphs: {},
    gaze: new Float32Array(n * 2), open: { Left: new Float32Array(n), Right: new Float32Array(n) },
  };
  const put = (bone: string, i: number, q: THREE.Quaternion) => {
    const a = (out.bones[bone] ??= new Float32Array(n * 4));
    a.set([q.x, q.y, q.z, q.w], i * 4);
  };

  // busto: base dalle spalle e dal bacino
  const torso = (i: number | 'ref') => {
    const g = (s: THREE.Vector3[]) => (i === 'ref' ? ref(s) : s[i]);
    const sh = g(P.lSh).clone().add(g(P.rSh)).multiplyScalar(0.5), hip = g(P.lHip).clone().add(g(P.rHip)).multiplyScalar(0.5);
    return frame(sh.sub(hip), g(P.lSh).clone().sub(g(P.rSh)));
  };
  const t0 = torso('ref');
  // testa: matrice di rotazione del volto (stessi assi del personaggio, verificato sulla clip riposo2)
  const headQ = src.frames.map((f) => {
    if (!f.h) return null;
    const m = new THREE.Matrix4().set(f.h[0], f.h[1], f.h[2], 0, f.h[3], f.h[4], f.h[5], 0, f.h[6], f.h[7], f.h[8], 0, 0, 0, 0, 1);
    return new THREE.Quaternion().setFromRotationMatrix(m);
  });
  let lastH = headQ.find((q) => q) ?? new THREE.Quaternion();
  const headFilled = headQ.map((q) => (lastH = q ?? lastH));
  const h0 = headFilled[0].clone();

  const segs = {
    LeftArm: [P.lSh, P.lEl], LeftForeArm: [P.lEl, P.lWr], RightArm: [P.rSh, P.rEl], RightForeArm: [P.rEl, P.rWr],
  } as const;
  const wr0 = { Left: ref(P.lWr), Right: ref(P.rWr) };
  const handFrame = (side: 'Left' | 'Right', i: number | 'ref') => {
    const g = (s: THREE.Vector3[]) => (i === 'ref' ? ref(s) : s[i]);
    const [w, p, x] = side === 'Left' ? [P.lWr, P.lPi, P.lIx] : [P.rWr, P.rPi, P.rIx];
    const mid = g(p).clone().add(g(x)).multiplyScalar(0.5);
    return frame(mid.sub(g(w)), g(x).clone().sub(g(p)));
  };
  const hf0 = { Left: handFrame('Left', 'ref'), Right: handFrame('Right', 'ref') };

  for (let i = 0; i < n; i++) {
    const dT = delta(t0, torso(i));
    put('Spine', i, scaleRot(dT, GAIN.spine * 0.35));
    put('Spine1', i, scaleRot(dT, GAIN.spine * 0.7));
    put('Spine2', i, scaleRot(dT, GAIN.spine));
    // la testa misurata include già il busto: collo a metà strada
    const dH = scaleRot(delta(h0, headFilled[i]), GAIN.head);
    put('Neck', i, scaleRot(dH, GAIN.neck));
    put('Head', i, dH);
    for (const [bone, [a, b]] of Object.entries(segs)) {
      const d0 = ref(b).sub(ref(a)).normalize(), dt = b[i].clone().sub(a[i]).normalize();
      const g = bone.endsWith('ForeArm') ? GAIN.fore : GAIN.arm;
      put(bone, i, scaleRot(new THREE.Quaternion().setFromUnitVectors(d0, dt), g));
    }
    for (const side of ['Left', 'Right'] as const) {
      put(`${side}Hand`, i, scaleRot(delta(hf0[side], handFrame(side, i)), GAIN.hand));
      const lift = (side === 'Left' ? P.lWr : P.rWr)[i].y - wr0[side].y;
      out.open[side][i] = ss(0.05, 0.16, lift);
    }
  }

  // volto
  const key = (k: string) => src.faceKeys.indexOf(k);
  const series = (k: string) => {
    const j = key(k);
    let last = 0;
    return smoothScalar(src.frames.map((f) => (last = f.f ? f.f[j] : last)), 0.8);
  };
  const v0 = (s: number[]) => (s[0] + s[1] + s[2]) / 3;
  const pct = (s: number[], p: number) => [...s].sort((a, b) => a - b)[Math.floor(p * (s.length - 1))];
  for (const side of ['Left', 'Right']) {
    const blink = series('eyeBlink' + side);
    const base = pct(blink, 0.3) + 0.05;
    out.morphs['eyeBlink' + side] = Float32Array.from(blink, (x) => ss(base, Math.max(base + 0.25, 0.72), x));
    const smile = series('mouthSmile' + side);
    out.morphs['mouthSmile' + side] = Float32Array.from(smile, (x) => THREE.MathUtils.clamp(restSmile + (x - v0(smile)) * 1.4, 0, 1));
  }
  const rel = (k: string, gain: number, target = k) => {
    const s = series(k), b = v0(s);
    out.morphs[target] = Float32Array.from(s, (x) => THREE.MathUtils.clamp((x - b) * gain, 0, 1));
  };
  rel('browInnerUp', 1.6);
  rel('browOuterUpLeft', 1.4);
  rel('browOuterUpRight', 1.4);
  rel('browDownLeft', 1.2);
  rel('browDownRight', 1.2);
  rel('cheekSquintLeft', 1.2);
  rel('cheekSquintRight', 1.2);
  rel('eyeSquintLeft', 1);
  rel('eyeSquintRight', 1);
  rel('eyeWideLeft', 1.2);
  rel('eyeWideRight', 1.2);
  rel('mouthFrownLeft', 1);
  rel('mouthFrownRight', 1);
  rel('mouthPucker', 0.8);
  rel('mouthFunnel', 0.8);
  rel('mouthPressLeft', 0.8);
  rel('mouthPressRight', 0.8);
  out.morphs.jawOpen = Float32Array.from(series('jawOpen'), (x) => THREE.MathUtils.clamp(x * 0.9, 0, 0.6));
  const look = (k: string) => series(k);
  const [oL, iL, oR, iR, uL, uR, dL, dR] = ['eyeLookOutLeft', 'eyeLookInLeft', 'eyeLookOutRight', 'eyeLookInRight', 'eyeLookUpLeft', 'eyeLookUpRight', 'eyeLookDownLeft', 'eyeLookDownRight'].map(look);
  const yaw = oL.map((_, i) => 0.45 * ((oL[i] - iL[i] + iR[i] - oR[i]) / 2));
  const pitch = oL.map((_, i) => 0.35 * ((uL[i] + uR[i] - dL[i] - dR[i]) / 2));
  const y0 = v0(yaw), p0 = v0(pitch);
  for (let i = 0; i < n; i++) out.gaze.set([yaw[i] - y0, pitch[i] - p0], i * 2);
  return out;
}

/** campiona una clip al tempo t (s), con interpolazione tra i fotogrammi */
export function sampleBone(c: Clip3D, bone: string, t: number, outQ: THREE.Quaternion): boolean {
  const a = c.bones[bone];
  if (!a) return false;
  const f = THREE.MathUtils.clamp(t * c.fps, 0, c.frames - 1);
  const i = Math.floor(f), j = Math.min(i + 1, c.frames - 1), k = f - i;
  const qa = new THREE.Quaternion(a[i * 4], a[i * 4 + 1], a[i * 4 + 2], a[i * 4 + 3]);
  const qb = new THREE.Quaternion(a[j * 4], a[j * 4 + 1], a[j * 4 + 2], a[j * 4 + 3]);
  outQ.copy(qa).slerp(qb, k);
  return true;
}
export function sampleScalar(arr: Float32Array, c: Clip3D, t: number, stride = 1, off = 0): number {
  const f = THREE.MathUtils.clamp(t * c.fps, 0, c.frames - 1);
  const i = Math.floor(f), j = Math.min(i + 1, c.frames - 1), k = f - i;
  return arr[i * stride + off] * (1 - k) + arr[j * stride + off] * k;
}
