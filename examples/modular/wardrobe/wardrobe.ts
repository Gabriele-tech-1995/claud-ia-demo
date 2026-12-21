/**
 * Il guardaroba: monta e smonta i capi sullo scheletro, slot per slot.
 * Cambiare un capo non tocca scheletro, animazioni né regia: si sostituiscono solo le mesh di quello slot.
 * Ogni slot si ricostruisce solo se la sua parte di configurazione è cambiata.
 */
import * as THREE from 'three';
import type { Rig } from '../rig/skeleton';
import type { Body } from '../body/body';
import type { Aspetto } from '../config/aspetto';
import { fabricMaterial } from './fabric';
import { lapels, neckCollar, shoes, skirt, sleeve, surfaceDetail, torsoGarment, trim, trousers, type Neckline } from './garments';
import { buildHair } from './hair';
import { earrings, glasses, ring, watch } from './accessories';

type Slot = 'camicia' | 'giacca' | 'sotto' | 'scarpe' | 'capelli' | 'orecchini' | 'orologio' | 'anello' | 'occhiali';
interface Mounted { key: string; objects: THREE.Object3D[] }

/** margini dalla sagoma del busto (m): camicia sotto, giacca sopra */
const EASE = { camicia: 0.006, dolcevita: 0.005, giacca: 0.016 };

export class Wardrobe {
  private mounted = new Map<Slot, Mounted>();
  /** per la diagnostica: quanti slot ha ricostruito l'ultima modifica */
  lastRebuilt: Slot[] = [];
  hasPonytail = false;

  constructor(private rig: Rig, private body: Body, private parent: THREE.Object3D) {}

  apply(a: Aspetto) {
    const jacket = a.giacca.modello !== 'nessuna';
    // maniche: la giacca non ha maniche corte (con «corte» resta a tre quarti); la camicia spunta dal polso
    const lenShirt = a.maniche === 'lunghe' ? 0.985 : a.maniche === 'tre-quarti' ? 0.72 : 0.33;
    const lenJacket = a.maniche === 'lunghe' ? 0.94 : 0.7;
    const plan: Record<Slot, { key: string; build: () => THREE.Object3D[] }> = {
      camicia: { key: JSON.stringify([a.camicia, lenShirt]), build: () => this.shirt(a, lenShirt) },
      giacca: { key: JSON.stringify([a.giacca, lenJacket]), build: () => (jacket ? this.jacket(a, lenJacket) : []) },
      sotto: { key: JSON.stringify(a.sotto), build: () => this.bottom(a) },
      scarpe: { key: a.scarpe, build: () => shoes(this.rig, new THREE.MeshPhysicalMaterial({ color: a.scarpe, roughness: 0.35, clearcoat: 0.6 })) },
      capelli: {
        key: a.capelli,
        build: () => {
          const h = buildHair(this.rig, a.capelli);
          this.hasPonytail = h.springs;
          return [...h.meshes, ...h.attached];
        },
      },
      orecchini: { key: a.orecchini, build: () => earrings(this.rig, a.orecchini) },
      orologio: { key: a.orologio, build: () => watch(this.rig, a.orologio) },
      anello: { key: a.anello, build: () => ring(this.rig, a.anello) },
      occhiali: { key: a.occhiali, build: () => glasses(this.rig, a.occhiali) },
    };
    this.lastRebuilt = [];
    for (const slot of Object.keys(plan) as Slot[]) {
      const p = plan[slot];
      const cur = this.mounted.get(slot);
      if (cur && cur.key === p.key) continue;
      if (cur) this.unmount(cur);
      const objects = p.build();
      for (const o of objects) if (!o.parent) this.parent.add(o);
      this.mounted.set(slot, { key: p.key, objects });
      this.lastRebuilt.push(slot);
    }
    // pelle che resta sotto ai capi: si nasconde dove non può vedersi (evita che sporga nelle pieghe)
    const armsCovered = a.maniche === 'lunghe';
    this.body.parts.braccia.forEach((m) => (m.visible = !armsCovered));
    this.body.parts.gambe.forEach((m) => (m.visible = a.sotto.modello === 'gonna'));
  }

  /** elenco delle mesh montate (per contare triangoli e per la verifica) */
  objects(): THREE.Object3D[] {
    return [...this.mounted.values()].flatMap((m) => m.objects);
  }

  private unmount(m: Mounted) {
    for (const o of m.objects) {
      o.removeFromParent();
      o.traverse((x) => {
        const mesh = x as THREE.Mesh;
        if (mesh.isMesh) {
          mesh.geometry.dispose();
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach((mt) => {
            const anyMt = mt as THREE.MeshPhysicalMaterial;
            // le trame condivise (tessuto, capelli) restano in cache; si libera solo la maschera dello scollo
            anyMt.alphaMap?.dispose();
            mt.dispose();
          });
        }
      });
    }
  }

  private shirt(a: Aspetto, len: number): THREE.Object3D[] {
    const c = a.camicia;
    const mat = fabricMaterial(c.colore, c.tessuto);
    const rig = this.rig;
    const out: THREE.Object3D[] = [];
    const neck: Record<typeof c.modello, Neckline> = {
      rouches: { shape: 'V', bottom: 1.33, top: 1.47, width: 0.05 },
      seta: { shape: 'V', bottom: 1.37, top: 1.47, width: 0.045 },
      dolcevita: { shape: 'chiuso', bottom: 0, top: 0, width: 0 },
      lino: { shape: 'tondo', bottom: 1.405, top: 1.47, width: 0.06 },
    };
    const ease = c.modello === 'dolcevita' ? EASE.dolcevita : EASE.camicia;
    out.push(torsoGarment(rig, mat, { yBot: 0.9, yTop: 1.465, ease, neckline: neck[c.modello] }, 'camicia'));
    if (c.modello === 'dolcevita') out.push(neckCollar(rig, mat, 1.535, 'collo-alto'));
    if (c.modello === 'rouches') {
      // rouches lungo i due lati dello scollo e lungo l'abbottonatura
      for (const s of [1, -1])
        out.push(trim(rig, mat, [[0.004 * s, 1.31], [0.025 * s, 1.37], [0.045 * s, 1.43], [0.055 * s, 1.47]], ease, 0.0042, 0.0022));
      out.push(trim(rig, mat, [[0, 1.0], [0, 1.15], [0, 1.31]], ease, 0.0025, 0.001));
    }
    if (c.modello === 'seta') {
      for (const s of [1, -1]) out.push(trim(rig, mat, [[0.004 * s, 1.365], [0.03 * s, 1.42], [0.048 * s, 1.47]], ease, 0.0022));
    }
    for (const side of ['Left', 'Right'] as const) out.push(sleeve(rig, mat, side, 0.005, len, 'manica-camicia', len < 0.5 ? 0.01 : 0));
    return out;
  }

  private jacket(a: Aspetto, len: number): THREE.Object3D[] {
    const g = a.giacca;
    const mat = fabricMaterial(g.colore, g.tessuto);
    const rig = this.rig;
    const out: THREE.Object3D[] = [];
    if (g.modello === 'doppiopetto') {
      const vBottom = 1.16;
      out.push(torsoGarment(rig, mat, { yBot: 0.8, yTop: 1.455, ease: EASE.giacca, flare: 0.012, neckline: { shape: 'V', bottom: vBottom, top: 1.455, width: 0.072 } }, 'giacca'));
      out.push(lapels(rig, mat, EASE.giacca, vBottom));
      const btn = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(g.colore).multiplyScalar(0.55), roughness: 0.4, clearcoat: 0.6 });
      for (const [x, y] of [[-0.05, 1.14], [0.05, 1.14], [-0.05, 1.03], [0.05, 1.03]]) out.push(surfaceDetail(rig, btn, 'bottone', x, y, EASE.giacca));
      for (const s of [1, -1]) out.push(surfaceDetail(rig, mat, 'patta', 0.105 * s, 0.93, EASE.giacca));
      out.push(surfaceDetail(rig, mat, 'taschino', 0.085, 1.3, EASE.giacca));
      // sormonto del doppiopetto: dal fondo dello scollo verso l'orlo
      out.push(trim(rig, mat, [[-0.012, vBottom], [0.02, 1.0], [0.045, 0.81]], EASE.giacca, 0.0022));
    } else {
      // giacca corta senza collo: scollo tondo, bordino a contrasto lungo scollo, chiusura e orlo
      out.push(torsoGarment(rig, mat, { yBot: 0.97, yTop: 1.455, ease: EASE.giacca, neckline: { shape: 'U', bottom: 1.3, top: 1.455, width: 0.075 } }, 'giacca'));
      const edge = fabricMaterial('#f1eadb', 'crepe');
      for (const s of [1, -1]) out.push(trim(rig, edge, [[0.0 * s, 0.975], [0.004 * s, 1.2], [0.01 * s, 1.3], [0.05 * s, 1.36], [0.072 * s, 1.42], [0.08 * s, 1.455]], EASE.giacca, 0.0035));
      const btn = new THREE.MeshPhysicalMaterial({ color: '#d9ad5b', metalness: 1, roughness: 0.3 });
      for (const y of [1.23, 1.13, 1.03]) out.push(surfaceDetail(rig, btn, 'bottone', 0.0, y, EASE.giacca));
    }
    for (const side of ['Left', 'Right'] as const) out.push(sleeve(rig, mat, side, 0.012, len, 'manica-giacca', 0.003));
    return out;
  }

  private bottom(a: Aspetto): THREE.Object3D[] {
    const s = a.sotto;
    const mat = fabricMaterial(s.colore, s.tessuto);
    if (s.modello === 'gonna') return [skirt(this.rig, mat, 'gonna')];
    return [trousers(this.rig, mat, s.modello === 'ampi' ? 0.105 : 0.054, 'pantaloni')];
  }
}
