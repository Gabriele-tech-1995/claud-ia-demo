/**
 * Capi d'abbigliamento costruiti sullo scheletro comune. Ogni capo:
 *  - segue la sagoma del busto (silhouette.ts) con il suo margine: camicia < maglia < giacca;
 *  - usa gli stessi pesi di skinning del corpo (autoSkin sulle stesse ossa): stessa deformazione, nessuna compenetrazione;
 *  - apre lo scollo con una maschera di trasparenza (scollo a V, a U, tondo): sotto si vede il capo o la pelle di sotto.
 */
import * as THREE from 'three';
import type { Rig } from '../rig/skeleton';
import { autoSkin, profile, skinned, tube } from '../body/skinning';
import { torsoAt, frontZ } from './silhouette';

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** stesse ossa per tutto ciò che sta sul busto: busto dei capi, revers, bottoni, bordini.
 *  Pesi diversi (anche solo un osso in più o in meno) = deformazioni diverse = un capo sotto che sporge. */
export const TORSO_BONES = ['Hips', 'Spine', 'Spine1', 'Spine2'];
export type Sleeve = 'lunghe' | 'tre-quarti' | 'corte';
export type Neckline = { shape: 'V' | 'U' | 'tondo' | 'chiuso'; bottom: number; top: number; width: number };

/** maschera dello scollo sulle coordinate uv del tubo (u = giro, 0,25 = davanti; v = altezza) */
function necklineMask(n: Neckline, yBot: number, yTop: number, rxAt: (y: number) => number): THREE.Texture | null {
  if (n.shape === 'chiuso') return null;
  const W = 256, H = 256;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const x = c.getContext('2d')!;
  x.fillStyle = '#fff';
  x.fillRect(0, 0, W, H);
  x.fillStyle = '#000';
  x.beginPath();
  const pts: [number, number][] = [];
  const steps = 40;
  for (let i = 0; i <= steps; i++) {
    const k = i / steps; // dal fondo dello scollo al bordo alto
    const y = n.bottom + (n.top + 0.02 - n.bottom) * k;
    const half = n.shape === 'V' ? n.width * k : n.shape === 'U' ? n.width * Math.sqrt(Math.min(1, k * 2.2)) : n.width * Math.sqrt(Math.min(1, k * 1.4));
    const ang = half / rxAt(y); // larghezza → angolo sulla sezione
    pts.push([ang, y]);
  }
  const toPx = (ang: number, y: number, s: number): [number, number] => [(0.25 + (s * ang) / (Math.PI * 2)) * W, (1 - (y - yBot) / (yTop - yBot)) * H];
  pts.forEach(([a, y], i) => (i === 0 ? x.moveTo(...toPx(a, y, 1)) : x.lineTo(...toPx(a, y, 1))));
  [...pts].reverse().forEach(([a, y]) => x.lineTo(...toPx(a, y, -1)));
  x.closePath();
  x.fill();
  const t = new THREE.CanvasTexture(c);
  t.flipY = false;
  return t;
}

export interface TorsoOpts {
  yBot: number;
  yTop: number;
  ease: number;
  flare?: number;
  neckline: Neckline;
  /** sale lungo il collo (dolcevita) */
  neck?: number;
}

export function torsoGarment(rig: Rig, mat: THREE.MeshPhysicalMaterial, o: TorsoOpts, name: string): THREE.SkinnedMesh {
  const yAt = (t: number) => o.yBot + (o.yTop - o.yBot) * t;
  const hem = (t: number) => (o.flare ?? 0) * Math.max(0, 1 - t / 0.25) ** 2;
  const rx = (t: number) => torsoAt(yAt(t)).rx + o.ease + hem(t);
  const rz = (t: number) => torsoAt(yAt(t)).rz + o.ease + hem(t) * 0.6;
  const g = tube({
    points: [v(0, o.yBot, 0), v(0, (o.yBot + o.yTop) / 2, 0), v(0, o.yTop, 0)],
    rx, rz, shift: (t) => v(0, 0, torsoAt(yAt(t)).cz), rings: 48, radial: 48,
  });
  // la tube parte dal basso: v = t. Lo scollo usa la stessa mappatura.
  const mask = necklineMask(o.neckline, o.yBot, o.yTop, (y) => torsoAt(y).rx + o.ease);
  const m = mask ? Object.assign(mat.clone(), { alphaMap: mask, alphaTest: 0.5 }) : mat;
  if (mask) {
    // la maschera usa v = t (0 in basso), il canvas ha y=0 in alto: flipY=false + 1 - t nel disegno
    const uv = g.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
  }
  autoSkin(g, rig, [...TORSO_BONES, ...(o.yTop > 1.46 ? ['Neck'] : [])], 4);
  return skinned(g, m, rig, name);
}

/** colletto alto del dolcevita, sul collo */
export function neckCollar(rig: Rig, mat: THREE.Material, top: number, name: string) {
  const g = tube({
    points: [v(0, 1.43, -0.018), v(0, 1.48, -0.02), v(0, top, -0.022)],
    rx: profile([0, 0.075], [0.35, 0.058], [1, 0.054]), rz: profile([0, 0.065], [0.35, 0.056], [1, 0.053]),
    rings: 16, radial: 40,
    section: (a, t) => 1 + 0.035 * Math.sin(a * 22) * Math.min(1, t * 3), // coste della maglia
  });
  autoSkin(g, rig, ['Spine2', 'Neck', 'Head'], 4);
  return skinned(g, mat, rig, name);
}

/** manica: dal busto al polso; `length` = 1 polso, 0,7 tre quarti, 0,32 corta */
export function sleeve(rig: Rig, mat: THREE.Material, side: 'Left' | 'Right', ease: number, length: number, name: string, wide = 0) {
  const s = side === 'Left' ? 1 : -1;
  const full = [v(0.07 * s, 1.405, -0.02), rig.rest.get(`${side}Arm`)!, rig.rest.get(`${side}ForeArm`)!, rig.rest.get(`${side}Hand`)!.clone()];
  // la manica lunga si ferma un po' prima del polso
  const curve = new THREE.CatmullRomCurve3(full, false, 'centripetal');
  const pts = Array.from({ length: 9 }, (_, i) => curve.getPointAt((i / 8) * length * (length >= 1 ? 0.97 : 1)));
  const base = profile([0, 0.04], [0.22, 0.036], [0.55, 0.03], [0.8, 0.026], [1, 0.023]);
  const g = tube({
    points: pts,
    rx: (t) => base(t * length) + ease + wide * t,
    rings: 36, radial: 28,
  });
  autoSkin(g, rig, [`${side}Shoulder`, `${side}Arm`, `${side}ForeArm`, `${side}Hand`]);
  return skinned(g, mat, rig, name);
}

/** pantaloni: bacino + due gambe. `hem` = semiasse all'orlo (ampi 0,105, a sigaretta 0,052) */
export function trousers(rig: Rig, mat: THREE.Material, hem: number, name: string) {
  const out = new THREE.Group();
  out.name = name;
  const pelvis = tube({
    points: [v(0, 0.84, 0), v(0, 0.96, 0), v(0, 1.1, 0)],
    rx: (t) => torsoAt(0.84 + 0.26 * t).rx + 0.012,
    rz: (t) => torsoAt(0.84 + 0.26 * t).rz + 0.012,
    shift: (t) => v(0, 0, torsoAt(0.84 + 0.26 * t).cz),
    rings: 16, radial: 40, capStart: true,
  });
  autoSkin(pelvis, rig, ['Hips', 'Spine', 'LeftUpLeg', 'RightUpLeg'], 3);
  out.add(skinned(pelvis, mat, rig, name + '-bacino'));
  for (const side of ['Left', 'Right'] as const) {
    const s = side === 'Left' ? 1 : -1;
    const up = rig.rest.get(`${side}UpLeg`)!, knee = rig.rest.get(`${side}Leg`)!, foot = rig.rest.get(`${side}Foot`)!;
    const pts = [v(0.07 * s, 1.02, 0), up.clone(), knee.clone(), foot.clone().add(v(0, -0.045, 0.01))];
    const g = tube({
      points: pts,
      rx: profile([0, 0.09], [0.25, 0.082], [0.55, Math.max(0.062, hem * 0.75)], [1, hem]),
      rz: profile([0, 0.085], [0.25, 0.078], [0.55, Math.max(0.058, hem * 0.7)], [1, hem * 0.92]),
      rings: 40, radial: 32,
      // piega stirata sul davanti
      section: (a) => 1 + 0.03 * Math.exp(-((a - Math.PI / 2) ** 2) / 0.02),
    });
    autoSkin(g, rig, ['Hips', `${side}UpLeg`, `${side}Leg`, `${side}Foot`]);
    out.add(skinned(g, mat, rig, `${name}-${side}`));
  }
  return out;
}

export function skirt(rig: Rig, mat: THREE.Material, name: string) {
  const g = tube({
    points: [v(0, 0.5, 0), v(0, 0.8, 0), v(0, 1.1, 0)],
    rx: (t) => {
      const y = 0.5 + 0.6 * t;
      return y > 0.92 ? torsoAt(y).rx + 0.012 : 0.182 - (0.92 - y) * 0.06;
    },
    rz: (t) => {
      const y = 0.5 + 0.6 * t;
      return y > 0.92 ? torsoAt(y).rz + 0.012 : 0.128 - (0.92 - y) * 0.03;
    },
    shift: (t) => v(0, 0, torsoAt(0.5 + 0.6 * t).cz),
    rings: 36, radial: 48,
  });
  autoSkin(g, rig, ['Hips', 'Spine', 'LeftUpLeg', 'RightUpLeg'], 3);
  return skinned(g, mat, rig, name);
}

/** revers a lancia della giacca doppiopetto: piatti, adagiati sul petto, con il bordo in rilievo */
export function lapels(rig: Rig, mat: THREE.Material, ease: number, vBottom: number) {
  const out = new THREE.Group();
  for (const s of [1, -1]) {
    const shp = new THREE.Shape();
    const P: [number, number][] = [
      [0.012, vBottom], [0.06, 1.42], [0.072, 1.455], // bordo interno (lungo lo scollo) fino al colletto
      [0.098, 1.44], [0.1, 1.385], // colletto
      [0.13, 1.395], [0.118, 1.345], // punta a lancia
      [0.03, vBottom - 0.005],
    ];
    P.forEach(([x, y], i) => (i === 0 ? shp.moveTo(x * s, y) : shp.lineTo(x * s, y)));
    const g = new THREE.ShapeGeometry(shp, 8);
    const pos = g.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i);
      pos.setZ(i, frontZ(x, Math.min(y, 1.43), ease) + 0.004 + 0.006 * Math.max(0, (y - 1.38) / 0.07));
    }
    g.computeVertexNormals();
    autoSkin(g, rig, TORSO_BONES, 4);
    out.add(skinned(g, mat, rig, 'revers'));
    // bordo in rilievo
    const edge = new THREE.CatmullRomCurve3(P.map(([x, y]) => v(x * s, y, frontZ(x * s, Math.min(y, 1.43), ease) + 0.006 + 0.006 * Math.max(0, (y - 1.38) / 0.07))), true);
    const eg = new THREE.TubeGeometry(edge, 120, 0.0022, 6, true);
    autoSkin(eg, rig, TORSO_BONES, 4);
    out.add(skinned(eg, mat, rig, 'revers-bordo'));
  }
  return out;
}

/** dettagli rigidi sulla superficie del busto: bottoni, patte delle tasche, taschino */
export function surfaceDetail(rig: Rig, mat: THREE.Material, kind: 'bottone' | 'patta' | 'taschino', x: number, y: number, ease: number) {
  let g: THREE.BufferGeometry;
  if (kind === 'bottone') {
    g = new THREE.CylinderGeometry(0.0085, 0.0085, 0.004, 20);
    g.rotateX(Math.PI / 2);
  } else if (kind === 'patta') g = new THREE.BoxGeometry(0.135, 0.045, 0.005);
  else g = new THREE.BoxGeometry(0.09, 0.016, 0.004);
  const z = frontZ(x, y, ease);
  const nrm = Math.atan2(x, torsoAt(y).rx) * 0.9;
  g.rotateY(nrm);
  g.translate(x, y, z + 0.003);
  autoSkin(g, rig, TORSO_BONES, 4);
  return skinned(g, mat, rig, kind);
}

/** bordino (giacca corta, rouches): un tubicino lungo una curva sulla superficie */
export function trim(rig: Rig, mat: THREE.Material, pts: [number, number][], ease: number, r: number, wave = 0) {
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, y]) => v(x, y, frontZ(x, Math.min(y, 1.45), ease) + r)));
  const g = new THREE.TubeGeometry(curve, 160, r, 8, false);
  if (wave) {
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + wave * Math.sin(p.getY(i) * 260) );
    g.computeVertexNormals();
  }
  autoSkin(g, rig, [...TORSO_BONES, ...(Math.max(...pts.map((p) => p[1])) > 1.46 ? ['Neck'] : [])], 4);
  return skinned(g, mat, rig, 'bordino');
}

/** scarpe décolleté sull'osso del piede (rigide) */
export function shoes(rig: Rig, mat: THREE.Material) {
  const out: THREE.Object3D[] = [];
  for (const side of ['Left', 'Right'] as const) {
    const grp = new THREE.Group();
    // sistema dell'osso del piede: +Y verso la punta (in giù), +Z verso l'alto-dietro
    const body = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), mat);
    body.scale.set(0.037, 0.115, 0.03);
    body.position.set(0, 0.058, -0.02);
    const heel = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.013, 0.05, 12), mat);
    heel.rotation.x = Math.PI / 2;
    heel.position.set(0, -0.012, -0.06);
    grp.add(body, heel);
    rig.bone(`${side}Foot`).add(grp);
    out.push(grp);
  }
  return out;
}
