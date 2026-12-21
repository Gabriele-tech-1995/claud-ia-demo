/**
 * AvatarController — API TypeScript per comandare il personaggio da codice.
 *
 *   const ctl = new AvatarController(config);
 *   ctl.on('clipend', e => …);
 *   await ctl.play('greet');            // riproduzione singola
 *   ctl.loop('talk');                   // riproduzione in loop
 *   ctl.setState('LISTENING');          // regia semantica (transizioni automatiche)
 *
 * Il controller può essere creato prima del canvas: i comandi impartiti prima di attach() vengono applicati
 * appena il motore è pronto (solo l'ultimo stato o l'ultima clip richiesta). Con <ClaudiaAvatar> attach/detach
 * sono gestiti dal componente.
 */
import type { AvatarConfig, ClipConfig, Choreography } from '../config/types';
import { CLAUDIA_CHOREOGRAPHY } from '../config/claudia';
import { StackedAlphaPlayer } from '../engine/StackedAlphaPlayer';
import type { PlayOutcome } from '../engine/types';
import { Emitter } from './emitter';
import { StateDirector, type DirectorHost } from './StateDirector';
import type { AvatarEventMap, AvatarState, ControllerOptions, PlayOptions } from './types';

/** le clip non essenziali si scaricano dopo questo silenzio (nessun tocco né tasto) */
const LAZY_QUIET_MS = 8000;

type Pending = { kind: 'state'; state: AvatarState; resolve: () => void } | { kind: 'play'; name: string; opts: PlayOptions; resolve: (o: PlayOutcome) => void };

export class AvatarController {
  private readonly emitter = new Emitter<AvatarEventMap>();
  private clips = new Map<string, ClipConfig>();
  private choreography: Choreography;
  private player: StackedAlphaPlayer | null = null;
  private grade: [number, number, number] = [1, 1, 1];
  private director: StateDirector;
  private opts: Required<ControllerOptions>;
  private pending: Pending | null = null;
  private clipState: AvatarState | null = null;
  private fadeAnim = 0;
  private idleHandle = 0;
  private generation = 0;
  private _ready = false;
  private _fallback = false;
  private _disposed = false;
  readonly frameWidth: number;
  readonly frameHeight: number;

  constructor(config: AvatarConfig, options: ControllerOptions = {}) {
    this.frameWidth = config.frameWidth ?? 720;
    this.frameHeight = config.frameHeight ?? 1280;
    this.opts = { reducedMotion: false, lazyStrategy: 'idle', ...options };
    this.choreography = { ...CLAUDIA_CHOREOGRAPHY, ...config.choreography };
    for (const c of config.clips) this.addClip(c);
    this.director = new StateDirector(this.createHost(), this.choreography, this.opts.reducedMotion);
  }

  // ───────────────────────────── eventi ─────────────────────────────

  /** Registra un ascoltatore; restituisce la funzione per rimuoverlo. */
  on<K extends keyof AvatarEventMap>(type: K, fn: (payload: AvatarEventMap[K]) => void) {
    return this.emitter.on(type, fn);
  }
  once<K extends keyof AvatarEventMap>(type: K, fn: (payload: AvatarEventMap[K]) => void) {
    return this.emitter.once(type, fn);
  }
  off<K extends keyof AvatarEventMap>(type: K, fn: (payload: AvatarEventMap[K]) => void) {
    this.emitter.off(type, fn);
  }

  // ─────────────────────────── configurazione ───────────────────────────

  /** Aggiunge (o sostituisce) una clip a runtime. */
  addClip(clip: ClipConfig) {
    if (!clip.name || !clip.src) throw new Error('ClipConfig richiede name e src');
    this.clips.set(clip.name, clip);
    this.player?.register([{ name: clip.name, src: clip.src }]);
  }

  /** Nomi delle clip configurate, nell'ordine di configurazione. */
  get clipNames(): string[] {
    return [...this.clips.keys()];
  }

  getClip(name: string): ClipConfig | undefined {
    return this.clips.get(name);
  }

  /** Modifica la regia semantica (es. sostituire le clip di parlato). */
  setChoreography(patch: Partial<Choreography>) {
    Object.assign(this.choreography, patch);
  }

  setReducedMotion(reduced: boolean) {
    this.opts.reducedMotion = reduced;
    this.director.setReducedMotion(reduced);
  }

  // ───────────────────────────── stato ─────────────────────────────

  get ready() {
    return this._ready;
  }
  get attached() {
    return !!this.player;
  }
  get isFallback() {
    return this._fallback;
  }
  get disposed() {
    return this._disposed;
  }
  /** ultimo stato semantico richiesto */
  get state(): AvatarState {
    return this.director.current;
  }
  get currentClip(): string | null {
    return this.player?.playing ?? null;
  }
  get isLooping() {
    return this.player?.looping ?? false;
  }
  get progress() {
    return this.player?.progress ?? 0;
  }
  isLoaded(name: string) {
    return this.player?.isLoaded(name) ?? false;
  }

  // ─────────────────────────── ciclo di vita ───────────────────────────

  /**
   * Collega il controller a un canvas e avvia il precaricamento.
   * Restituisce false (ed emette `fallback`) se WebGL non è disponibile.
   * @param ownsCanvas true se il canvas è dedicato: al detach il contesto WebGL viene rilasciato.
   */
  attach(canvas: HTMLCanvasElement, ownsCanvas = false): boolean {
    if (this._disposed) throw new Error('AvatarController rilasciato');
    this.detach();
    const gen = ++this.generation;
    let player: StackedAlphaPlayer;
    try {
      player = new StackedAlphaPlayer(
        canvas,
        this.frameWidth,
        this.frameHeight,
        {
          onStart: (name, loop) => this.emitter.emit('clipstart', { name, loop, state: this.clipState }),
          onEnd: (name, outcome) => this.emitter.emit('clipend', { name, outcome, state: this.clipState }),
          onLoop: (name, iteration) => this.emitter.emit('cliploop', { name, iteration }),
          onLoad: (name) => this.emitter.emit('load', { name }),
          onError: (name, error, fatal) => {
            this.emitter.emit('error', { name, error, fatal });
            if (fatal) this.enterFallback('Contesto WebGL non ripristinabile', error);
          },
          onBlocked: (name) => this.emitter.emit('blocked', { name }),
          onFirstFrame: () => this.emitter.emit('firstframe', {}),
          onFrame: (name, time) => this.emitter.emit('frame', { name, time }),
        },
        ownsCanvas,
      );
    } catch (e) {
      const error = e instanceof Error ? e : new Error(String(e));
      this.emitter.emit('error', { name: null, error, fatal: true });
      this.enterFallback('WebGL non disponibile', error);
      return false;
    }
    this.player = player;
    player.setGrade(...this.grade);
    this._fallback = false;
    player.register([...this.clips.values()].map((c) => ({ name: c.name, src: c.src })));
    player.fade = this.director.current === 'OFFSTAGE' && !this.pending ? 0 : 1;
    void this.preloadEager(gen);
    return true;
  }

  /** Scollega il canvas e rilascia video e risorse WebGL. Il controller resta riutilizzabile con attach(). */
  detach() {
    this.generation++;
    this.director.cancel();
    cancelAnimationFrame(this.fadeAnim);
    this.cancelIdle();
    this.player?.dispose();
    this.player = null;
    this._ready = false;
  }

  /** Rilascio definitivo: risorse, timer e ascoltatori. */
  dispose() {
    if (this._disposed) return;
    this.detach();
    this.director.dispose();
    this.dropPending('stopped');
    this._disposed = true;
    this.emitter.clear();
  }

  private enterFallback(reason: string, error?: Error) {
    if (this._fallback) return;
    this._fallback = true;
    // uno stato in attesa del motore non partirà più: chi lo aspetta non deve restare appeso
    if (this.pending?.kind === 'state') this.dropPending('error');
    this.emitter.emit('fallback', { reason, error });
  }

  // ─────────────────────────── precaricamento ───────────────────────────

  /**
   * Caricamento a priorità: le clip «eager» si scaricano UNA ALLA VOLTA, nell'ordine di configurazione (per
   * Claudia: entrata, riposo, saluto), e la successiva parte solo quando la precedente è arrivata per intero.
   * Così su una rete lenta la prima clip non divide la banda con le altre. Il controller è pronto (`ready`)
   * appena la prima clip è utilizzabile; le altre continuano a scaricarsi dietro.
   * Poi, solo se la rete lo consente (niente risparmio dati né rete lenta) e la pagina è in vista, le clip «lazy»
   * si scaricano una alla volta nei momenti di inattività; altrimenti arrivano solo quando servono (play()).
   */
  private async preloadEager(gen: number) {
    const eager = [...this.clips.values()].filter((c) => c.preload === 'eager').map((c) => c.name);
    const loaded: string[] = [];
    const failed: string[] = [];
    let n = 0;
    for (const name of eager) {
      if (gen !== this.generation || !this.player) return;
      const player = this.player;
      if (!player.isLoaded(name)) {
        try {
          await player.load(name);
          loaded.push(name);
        } catch {
          failed.push(name);
        }
      } else loaded.push(name);
      if (gen !== this.generation) return;
      this.emitter.emit('progress', { loaded: ++n, total: eager.length, name });
      if (!this._ready) this.markReady(loaded, failed);
      // la prossima clip parte quando questa è tutta arrivata (o dopo 25 s: non si resta bloccati per sempre)
      if (player.isLoaded(name)) await player.whenBuffered(name, 25000);
    }
    if (gen !== this.generation) return;
    if (!this._ready) this.markReady(loaded, failed);
    if (eager.length > 0 && failed.length === eager.length)
      this.enterFallback('Nessuna clip principale caricata', new Error(`clip non caricate: ${failed.join(', ')}`));
    if (this.opts.lazyStrategy === 'idle') this.scheduleLazy(gen);
  }

  private markReady(loaded: string[], failed: string[]) {
    this._ready = true;
    this.emitter.emit('ready', { loaded: [...loaded], failed: [...failed] });
    this.flushPending();
  }

  /** scarica le clip 'lazy' una alla volta quando il browser è inattivo, la pagina è in vista e la rete lo consente */
  private scheduleLazy(gen: number) {
    const queue = [...this.clips.values()].filter((c) => (c.preload ?? 'lazy') === 'lazy').map((c) => c.name);
    // «inattività» vera: nessun tocco né tasto da LAZY_QUIET_MS (chi sta usando la pagina ha la banda tutta per sé)
    let last = performance.now();
    const touch = () => (last = performance.now());
    window.addEventListener('pointerdown', touch, { passive: true });
    window.addEventListener('keydown', touch);
    const stop = () => {
      window.removeEventListener('pointerdown', touch);
      window.removeEventListener('keydown', touch);
    };
    const next = () => {
      if (gen !== this.generation || !this.player) return stop();
      if (!networkAllowsPrefetch()) return stop(); // rete lenta o risparmio dati: le clip arriveranno solo al bisogno
      const quiet = performance.now() - last;
      if (document.hidden || quiet < LAZY_QUIET_MS) return void setTimeout(() => this.whenIdle(next), document.hidden ? 2000 : LAZY_QUIET_MS - quiet);
      const name = queue.shift();
      if (!name) return stop();
      const player = this.player;
      if (player.isBuffered(name)) return next();
      player
        .load(name)
        .then(() => player.whenBuffered(name, 25000))
        .catch(() => undefined)
        .finally(() => this.whenIdle(next));
    };
    this.whenIdle(next);
  }

  private whenIdle(fn: () => void) {
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
    this.idleHandle = w.requestIdleCallback ? w.requestIdleCallback(fn, { timeout: 2000 }) : window.setTimeout(fn, 300);
  }

  private cancelIdle() {
    const w = window as Window & { cancelIdleCallback?: (h: number) => void };
    if (w.cancelIdleCallback) w.cancelIdleCallback(this.idleHandle);
    clearTimeout(this.idleHandle);
  }

  /** luce della scena sul personaggio: moltiplicatori r, g, b (1 = neutro); vale anche per le clip future */
  setGrade(r: number, g: number, b: number) {
    this.grade = [r, g, b];
    this.player?.setGrade(r, g, b);
  }

  /** quanta parte della clip è già scaricata (0..1) */
  bufferedFraction(name: string) {
    return this.player?.bufferedFraction(name) ?? 0;
  }

  /** vero se la clip è scaricata per intero: si può riprodurre senza attese di rete */
  isBuffered(name: string) {
    return this.player?.isBuffered(name) ?? false;
  }

  /** Annulla il download di una clip (es. un'entrata a cui si rinuncia) e lascia la banda alle altre. */
  cancelLoad(name: string) {
    return this.player?.cancel(name) ?? false;
  }

  /** Scarica subito le clip indicate (default: tutte). Si risolve quando sono pronte; rifiuta se una fallisce. */
  async preload(names: string[] = this.clipNames): Promise<void> {
    if (!this.player) throw new Error('controller non collegato a un canvas');
    await Promise.all(names.map((n) => this.player!.load(n)));
  }

  /** Libera la memoria di una clip non in uso (verrà riscaricata al bisogno). */
  unload(name: string) {
    return this.player?.unload(name) ?? false;
  }

  private flushPending() {
    const p = this.pending;
    this.pending = null;
    if (!p) return;
    if (p.kind === 'state') void this.setState(p.state).then(p.resolve);
    else void this.play(p.name, p.opts).then(p.resolve);
  }

  /** Scarta il comando in attesa del motore, chiudendo la sua Promise (una richiesta più recente lo sostituisce). */
  private dropPending(outcome: PlayOutcome) {
    const p = this.pending;
    this.pending = null;
    if (!p) return;
    if (p.kind === 'play') p.resolve(outcome);
    else p.resolve();
  }

  // ─────────────────────────── comandi manuali ───────────────────────────

  /**
   * Riproduce una clip una volta (o in loop con { loop: true }). Sospende la regia semantica in corso.
   * Si risolve con l'esito: 'ended' | 'interrupted' | 'stopped' | 'error'.
   */
  play(name: string, opts: PlayOptions = {}): Promise<PlayOutcome> {
    if (!this.clips.has(name)) {
      const error = new Error(`clip "${name}" non configurata`);
      this.emitter.emit('error', { name, error, fatal: false });
      return Promise.resolve('error');
    }
    this.director.cancel();
    return this.playInternal(name, opts, null);
  }

  /** Riproduce una clip in loop finché un altro comando non la interrompe. */
  loop(name: string, opts: Omit<PlayOptions, 'loop'> = {}): Promise<PlayOutcome> {
    return this.play(name, { ...opts, loop: true });
  }

  /** Ferma l'animazione sul fotogramma corrente (per clip che terminano sulla posa di riposo: la posa master). */
  stop() {
    this.director.cancel();
    this.player?.stop();
  }

  /** Esegue una sequenza di clip una dopo l'altra; si interrompe al primo esito diverso da 'ended'. */
  async sequence(names: string[], opts: PlayOptions = {}): Promise<PlayOutcome> {
    for (const n of names) {
      const out = await this.play(n, opts);
      if (out !== 'ended') return out;
    }
    return 'ended';
  }

  /** Mostra/nasconde il personaggio con una dissolvenza di `ms` millisecondi (0 = immediato). */
  setVisible(visible: boolean, ms = 0) {
    const p = this.player;
    this.emitter.emit('visibility', { visible });
    if (!p) return;
    cancelAnimationFrame(this.fadeAnim);
    const to = visible ? 1 : 0;
    if (ms <= 0) {
      p.fade = to;
      return;
    }
    const from = p.fade;
    const t0 = performance.now();
    const step = () => {
      const k = Math.min(1, (performance.now() - t0) / ms);
      p.fade = from + (to - from) * k * k * (3 - 2 * k);
      if (k < 1) this.fadeAnim = requestAnimationFrame(step);
    };
    this.fadeAnim = requestAnimationFrame(step);
  }

  private playInternal(name: string, opts: PlayOptions, state: AvatarState | null): Promise<PlayOutcome> {
    const c = this.clips.get(name);
    if (!c) {
      this.emitter.emit('error', { name, error: new Error(`clip "${name}" non configurata`), fatal: false });
      return Promise.resolve('error');
    }
    const merged = { loop: opts.loop ?? c.loop ?? false, crossfade: opts.crossfade ?? c.crossfade ?? 250, rate: opts.rate ?? c.rate ?? 1, blank: opts.blank ?? false, start: opts.start ?? 0 };
    if (!this.player || this._fallback) {
      if (this._fallback) return Promise.resolve('error');
      // non ancora collegato: si conserva solo l'ultima richiesta
      this.dropPending('interrupted');
      return new Promise((resolve) => (this.pending = { kind: 'play', name, opts: merged, resolve }));
    }
    if (this.player.fade === 0 && state === null) this.player.fade = 1;
    this.clipState = state;
    return this.player.play(name, merged);
  }

  // ─────────────────────────── regia semantica ───────────────────────────

  /**
   * Porta il personaggio in uno stato semantico; transizioni, alternanza del parlato e micro-vita sono
   * automatiche. Si risolve quando la sequenza principale dello stato è terminata.
   */
  setState(state: AvatarState): Promise<void> {
    if (!this.player || !this._ready) {
      // motore non ancora pronto: lo stato parte appena lo è, e la Promise si risolve quando la sua sequenza
      // principale è davvero finita (chi aspetta la fine dell'entrata non va avanti prima che sia cominciata)
      this.dropPending('interrupted');
      return new Promise<void>((resolve) => (this.pending = { kind: 'state', state, resolve }));
    }
    const prev = this.director.current;
    const p = this.director.setState(state);
    this.emitter.emit('statechange', { state, prev });
    return p;
  }

  /** Da quale secondo parte la clip di entrata alla prossima INTRO (default 0: per intero). */
  setIntroStart(seconds: number) {
    this.director.introStart = Math.max(0, seconds);
  }

  /** In SPEAKING le clip di parlato si alternano solo mentre il parlato è attivo (es. durante la sintesi vocale). */
  setSpeaking(on: boolean) {
    this.director.setSpeaking(on);
  }

  /**
   * In scena senza entrata: il personaggio compare direttamente nella posa di riposo (rete lenta, movimento
   * ridotto). Con il movimento ridotto non parte alcuna clip: resta l'immagine statica della posa neutra.
   */
  arriveStill(): Promise<void> {
    this.dropPending('interrupted');
    const prev = this.director.current;
    const p = this.director.arriveStill();
    this.emitter.emit('statechange', { state: 'IDLE', prev });
    return p;
  }

  /** Riporta il personaggio fuori scena e rende di nuovo disponibile il gesto firma. */
  reset() {
    const prev = this.director.current;
    this.director.reset();
    this.emitter.emit('statechange', { state: 'OFFSTAGE', prev });
  }

  /** interfaccia usata dalla regia */
  private createHost(): DirectorHost {
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    const self = this;
    return {
      playClip: (name, opts, state) => self.playInternal(name, opts, state),
      stopClip: () => self.player?.stop(),
      setVisible: (v) => {
        if (!self.player) return;
        if (self.player.fade > 0 !== v) self.emitter.emit('visibility', { visible: v });
        cancelAnimationFrame(self.fadeAnim);
        self.player.fade = v ? 1 : 0;
      },
      get currentClip() {
        return self.player?.playing ?? null;
      },
      get currentProgress() {
        return self.player?.progress ?? 0;
      },
      clipDuration: (name) => self.player?.duration(name) ?? NaN,
    };
  }
}

/** niente scaricamenti anticipati con il risparmio dati attivo o su una rete lenta (Network Information API, dove c'è) */
function networkAllowsPrefetch(): boolean {
  const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (!c) return true;
  if (c.saveData) return false;
  return !['slow-2g', '2g', '3g'].includes(c.effectiveType ?? '');
}
