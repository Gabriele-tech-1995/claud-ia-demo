/**
 * Adattatore della regia per l'avatar 3D: espone la STESSA interfaccia del controller video (`RegiaHost`),
 * così `Regia` (examples/roots/direction/Regia.ts) e `CueDirector` funzionano senza modifiche con entrambi.
 *
 *   Regia ──▶ CueDirector ──▶ RegiaHost ─┬─ AvatarController (video, Roots oggi)
 *                                         └─ Avatar3DHost (questo file: scheletro + guardaroba)
 *
 * Nomi delle clip identici a quelli video (riposo, riposo2, saluto, ascolto, spiegazione, sorriso, errore);
 * «entrata» non esiste in 3D (la camminata non è ricostruibile dai video): isLoaded('entrata') = false.
 */
import { Emitter } from '../../../src/controller/emitter';
import type { AvatarEventMap, AvatarState, PlayOptions, PlayOutcome } from '../../../src/controller/types';
import type { RegiaHost } from '../../roots/direction/Regia';
import type { Animator } from '../motion/animator';
import type { Clip3D } from '../motion/retarget';

interface Playing { name: string; resolve: (o: PlayOutcome) => void; loop: boolean }

export class Avatar3DHost implements RegiaHost {
  private emitter = new Emitter<AvatarEventMap>();
  private _state: AvatarState = 'OFFSTAGE';
  private playing: Playing | null = null;
  private idleToken = 0;
  private lastGlance = -Infinity;
  private lastIdle = '';
  visible = true;
  opacity = 1;
  private fade: { from: number; to: number; t0: number; ms: number } | null = null;

  constructor(private anim: Animator, private clips: Map<string, Clip3D>, private now: () => number = () => performance.now()) {}

  get state() {
    return this._state;
  }

  isLoaded(name: string) {
    return this.clips.has(name);
  }

  on<K extends keyof AvatarEventMap>(type: K, fn: (p: AvatarEventMap[K]) => void) {
    return this.emitter.on(type, fn);
  }

  play(name: string, opts: PlayOptions = {}): Promise<PlayOutcome> {
    this.idleToken++; // un comando diretto ferma il riposo vivo
    return this.start(name, opts, null);
  }

  private start(name: string, opts: PlayOptions, state: AvatarState | null): Promise<PlayOutcome> {
    const clip = this.clips.get(name);
    if (!clip) {
      this.emitter.emit('error', { name, error: new Error(`clip "${name}" non disponibile in 3D`), fatal: false });
      return Promise.resolve('error');
    }
    if (this.playing) {
      const p = this.playing;
      this.playing = null;
      this.emitter.emit('clipend', { name: p.name, outcome: 'interrupted', state });
      p.resolve('interrupted');
    }
    this.anim.timeScale = opts.rate ?? 1;
    this.anim.play(clip, this.now(), opts.crossfade ?? 250, !!opts.loop);
    return new Promise<PlayOutcome>((resolve) => {
      this.playing = { name, resolve, loop: !!opts.loop };
      this.emitter.emit('clipstart', { name, loop: !!opts.loop, state });
    });
  }

  async setState(state: AvatarState): Promise<void> {
    const prev = this._state;
    this._state = state;
    if (prev !== state) this.emitter.emit('statechange', { state, prev });
    const tok = ++this.idleToken;
    if (state === 'OFFSTAGE') return this.setVisible(false, 300);
    if (state === 'INTRO' || state === 'GREETING') {
      this.setVisible(true, 400);
      this._state = 'GREETING';
      await this.start('saluto', { crossfade: 300 }, 'GREETING');
      if (tok !== this.idleToken) return;
      return this.setState('IDLE');
    }
    // IDLE e gli altri stati: riposo vivo (riposo / riposo2 alternati: il 2 non due volte di fila, al massimo ogni 18 s)
    void this.idleLoop(tok);
  }

  private async idleLoop(tok: number) {
    while (tok === this.idleToken) {
      const t = this.now();
      const glance = this.lastIdle !== 'riposo2' && t - this.lastGlance > 18000 && Math.random() < 0.35;
      const name = glance ? 'riposo2' : 'riposo';
      if (glance) this.lastGlance = t;
      this.lastIdle = name;
      const out = await this.start(name, { crossfade: 260 }, 'IDLE');
      if (out !== 'ended') return;
    }
  }

  setVisible(visible: boolean, ms = 0) {
    this.visible = visible;
    this.emitter.emit('visibility', { visible });
    this.fade = { from: this.opacity, to: visible ? 1 : 0, t0: this.now(), ms: Math.max(ms, 1) };
  }

  /** da chiamare a ogni fotogramma, dopo Animator.update */
  tick() {
    const t = this.now();
    if (this.fade) {
      const k = Math.min(1, (t - this.fade.t0) / this.fade.ms);
      this.opacity = this.fade.from + (this.fade.to - this.fade.from) * k;
      if (k >= 1) this.fade = null;
    }
    const p = this.playing;
    if (!p) return;
    this.emitter.emit('frame', { name: p.name, time: this.anim.time });
    if (this.anim.ended(t)) {
      this.playing = null;
      this.emitter.emit('clipend', { name: p.name, outcome: 'ended', state: this._state });
      p.resolve('ended');
    }
  }

  dispose() {
    this.idleToken++;
    this.emitter.clear();
  }
}
