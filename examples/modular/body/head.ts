/**
 * Testa procedurale di Claudia con rig facciale a morph target (nomi ARKit, vedi rig/contract.ts).
 *
 * È un SEGNAPOSTO TECNICO: dimostra rig facciale, sguardo, palpebre e sorriso guidati dalle animazioni
 * estratte dai video approvati. Non è la scultura fedele del volto: quella va prodotta con gli strumenti
 * descritti in docs/modular/STUDIO.md e si sostituisce a questo file senza toccare il resto (stesso contratto).
 */
import * as THREE from 'three';
import { CLAUDIA_IDENTITY as ID } from '../identity/claudia';
import type { FaceMorph } from '../rig/contract';
import type { Rig } from '../rig/skeleton';
import { attach, rigidSkin, skinned } from './skinning';

const ss = (a: number, b: number, x: number) => {
  const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const g2 = (x: number, y: number, x0: number, y0: number, sx: number, sy: number) =>
  Math.exp(-((x - x0) ** 2 / (sx * sx) + (y - y0) ** 2 / (sy * sy)));

/** centro e semiassi della testa (m) */
export const HEAD = {
  c: new THREE.Vector3(0, 1.597, -0.008),
  a: ID.face.head.w / 2,
  b: ID.face.head.h / 2,
  cz: ID.face.head.d / 2,
};
// la linea della bocca cade esattamente tra due anelli della sfera (128 segmenti): così si apre senza strappi
const SEG = 128;
const MOUTH_ROW = 85; // anelli 0..SEG dal vertice; tra 84 e 85
const Y_UP_LIP = Math.cos(((MOUTH_ROW - 1) / SEG) * Math.PI);
const Y_LOW_LIP = Math.cos((MOUTH_ROW / SEG) * Math.PI);
const Y_MOUTH = (Y_UP_LIP + Y_LOW_LIP) / 2;

/** forma della testa: da direzione unitaria a posizione assoluta */
export function headShape(n: THREE.Vector3): THREE.Vector3 {
  const { a, b, cz } = HEAD;
  let px = n.x * a, py = n.y * b, pz = n.z * cz;
  if (n.y < 0) {
    const k = ss(0, -1, n.y);
    // mandibola: si stringe solo nella parte bassa, mento arrotondato
    px *= 1 - 0.13 * Math.pow(k, 1.5) - 0.08 * Math.pow(k, 4);
    pz *= 1 - 0.06 * k;
    py = py * (1 - 0.06 * k) - ID.face.chinDrop * k;
  }
  if (n.z < 0) pz *= 1.06;
  const x = n.x, y = n.y;
  const front = ss(0.25, 0.7, n.z);
  let dz = 0;
  // naso: dorso che si allarga verso la punta, punta, ali
  const down = THREE.MathUtils.clamp((0.1 - y) / 0.42, 0, 1);
  dz += (0.006 + 0.008 * down) * Math.exp(-(x * x) / (0.045 + 0.05 * down) ** 2) * ss(0.16, 0.04, y) * ss(-0.4, -0.31, y);
  dz += 0.007 * g2(x, y, 0, -0.3, 0.085, 0.055);
  dz += 0.003 * (g2(x, y, 0.085, -0.335, 0.045, 0.04) + g2(x, y, -0.085, -0.335, 0.045, 0.04));
  dz -= 0.003 * g2(x, y, 0, -0.395, 0.08, 0.025);
  // orbite, arcate, zigomi
  dz -= 0.01 * (g2(x, y, 0.42, 0.05, 0.19, 0.11) + g2(x, y, -0.42, 0.05, 0.19, 0.11));
  dz += 0.003 * (g2(x, y, 0.38, 0.21, 0.26, 0.06) + g2(x, y, -0.38, 0.21, 0.26, 0.06));
  dz += 0.006 * (g2(x, y, 0.55, -0.12, 0.17, 0.14) + g2(x, y, -0.55, -0.12, 0.17, 0.14));
  // labbra e mento
  dz += 0.0045 * g2(x, y, 0, Y_MOUTH + 0.04, 0.24, 0.035);
  dz += 0.005 * g2(x, y, 0, Y_MOUTH - 0.04, 0.2, 0.04);
  dz -= 0.002 * (g2(x, y, 0.27, Y_MOUTH, 0.05, 0.04) + g2(x, y, -0.27, Y_MOUTH, 0.05, 0.04));
  dz += 0.007 * g2(x, y, 0, -0.8, 0.2, 0.1);
  pz += dz * front;
  return new THREE.Vector3(px, py, pz).add(HEAD.c);
}

/** spostamenti dei morph (m), in funzione della direzione unitaria del vertice */
function morphDelta(name: FaceMorph, n: THREE.Vector3, p: THREE.Vector3): THREE.Vector3 {
  const x = n.x, y = n.y;
  const f = ss(0.3, 0.65, n.z);
  const d = new THREE.Vector3();
  if (f === 0) return d;
  const side = (s: number) => g2(x, y, 0.27 * s, Y_MOUTH, 0.14, 0.12);
  const cheek = (s: number) => g2(x, y, 0.45 * s, -0.25, 0.15, 0.12);
  const lips = g2(x, y, 0, Y_MOUTH, 0.26, 0.1);
  switch (name) {
    case 'jawOpen': {
      if (y > Y_MOUTH) break;
      const below = THREE.MathUtils.clamp((Y_MOUTH - y) / 0.3, 0, 1);
      const w = Math.exp(-(x * x) / (0.34 + 0.7 * below) ** 2) * ss(0.0, 0.45, n.z);
      d.set(0, -0.012 * w, -0.004 * w);
      return d;
    }
    case 'mouthSmileLeft': case 'mouthSmileRight': {
      const s = name.endsWith('Left') ? 1 : -1;
      const w = side(s), c = cheek(s);
      d.set(0.0028 * s * w + 0.001 * s * c, 0.0045 * w + 0.0028 * c, -0.0015 * w + 0.0018 * c);
      break;
    }
    case 'mouthFrownLeft': case 'mouthFrownRight': {
      const s = name.endsWith('Left') ? 1 : -1;
      d.set(0, -0.0035 * side(s), 0);
      break;
    }
    case 'mouthPucker':
      d.set(-(p.x - HEAD.c.x) * 0.3 * lips, 0, 0.006 * lips);
      break;
    case 'mouthFunnel':
      d.set(-(p.x - HEAD.c.x) * 0.2 * lips, (y > Y_MOUTH ? 0.002 : -0.003) * lips, 0.005 * lips);
      break;
    case 'mouthPressLeft': case 'mouthPressRight': {
      const s = name.endsWith('Left') ? 1 : -1;
      d.set(0, 0, -0.0018 * lips * ss(-0.2, 0.2, x * s));
      break;
    }
    case 'browInnerUp': {
      const w = g2(Math.abs(x), y, 0.17, 0.22, 0.16, 0.1);
      d.set(0, 0.006 * w, 0.001 * w);
      break;
    }
    case 'browOuterUpLeft': case 'browOuterUpRight': {
      const s = name.endsWith('Left') ? 1 : -1;
      d.set(0, 0.005 * g2(x, y, 0.5 * s, 0.21, 0.17, 0.1), 0);
      break;
    }
    case 'browDownLeft': case 'browDownRight': {
      const s = name.endsWith('Left') ? 1 : -1;
      const w = g2(x, y, 0.3 * s, 0.2, 0.22, 0.09);
      d.set(-0.0015 * s * w, -0.004 * w, 0);
      break;
    }
    case 'cheekSquintLeft': case 'cheekSquintRight': {
      const s = name.endsWith('Left') ? 1 : -1;
      d.set(0, 0.003 * cheek(s), 0.001 * cheek(s));
      break;
    }
    case 'eyeSquintLeft': case 'eyeSquintRight': {
      const s = name.endsWith('Left') ? 1 : -1;
      d.set(0, 0.0022 * g2(x, y, 0.42 * s, -0.05, 0.14, 0.06), 0);
      break;
    }
    default:
      break;
  }
  return d.multiplyScalar(f);
}

/** texture del volto dipinta in codice: incarnato, labbra, sopracciglia dritte e folte, guance */
function faceTexture(): THREE.CanvasTexture {
  const W = 2048, H = 1024;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext('2d')!;
  const img = ctx.createImageData(W, H);
  const col = (h: string) => new THREE.Color(h).convertLinearToSRGB();
  const skin = new THREE.Color(ID.colors.skin), shadow = new THREE.Color(ID.colors.skinShadow);
  const lipsC = new THREE.Color(ID.colors.lips), brow = new THREE.Color(ID.colors.brows);
  const blush = new THREE.Color('#d9998f'), inner = new THREE.Color('#5b2a2a'), line = new THREE.Color('#9a5a55');
  const tmp = new THREE.Color();
  void col;
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const browNoise = new Float32Array(W);
  for (let i = 0; i < W; i++) browNoise[i] = rnd();
  for (let j = 0; j < H; j++) {
    const theta = (j / H) * Math.PI; // la riga 0 del canvas è il vertice (v = 1)
    for (let i = 0; i < W; i++) {
      const phi = (i / W) * Math.PI * 2;
      const x = -Math.cos(phi) * Math.sin(theta), y = Math.cos(theta), z = Math.sin(phi) * Math.sin(theta);
      tmp.copy(skin);
      // ombra morbida ai lati e sotto il mento
      tmp.lerp(shadow, 0.35 * ss(0.5, -0.3, z) + 0.25 * ss(-0.6, -0.95, y));
      if (z > 0.2) {
        // guance
        tmp.lerp(blush, 0.16 * (g2(x, y, 0.5, -0.2, 0.16, 0.12) + g2(x, y, -0.5, -0.2, 0.16, 0.12)));
        // palpebra superiore e incavo dell'occhio, appena più scuri
        tmp.lerp(shadow, 0.22 * (g2(x, y, 0.42, 0.1, 0.17, 0.05) + g2(x, y, -0.42, 0.1, 0.17, 0.05)));
        // labbra: arco di Cupido sopra, labbro inferiore più pieno
        const ax = Math.abs(x);
        const top = Y_UP_LIP + 0.048 - 0.05 * (ax / 0.26) ** 2 - 0.009 * Math.exp(-(x * x) / 0.0012);
        const bot = Y_LOW_LIP - 0.062 + 0.06 * (ax / 0.24) ** 2;
        const inLips = ax < 0.27 ? ss(top + 0.008, top - 0.004, y) * ss(bot - 0.008, bot + 0.004, y) : 0;
        tmp.lerp(lipsC, 0.7 * inLips * ss(0.29, 0.2, ax));
        // fessura delle labbra: a bocca chiusa è solo la linea tra le labbra; aprendo la mandibola si allunga e scurisce
        if (y < Y_UP_LIP + 0.002 && y > Y_LOW_LIP - 0.002) tmp.lerp(y < Y_UP_LIP - 0.004 && y > Y_LOW_LIP + 0.004 ? inner : line, ss(0.27, 0.12, ax));
        // narici
        tmp.lerp(inner, 0.5 * (g2(x, y, 0.055, -0.36, 0.025, 0.012) + g2(x, y, -0.055, -0.36, 0.025, 0.012)));
        // sopracciglia dritte e folte: dall'interno (0,13) all'esterno (0,62)
        if (ax > 0.11 && ax < 0.66 && y > 0.14 && y < 0.3) {
          const t = (ax - 0.12) / 0.5;
          const cy = 0.218 + 0.012 * t - 0.03 * Math.max(0, t - 0.75) * 4;
          const th = 0.03 - 0.012 * t;
          const k = ss(th, th * 0.55, Math.abs(y - cy)) * ss(0.11, 0.16, ax) * ss(0.66, 0.58, ax);
          const hair = 0.75 + 0.25 * browNoise[(i * 7 + j * 3) % W];
          tmp.lerp(brow, 0.97 * k * hair);
        }
      }
      tmp.convertLinearToSRGB();
      const o = (j * W + i) * 4;
      img.data[o] = Math.round(THREE.MathUtils.clamp(tmp.r, 0, 1) * 255);
      img.data[o + 1] = Math.round(THREE.MathUtils.clamp(tmp.g, 0, 1) * 255);
      img.data[o + 2] = Math.round(THREE.MathUtils.clamp(tmp.b, 0, 1) * 255);
      img.data[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export interface Head {
  mesh: THREE.SkinnedMesh;
  /** imposta un morph (anche quelli realizzati con oggetti: palpebre e sguardo) */
  set(name: FaceMorph, v: number): void;
  look(yaw: number, pitch: number): void;
  skinMaterial: THREE.MeshStandardMaterial;
}

export function buildHead(rig: Rig, morphNames: readonly FaceMorph[]): Head {
  const sphere = new THREE.SphereGeometry(1, SEG, SEG);
  const P = sphere.getAttribute('position');
  const dirs: THREE.Vector3[] = [];
  const base: number[] = [];
  for (let i = 0; i < P.count; i++) {
    const n = new THREE.Vector3().fromBufferAttribute(P, i).normalize();
    dirs.push(n);
    const p = headShape(n);
    base.push(p.x, p.y, p.z);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(base, 3));
  g.setAttribute('uv', sphere.getAttribute('uv'));
  g.setIndex(sphere.getIndex());
  g.computeVertexNormals();
  const realMorphs = morphNames.filter((m) => !/eyeBlink|eyeWide/.test(m));
  g.morphAttributes.position = realMorphs.map((m) => {
    const arr: number[] = [];
    dirs.forEach((n, i) => {
      const d = morphDelta(m, n, new THREE.Vector3(base[i * 3], base[i * 3 + 1], base[i * 3 + 2]));
      arr.push(d.x, d.y, d.z);
    });
    const a = new THREE.Float32BufferAttribute(arr, 3);
    a.name = m;
    return a;
  });
  g.morphTargetsRelative = true;
  rigidSkin(g, rig, 'Head');
  const skinMaterial = new THREE.MeshStandardMaterial({ map: faceTexture(), roughness: 0.62, metalness: 0 });
  const mesh = skinned(g, skinMaterial, rig, 'testa');
  mesh.morphTargetDictionary = Object.fromEntries(realMorphs.map((m, i) => [m, i]));
  mesh.morphTargetInfluences = realMorphs.map(() => 0);

  // occhi: bulbo con iride dipinta, palpebre come gusci che ruotano attorno al centro dell'occhio
  const eyeTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const x = c.getContext('2d')!;
    x.fillStyle = '#f3ede6';
    x.fillRect(0, 0, 256, 256);
    // l'iride sta al polo +Z: nella mappa equirettangolare della sfera è a u = 0.25, v = 0.5
    const cx = 64, cy = 128;
    const grd = x.createRadialGradient(cx, cy, 1, cx, cy, 22);
    grd.addColorStop(0, '#120a07');
    grd.addColorStop(0.32, '#120a07');
    grd.addColorStop(0.36, ID.colors.iris);
    grd.addColorStop(0.85, '#2c1a12');
    grd.addColorStop(1, 'rgba(40,25,18,0)');
    x.fillStyle = grd;
    x.beginPath();
    x.ellipse(cx, cy, 22, 44, 0, 0, Math.PI * 2);
    x.fill();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const eyeMat = new THREE.MeshPhysicalMaterial({ map: eyeTex, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.05 });
  const lidMat = skinMaterial.clone();
  lidMat.map = null;
  lidMat.color = new THREE.Color(ID.colors.skin).lerp(new THREE.Color(ID.colors.skinShadow), 0.35);
  const lashMat = new THREE.MeshStandardMaterial({ color: '#1a120e', roughness: 0.8 });
  const R = 0.0118;
  const eyes: { ball: THREE.Mesh; up: THREE.Object3D; low: THREE.Object3D }[] = [];
  for (const s of [1, -1]) {
    const name = s > 0 ? 'LeftEye' : 'RightEye';
    const nx = 0.44 * s, ny = 0.04;
    const n = new THREE.Vector3(nx, ny, Math.sqrt(1 - nx * nx - ny * ny));
    const surf = headShape(n);
    const center = new THREE.Vector3(surf.x, surf.y, surf.z - R * 0.62);
    // l'osso dell'occhio va al centro del bulbo: si riposiziona prima di agganciare
    const ball = new THREE.Mesh(new THREE.SphereGeometry(R, 32, 24), eyeMat);
    ball.position.copy(center);
    const eyeBone = rig.bone(name);
    const holder = new THREE.Object3D();
    holder.position.copy(center);
    attach(rig, 'Head', holder);
    ball.position.set(0, 0, 0);
    holder.add(ball);
    void eyeBone;
    const lid = (upper: boolean) => {
      const pivot = new THREE.Object3D();
      const shell = new THREE.SphereGeometry(R * 1.07, 32, 12, 0, Math.PI * 2, 0, upper ? 1.35 : 0.95);
      const m = new THREE.Mesh(shell, lidMat);
      if (!upper) m.rotation.x = Math.PI;
      pivot.add(m);
      // ciglia lungo il bordo
      const r = R * 1.07 * Math.sin(upper ? 1.35 : 0.95);
      const y0 = R * 1.07 * Math.cos(upper ? 1.35 : 0.95) * (upper ? 1 : -1);
      const lash = new THREE.Mesh(new THREE.TorusGeometry(r, upper ? 0.0012 : 0.0006, 6, 32, Math.PI * 0.9), lashMat);
      lash.rotation.set(Math.PI / 2, 0, Math.PI * 0.05);
      lash.position.y = y0;
      if (upper) pivot.add(lash);
      holder.add(pivot);
      return pivot;
    };
    eyes.push({ ball, up: lid(true), low: lid(false) });
  }
  const lidState = { L: 0, R: 0, wL: 0, wR: 0, sqL: 0, sqR: 0 };
  const applyLids = () => {
    eyes.forEach((e, i) => {
      const blink = i === 0 ? lidState.L : lidState.R;
      const wide = i === 0 ? lidState.wL : lidState.wR;
      const sq = i === 0 ? lidState.sqL : lidState.sqR;
      // rotazione positiva attorno a X = il bordo scende sul davanti (chiude); negativa = apre.
      // aperta: bordo un po' sopra l'iride (palpebre leggermente cadenti, come nel master); chiusa: sotto l'equatore
      const open = -0.14 + ID.face.restLid * 0.12 - wide * 0.16;
      e.up.rotation.x = THREE.MathUtils.lerp(open, 0.44, blink);
      e.low.rotation.x = -0.22 - sq * 0.16 - blink * 0.06;
    });
  };
  applyLids();
  const set = (name: FaceMorph, v: number) => {
    switch (name) {
      case 'eyeBlinkLeft': lidState.L = v; return applyLids();
      case 'eyeBlinkRight': lidState.R = v; return applyLids();
      case 'eyeWideLeft': lidState.wL = v; return applyLids();
      case 'eyeWideRight': lidState.wR = v; return applyLids();
      default: {
        if (name === 'eyeSquintLeft') lidState.sqL = v;
        if (name === 'eyeSquintRight') lidState.sqR = v;
        const k = mesh.morphTargetDictionary![name];
        if (k !== undefined) mesh.morphTargetInfluences![k] = v;
        if (name.startsWith('eyeSquint')) applyLids();
      }
    }
  };
  const look = (yaw: number, pitch: number) => {
    for (const e of eyes) e.ball.rotation.set(-pitch, yaw, 0);
  };
  return { mesh, set, look, skinMaterial };
}
