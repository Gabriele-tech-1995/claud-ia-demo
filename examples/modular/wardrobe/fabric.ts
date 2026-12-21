/**
 * Materiali dei capi: un materiale per tessuto, il colore arriva dalla configurazione.
 * Le trame sono disegnate in codice (nessuna immagine esterna) e condivise tra i capi.
 */
import * as THREE from 'three';

export type Fabric = 'lana' | 'crepe' | 'lino' | 'seta' | 'maglia' | 'velluto';
export const FABRICS: { id: Fabric; label: string }[] = [
  { id: 'lana', label: 'Lana' }, { id: 'crepe', label: 'Crêpe' }, { id: 'lino', label: 'Lino' },
  { id: 'seta', label: 'Seta' }, { id: 'maglia', label: 'Maglia fine' }, { id: 'velluto', label: 'Velluto' },
];

const cache = new Map<string, THREE.Texture>();
function weave(kind: Fabric): THREE.Texture {
  const hit = cache.get(kind);
  if (hit) return hit;
  const S = 128;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const x = c.getContext('2d')!;
  const img = x.createImageData(S, S);
  let seed = 11 + kind.length;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let j = 0; j < S; j++)
    for (let i = 0; i < S; i++) {
      let h = 0.5;
      if (kind === 'lana') h = 0.5 + 0.25 * Math.sin(((i + j) / S) * Math.PI * 2 * 16) + 0.15 * (rnd() - 0.5);
      else if (kind === 'lino') h = 0.5 + 0.2 * Math.sin((i / S) * Math.PI * 2 * 24) * Math.sin((j / S) * Math.PI * 2 * 24) + 0.3 * (rnd() - 0.5);
      else if (kind === 'maglia') h = 0.5 + 0.35 * Math.abs(Math.sin((i / S) * Math.PI * 16 + Math.sin((j / S) * Math.PI * 2 * 12)));
      else if (kind === 'velluto') h = 0.5 + 0.08 * (rnd() - 0.5);
      else h = 0.5 + 0.1 * (rnd() - 0.5);
      const o = (j * S + i) * 4;
      img.data[o] = img.data[o + 1] = img.data[o + 2] = Math.round(THREE.MathUtils.clamp(h, 0, 1) * 255);
      img.data[o + 3] = 255;
    }
  x.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(6, 6);
  cache.set(kind, t);
  return t;
}

export function fabricMaterial(color: string, kind: Fabric): THREE.MeshPhysicalMaterial {
  const base: Record<Fabric, Partial<THREE.MeshPhysicalMaterialParameters>> = {
    lana: { roughness: 0.92, sheen: 0.5, sheenRoughness: 0.8, bumpScale: 0.6 },
    crepe: { roughness: 0.8, sheen: 0.25, sheenRoughness: 0.6, bumpScale: 0.3 },
    lino: { roughness: 0.95, sheen: 0.2, sheenRoughness: 0.9, bumpScale: 0.9 },
    seta: { roughness: 0.38, sheen: 0.6, sheenRoughness: 0.3, bumpScale: 0.1 },
    maglia: { roughness: 0.9, sheen: 0.4, sheenRoughness: 0.7, bumpScale: 1.0 },
    velluto: { roughness: 0.75, sheen: 1, sheenRoughness: 0.35, bumpScale: 0.2 },
  };
  const c = new THREE.Color(color);
  return new THREE.MeshPhysicalMaterial({
    color: c, metalness: 0, bumpMap: weave(kind), side: THREE.DoubleSide,
    sheenColor: c.clone().lerp(new THREE.Color('#ffffff'), 0.35), ...base[kind],
  });
}

export function metalMaterial(kind: 'oro' | 'acciaio' | 'perla' | 'tartaruga'): THREE.MeshPhysicalMaterial {
  switch (kind) {
    case 'oro': return new THREE.MeshPhysicalMaterial({ color: '#d9ad5b', metalness: 1, roughness: 0.22 });
    case 'acciaio': return new THREE.MeshPhysicalMaterial({ color: '#d4d6d8', metalness: 1, roughness: 0.18 });
    case 'perla': return new THREE.MeshPhysicalMaterial({ color: '#f4eee6', roughness: 0.25, clearcoat: 1, iridescence: 0.4, sheen: 0.4 });
    case 'tartaruga': return new THREE.MeshPhysicalMaterial({ color: '#4a2c1c', roughness: 0.3, clearcoat: 0.8 });
  }
}
