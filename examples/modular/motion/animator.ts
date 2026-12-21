/**
 * Animatore: applica le clip allo scheletro, ogni fotogramma, indipendentemente da ciò che Claudia indossa.
 *
 *   posa di riposo (bind)  ×  rotazione della clip (con dissolvenza tra due clip)  ×  strati procedurali
 *                                                                          (respiro, apertura mani, coda)
 * Le rotazioni delle clip sono nello spazio del personaggio: per ogni osso guidato si calcola la rotazione
 * locale rispetto al padre già animato. Le ossa non guidate restano nella loro posa di riposo.
 */
import * as THREE from 'three';
import { FACE_MORPHS, FINGERS } from '../rig/contract';
import type { Rig } from '../rig/skeleton';
import type { Head } from '../body/head';
import { CLAUDIA_IDENTITY as ID } from '../identity/claudia';
import { sampleBone, sampleScalar, type Clip3D } from './retarget';

interface Track { clip: Clip3D; start: number; loop: boolean }

export class Animator {
  private restLocal = new Map<string, THREE.Quaternion>();
  private restWorld = new Map<string, THREE.Quaternion>();
  private cur: Track | null = null;
  private prev: Track | null = null;
  private fadeStart = 0;
  private fadeMs = 0;
  private headPrev = new THREE.Quaternion();
  private spring = { x: 0, z: 0, vx: 0, vz: 0 };
  /** oscillazione della coda attiva (solo con la coda) */
  springs = true;
  /** tempo di riproduzione della clip corrente (s) */
  time = 0;
  timeScale = 1;

  constructor(private rig: Rig, private head: Head) {
    for (const b of rig.skeleton.bones) {
      this.restLocal.set(b.name, b.quaternion.clone());
      const q = new THREE.Quaternion();
      rig.restWorld.get(b.name)!.decompose(new THREE.Vector3(), q, new THREE.Vector3());
      this.restWorld.set(b.name, q);
    }
  }

  get current(): Clip3D | null {
    return this.cur?.clip ?? null;
  }

  play(clip: Clip3D, now: number, crossfadeMs: number, loop = false) {
    this.prev = this.cur ? { ...this.cur } : null;
    this.fadeStart = now;
    this.fadeMs = this.prev ? crossfadeMs : 0;
    this.cur = { clip, start: now, loop };
  }

  /** true se la clip corrente è finita (e non è in loop) */
  ended(now: number) {
    const c = this.cur;
    return !!c && !c.loop && (now - c.start) / 1000 * this.timeScale >= c.clip.duration;
  }

  private t(track: Track, now: number) {
    const t = ((now - track.start) / 1000) * this.timeScale;
    return track.loop ? t % track.clip.duration : Math.min(t, track.clip.duration);
  }

  update(now: number, dt: number) {
    const w = this.fadeMs > 0 ? THREE.MathUtils.smoothstep((now - this.fadeStart) / this.fadeMs, 0, 1) : 1;
    if (w >= 1) this.prev = null;
    const tc = this.cur ? this.t(this.cur, now) : 0;
    const tp = this.prev ? this.t(this.prev, now) : 0;
    this.time = tc;
    const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
    const delta = (bone: string) => {
      const a = this.cur && sampleBone(this.cur.clip, bone, tc, qa) ? qa : qa.identity();
      if (!this.prev) return a;
      const b = sampleBone(this.prev.clip, bone, tp, qb) ? qb : qb.identity();
      return b.slerp(a, w);
    };
    const scalar = (pick: (c: Clip3D) => Float32Array | undefined, stride = 1, off = 0, dflt = 0) => {
      const va = this.cur && pick(this.cur.clip) ? sampleScalar(pick(this.cur.clip)!, this.cur.clip, tc, stride, off) : dflt;
      if (!this.prev) return va;
      const vb = pick(this.prev.clip) ? sampleScalar(pick(this.prev.clip)!, this.prev.clip, tp, stride, off) : dflt;
      return vb + (va - vb) * w;
    };

    // respiro: lieve, sempre (anche durante i gesti)
    const breath = Math.sin((now / 1000) * ((Math.PI * 2) / 4.2));
    const charQ = new Map<string, THREE.Quaternion>();
    const open = { Left: scalar((c) => c.open.Left), Right: scalar((c) => c.open.Right) };
    for (const b of this.rig.skeleton.bones) {
      const parent = b.parent && (b.parent as THREE.Bone).isBone ? charQ.get(b.parent.name)! : new THREE.Quaternion();
      let local: THREE.Quaternion;
      const driven = this.cur?.clip.bones[b.name] || this.prev?.clip.bones[b.name];
      if (driven) {
        const world = delta(b.name).clone().multiply(this.restWorld.get(b.name)!);
        local = parent.clone().invert().multiply(world);
      } else local = this.restLocal.get(b.name)!.clone();
      // strati procedurali
      if (b.name === 'Spine1' || b.name === 'Spine2') local.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.006 * breath));
      const fm = /^(Left|Right)Hand(Thumb|Index|Middle|Ring|Pinky)(\d)$/.exec(b.name);
      if (fm) {
        // mano aperta nel saluto: le dita si distendono (la curvatura di riposo va verso 0) e si allargano appena
        const o = open[fm[1] as 'Left' | 'Right'];
        const k = Number(fm[3]) - 1;
        const curl = fm[2] === 'Thumb' ? 0.15 : 0.32 + 0.12 * k;
        local.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), curl * o * 0.9));
        if (k === 0 && fm[2] !== 'Thumb') {
          const spread = { Index: 1, Middle: 0.2, Ring: -0.5, Pinky: -1 }[fm[2] as 'Index'] * 0.07 * o * (fm[1] === 'Left' ? -1 : 1);
          local.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), spread));
        }
      }
      if (b.name.startsWith('Hair') && b.name !== 'Hair0' && this.springs) {
        local.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(this.spring.x * 0.6, 0, this.spring.z * 0.6)));
      }
      b.quaternion.copy(local);
      charQ.set(b.name, parent.clone().multiply(local));
    }
    // molla della coda: reagisce alla velocità angolare della testa (nello spazio della testa)
    const hq = charQ.get('Head')!;
    if (dt > 0 && dt < 0.2) {
      const d = hq.clone().multiply(this.headPrev.clone().invert());
      const e = new THREE.Euler().setFromQuaternion(d);
      const k = 60, damp = 7;
      const tx = THREE.MathUtils.clamp(-e.x / dt * 0.05, -0.25, 0.25), tz = THREE.MathUtils.clamp(-e.z / dt * 0.05 - e.y / dt * 0.03, -0.25, 0.25);
      const s = this.spring;
      s.vx += (k * (tx - s.x) - damp * s.vx) * dt;
      s.vz += (k * (tz - s.z) - damp * s.vz) * dt;
      s.x += s.vx * dt;
      s.z += s.vz * dt;
    }
    this.headPrev.copy(hq);

    // volto
    for (const m of FACE_MORPHS) {
      const dflt = m.startsWith('mouthSmile') ? ID.face.restSmile : 0;
      this.head.set(m, scalar((c) => c.morphs[m], 1, 0, dflt));
    }
    this.head.look(scalar((c) => c.gaze, 2, 0), scalar((c) => c.gaze, 2, 1));
    void FINGERS;
  }
}
