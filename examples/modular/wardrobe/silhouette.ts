/**
 * La sagoma del busto (sotto i capi), in funzione dell'altezza: ogni capo la segue con il suo margine.
 * Così camicia, maglia e giacca si sovrappongono senza attraversarsi, e lo stesso capo si adatta a un altro
 * corpo cambiando solo questa tabella.
 */
import * as THREE from 'three';

// y (m) → semiasse laterale, semiasse avanti-dietro, spostamento del centro in avanti
const TABLE: [number, number, number, number][] = [
  [0.78, 0.158, 0.112, 0.0],
  [0.92, 0.172, 0.118, 0.0],
  [1.02, 0.155, 0.108, 0.0],
  [1.1, 0.134, 0.094, -0.004],
  [1.2, 0.142, 0.104, 0.006],
  [1.27, 0.146, 0.112, 0.014],
  [1.34, 0.148, 0.1, 0.004],
  [1.4, 0.142, 0.078, -0.012],
  [1.44, 0.1, 0.06, -0.018],
  [1.47, 0.056, 0.048, -0.02],
];

export function torsoAt(y: number) {
  let i = 1;
  while (i < TABLE.length - 1 && TABLE[i][0] < y) i++;
  const a = TABLE[i - 1], b = TABLE[i];
  const k = THREE.MathUtils.clamp((y - a[0]) / (b[0] - a[0]), 0, 1);
  const s = k * k * (3 - 2 * k);
  return { rx: a[1] + (b[1] - a[1]) * s, rz: a[2] + (b[2] - a[2]) * s, cz: a[3] + (b[3] - a[3]) * s };
}

/** punto sulla superficie anteriore del busto (con margine `ease`) alla coordinata x */
export function frontZ(x: number, y: number, ease: number) {
  const t = torsoAt(y);
  const rx = t.rx + ease, rz = t.rz + ease;
  const k = Math.min(Math.abs(x) / rx, 0.999);
  return t.cz + rz * Math.sqrt(1 - k * k);
}
