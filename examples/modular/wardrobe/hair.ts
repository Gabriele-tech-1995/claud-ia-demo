/**
 * Acconciature: calotta che segue la forma della testa (riga in mezzo, capelli tirati indietro) + volume.
 * La coda è legata a una piccola catena di ossa (Hair0–3) mossa da una molla: segue la testa con un lieve ritardo.
 */
import * as THREE from 'three';
import { CLAUDIA_IDENTITY as ID } from '../identity/claudia';
import { HEAD, headShape } from '../body/head';
import type { Rig } from '../rig/skeleton';
import { attach, autoSkin, profile, rigidSkin, skinned, tube } from '../body/skinning';

export type Hairstyle = 'coda-bassa' | 'chignon' | 'caschetto';

const ss = (a: number, b: number, x: number) => {
  const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

let strands: THREE.Texture | null = null;
function strandTexture() {
  if (strands) return strands;
  const W = 512, H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const x = c.getContext('2d')!;
  x.fillStyle = ID.colors.hair;
  x.fillRect(0, 0, W, H);
  let seed = 3;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 2600; i++) {
    const px = rnd() * W;
    x.strokeStyle = rnd() > 0.5 ? ID.colors.hairSheen : '#140d0a';
    x.globalAlpha = 0.12 + rnd() * 0.25;
    x.lineWidth = 0.6 + rnd();
    x.beginPath();
    x.moveTo(px, 0);
    x.bezierCurveTo(px + (rnd() - 0.5) * 6, H * 0.33, px + (rnd() - 0.5) * 6, H * 0.66, px + (rnd() - 0.5) * 8, H);
    x.stroke();
  }
  strands = new THREE.CanvasTexture(c);
  strands.colorSpace = THREE.SRGBColorSpace;
  strands.wrapS = strands.wrapT = THREE.RepeatWrapping;
  return strands;
}

export function hairMaterial() {
  return new THREE.MeshPhysicalMaterial({
    map: strandTexture(), color: '#ffffff', roughness: 0.42, sheen: 0.6, sheenColor: new THREE.Color(ID.colors.hairSheen),
    sheenRoughness: 0.35, side: THREE.DoubleSide,
  });
}

/** calotta: segue la testa, attaccatura sulla fronte, copre la parte alta delle orecchie, scende alla nuca */
function cap(rig: Rig, mat: THREE.Material, nape = -0.55) {
  const seg = 96;
  const sph = new THREE.SphereGeometry(1, seg, seg / 2);
  const P = sph.getAttribute('position');
  const pos: number[] = [];
  const keep: boolean[] = [];
  for (let i = 0; i < P.count; i++) {
    const n = new THREE.Vector3().fromBufferAttribute(P, i).normalize();
    const wf = ss(-0.15, 0.55, n.z);
    const limit = wf * (0.6 - 0.3 * n.x * n.x) + (1 - wf) * nape;
    // sotto l'attaccatura: i vertici vicini si appoggiano sulla linea (bordo morbido, spessore che va a zero)
    const below = limit - n.y;
    keep.push(below < 0.22);
    let edge = 1;
    if (below > 0) {
      const r = Math.sqrt(Math.max(1e-6, 1 - limit * limit)) / Math.max(1e-6, Math.hypot(n.x, n.z));
      n.set(n.x * r, limit, n.z * r).normalize();
      edge = 0;
    } else edge = ss(0, 0.08, -below);
    // capelli tirati: pochi millimetri sopra la pelle, più volume in alto e dietro; la riga in mezzo è un solco
    const part = n.z > 0 && n.y > 0.3 ? 0.0025 * Math.exp(-(n.x * n.x) / 0.0012) : 0;
    const thick = 0.005 + 0.011 * ss(0.1, 1, n.y) + 0.006 * ss(0.2, -0.8, n.z) + 0.004 * ss(0.5, 0.95, Math.abs(n.x)) - part;
    const p = headShape(n).add(n.clone().multiplyScalar(thick * edge - 0.0008 * (1 - edge)));
    pos.push(p.x, p.y, p.z);
  }
  const idx = sph.getIndex()!;
  const out: number[] = [];
  for (let i = 0; i < idx.count; i += 3) {
    const a = idx.getX(i), b = idx.getX(i + 1), c = idx.getX(i + 2);
    if (keep[a] && keep[b] && keep[c]) out.push(a, b, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', sph.getAttribute('uv'));
  g.setIndex(out);
  g.computeVertexNormals();
  rigidSkin(g, rig, 'Head');
  return skinned(g, mat, rig, 'calotta');
}

export interface HairBuild {
  meshes: THREE.Object3D[];
  attached: THREE.Object3D[];
  /** la coda ha ossa proprie da far oscillare */
  springs: boolean;
}

export function buildHair(rig: Rig, style: Hairstyle): HairBuild {
  const mat = hairMaterial();
  const meshes: THREE.Object3D[] = [cap(rig, mat, style === 'caschetto' ? -0.35 : -0.55)];
  const attached: THREE.Object3D[] = [];
  const band = new THREE.MeshStandardMaterial({ color: '#1b1411', roughness: 0.5 });
  if (style === 'coda-bassa') {
    const pts = ['Hair0', 'Hair1', 'Hair2', 'Hair3'].map((n) => rig.rest.get(n)!.clone());
    pts.push(pts[3].clone().add(new THREE.Vector3(0, -0.07, -0.008)));
    const g = tube({ points: pts, rx: profile([0, 0.026], [0.2, 0.021], [0.6, 0.017], [1, 0.004]), rz: profile([0, 0.02], [0.5, 0.014], [1, 0.004]), rings: 36, radial: 18 });
    autoSkin(g, rig, ['Head', 'Hair0', 'Hair1', 'Hair2', 'Hair3'], 4);
    // la coda scorre lungo i fili
    const uv = g.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2, uv.getY(i) * 1.5);
    meshes.push(skinned(g, mat, rig, 'coda'));
    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.0045, 8, 24), band);
    tie.position.copy(rig.rest.get('Hair1')!).add(new THREE.Vector3(0, 0.015, 0.002));
    tie.rotation.x = Math.PI / 2 + 0.15;
    attached.push(attach(rig, 'Head', tie));
  } else if (style === 'chignon') {
    const bunMat = mat;
    const bun = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.019, 16, 40), bunMat);
    bun.position.set(0, 1.548, -0.112);
    bun.rotation.x = 0.35;
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.034, 24, 16), bunMat);
    core.scale.set(1, 0.85, 0.6);
    core.position.set(0, 1.548, -0.108);
    attached.push(attach(rig, 'Head', bun), attach(rig, 'Head', core));
  } else {
    // caschetto alla mandibola: guscio aperto sul viso, punte leggermente all'interno
    const c = HEAD.c;
    const g = tube({
      points: [new THREE.Vector3(0, c.y + 0.065, c.z - 0.004), new THREE.Vector3(0, c.y - 0.02, c.z - 0.01), new THREE.Vector3(0, c.y - 0.115, c.z - 0.02)],
      rx: profile([0, 0.079], [0.45, 0.085], [0.85, 0.083], [1, 0.077]),
      rz: profile([0, 0.104], [0.45, 0.108], [0.85, 0.104], [1, 0.096]),
      rings: 24, radial: 64,
    });
    // apertura del viso: si toglie il settore anteriore (u ≈ 0,25)
    const uv = g.getAttribute('uv');
    const idx = g.getIndex()!;
    const out: number[] = [];
    for (let i = 0; i < idx.count; i += 3) {
      const tri = [idx.getX(i), idx.getX(i + 1), idx.getX(i + 2)];
      const open = tri.some((k) => {
        const u = uv.getX(k), t = uv.getY(k);
        const half = 0.12 + 0.03 * t; // più stretta in alto, sul viso
        return Math.abs(u - 0.25) < half;
      });
      if (!open) out.push(...tri);
    }
    g.setIndex(out);
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3, uv.getY(i));
    rigidSkin(g, rig, 'Head');
    meshes.push(skinned(g, mat, rig, 'caschetto'));
  }
  return { meshes, attached, springs: style === 'coda-bassa' };
}
