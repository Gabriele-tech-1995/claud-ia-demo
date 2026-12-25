/**
 * StackedAlphaPlayer — motore di riproduzione video, indipendente da React e dalla logica d'interfaccia.
 *
 * Riproduce clip H.264 "stacked alpha" (colore premoltiplicato nella metà superiore del fotogramma,
 * maschera alfa in scala di grigi nella metà inferiore) su un canvas WebGL con trasparenza reale.
 * Non serve alcun codec con canale alfa: funziona su Chrome, Edge, Firefox, Safari macOS e Safari iOS.
 *
 * Raccordi: ogni clip del personaggio inizia e finisce sulla stessa posa di riposo, quindi passare da una clip
 * all'altra al termine è invisibile. Se una clip viene interrotta a metà, il motore esegue una dissolvenza
 * incrociata (smoothstep) dal fotogramma corrente al primo fotogramma valido della clip successiva.
 *
 * Il motore non conosce stati, chat o voce: espone solo load / play / stop / fade / dispose ed eventi.
 */
import { FRAGMENT_SHADER, VERTEX_SHADER } from './shaders';
import type { EngineClipSource, EngineEvents, EnginePlayOptions, PlayOutcome } from './types';

interface Layer {
  video: HTMLVideoElement;
  name: string;
  loop: boolean;
  iteration: number;
  resolve: ((o: PlayOutcome) => void) | null;
}

/** tempo massimo di attesa del caricamento prima di proseguire comunque (iOS può ignorare preload) */
const LOAD_TIMEOUT_MS = 4000;
/** margine per considerare una clip "a metà" (e quindi da dissolvere) */
const EDGE_S = 0.08;
/**
 * Caricare un fotogramma video nella texture (texImage2D) è l'operazione più costosa del motore: misurata, è circa
 * il 70% del tempo del processore su un telefono lento. Si carica quindi solo quando il video ha davvero un
 * fotogramma nuovo (requestVideoFrameCallback), non a ogni ridisegno dello schermo. Dove il browser non lo offre,
 * il tempo del video viene contato a passi di 1/30 s; e se i fotogrammi annunciati si fermassero mentre il video
 * avanza, dopo due passi si carica comunque (mai un'immagine ferma).
 */
const UPLOAD_STEP_S = 1 / 30;
/**
 * Rete di sicurezza: una clip che dovrebbe scorrere ma resta ferma (rete caduta a metà, decoder sospeso dal
 * sistema). Dopo STALL_NUDGE_MS si riprova a farla partire; dopo STALL_GIVE_UP_MS la clip si chiude con esito
 * 'error', così la regia torna al riposo invece di lasciare il personaggio fermo a metà gesto.
 */
const STALL_NUDGE_MS = 1500;
const STALL_GIVE_UP_MS = 4000;

export class StackedAlphaPlayer {
  readonly canvas: HTMLCanvasElement;
  readonly clipW: number;
  readonly clipH: number;

  private gl!: WebGLRenderingContext;
  private prog!: WebGLProgram;
  private buf: WebGLBuffer | null = null;
  private texA!: WebGLTexture;
  private texB!: WebGLTexture;
  private uMix: WebGLUniformLocation | null = null;
  private uHasB: WebGLUniformLocation | null = null;
  private uFade: WebGLUniformLocation | null = null;
  private uGrade: WebGLUniformLocation | null = null;
  /** bilanciamento del colore (moltiplicatori r, g, b) e se va ridisegnato anche a fotogramma fermo */
  private grade: [number, number, number] = [1, 1, 1];
  private gradeDirty = false;

  private sources = new Map<string, EngineClipSource>();
  private videos = new Map<string, HTMLVideoElement>();
  private loading = new Map<string, Promise<void>>();
  /** video ancora in download (non ancora in `videos`): per misurare quanto ne è arrivato o annullarlo */
  private inflight = new Map<string, HTMLVideoElement>();
  /** download annullati: la Promise di load() si rifiuta invece di registrare il video */
  private cancelled = new WeakSet<HTMLVideoElement>();
  private objectUrls = new Map<string, string>();

  private current: Layer | null = null;
  private previous: { tex: WebGLTexture; until: number; start: number; waiting: boolean } | null = null;
  /** ultimo fotogramma caricato in texA: evita upload ridondanti (24 fps contro 60 Hz) */
  private uploaded: { v: HTMLVideoElement; t: number; n: number | undefined } | null = null;
  /** fotogrammi presentati per video (requestVideoFrameCallback, dove esiste) */
  private frames = new WeakMap<HTMLVideoElement, number>();
  /** dopo un cambio clip, finché il seek a 0 non è completato texA non contiene un fotogramma valido */
  private seeking = false;
  private drewZero = false;
  /** canvas tenuto vuoto finché la clip corrente non ha caricato il suo primo fotogramma */
  private blank = false;
  private lastFade = -1;
  private firstFrameSent = false;
  private playToken = 0;
  private raf = 0;
  private lost = false;
  private disposed = false;
  private blockedRetry: (() => void) | null = null;
  private pausedByVisibility = false;
  /** sorveglianza della clip ferma: ultimo tempo visto, da quando è fermo, ultimo giro del ciclo di disegno */
  private stall: { layer: Layer | null; t: number; since: number; nudged: boolean } = { layer: null, t: -1, since: 0, nudged: false };
  private lastTick = 0;
  /** clip che il browser non ha lasciato partire: la sua «durata» è già contata da un timer, non è una clip ferma */
  private blockedLayer: Layer | null = null;
  private readonly ownsCanvas: boolean;
  private readonly ev: EngineEvents;

  /** opacità globale 0..1 (uscita/entrata in scena) */
  fade = 1;

  /**
   * @param canvas   canvas di destinazione. Se `ownsCanvas` è true il contesto WebGL viene rilasciato
   *                 esplicitamente in dispose() (il canvas non deve essere riutilizzato).
   * @throws Error se WebGL non è disponibile o lo shader non compila (usare l'immagine di fallback).
   */
  constructor(canvas: HTMLCanvasElement, clipW: number, clipH: number, events: EngineEvents = {}, ownsCanvas = false) {
    this.canvas = canvas;
    this.clipW = clipW;
    this.clipH = clipH;
    this.ev = events;
    this.ownsCanvas = ownsCanvas;
    canvas.width = clipW;
    canvas.height = clipH;
    this.initGL();
    canvas.addEventListener('webglcontextlost', this.onLost);
    canvas.addEventListener('webglcontextrestored', this.onRestored);
    document.addEventListener('visibilitychange', this.onVisibility);
    this.tick = this.tick.bind(this);
    this.raf = requestAnimationFrame(this.tick);
  }

  // ───────────────────────────── WebGL ─────────────────────────────

  private initGL() {
    const gl = this.canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false });
    if (!gl) throw new Error('WebGL non disponibile');
    this.gl = gl;
    const sh = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
      return s;
    };
    const prog = gl.createProgram()!;
    const vs = sh(gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = sh(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) ?? 'link');
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    gl.useProgram(prog);
    this.prog = prog;
    const buf = gl.createBuffer();
    this.buf = buf;
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const mk = () => {
      const t = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      return t;
    };
    this.texA = mk();
    this.texB = mk();
    gl.uniform1i(gl.getUniformLocation(prog, 'a'), 0);
    gl.uniform1i(gl.getUniformLocation(prog, 'b'), 1);
    this.uMix = gl.getUniformLocation(prog, 'mixAB');
    this.uHasB = gl.getUniformLocation(prog, 'hasB');
    this.uFade = gl.getUniformLocation(prog, 'fade');
    this.uGrade = gl.getUniformLocation(prog, 'grade');
    gl.clearColor(0, 0, 0, 0);
    this.uploaded = null;
    this.lastFade = -1;
  }

  /** il contesto può essere perso (iOS in background, pressione di memoria): si attende il ripristino */
  private onLost = (e: Event) => {
    e.preventDefault();
    this.lost = true;
    this.ev.onContextLost?.();
  };

  private onRestored = () => {
    this.lost = false;
    this.previous = null;
    try {
      this.initGL();
      this.ev.onContextRestored?.();
    } catch (err) {
      this.ev.onError?.(null, toError(err), true);
    }
  };

  /** in background si mette in pausa il video corrente (batteria su mobile) e lo si riprende al ritorno */
  private onVisibility = () => {
    const v = this.current?.video;
    if (!v) return;
    if (document.hidden) {
      if (!v.paused) {
        v.pause();
        this.pausedByVisibility = true;
      }
    } else if (this.pausedByVisibility) {
      this.pausedByVisibility = false;
      v.play().catch(() => undefined);
    }
  };

  // ─────────────────────────── caricamento ───────────────────────────

  /** Dichiara le clip disponibili senza scaricarle. Una clip già registrata con lo stesso nome viene sostituita. */
  register(sources: EngineClipSource[]) {
    for (const s of sources) {
      const old = this.sources.get(s.name);
      if (old && old.src !== s.src) this.unload(s.name);
      this.sources.set(s.name, s);
    }
  }

  isRegistered(name: string) {
    return this.sources.has(name);
  }

  isLoaded(name: string) {
    return this.videos.has(name);
  }

  /**
   * Quanta parte della clip è già scaricata, dall'inizio (0..1). Una clip si può riprodurre senza fermarsi solo
   * quando è (quasi) tutta nel buffer: `isLoaded` diventa vero anche dopo LOAD_TIMEOUT_MS, a download in corso.
   */
  bufferedFraction(name: string): number {
    const v = this.videos.get(name) ?? this.inflight.get(name);
    if (!v || !(v.duration > 0) || !Number.isFinite(v.duration)) return 0;
    let end = 0;
    const b = v.buffered;
    for (let i = 0; i < b.length; i++) if (b.start(i) <= 0.1) end = Math.max(end, b.end(i));
    return Math.min(1, end / v.duration);
  }

  /** vero quando la clip è scaricata per intero (riproducibile senza attese di rete) */
  isBuffered(name: string) {
    return this.bufferedFraction(name) >= 0.98;
  }

  /** si risolve con true quando la clip è tutta scaricata, con false allo scadere di `timeoutMs` o se è annullata */
  whenBuffered(name: string, timeoutMs: number): Promise<boolean> {
    return new Promise((resolve) => {
      const t0 = performance.now();
      const check = () => {
        if (this.disposed || !(this.videos.has(name) || this.inflight.has(name) || this.loading.has(name))) return resolve(false);
        if (this.isBuffered(name)) return resolve(true);
        if (performance.now() - t0 >= timeoutMs) return resolve(false);
        setTimeout(check, 200);
      };
      check();
    });
  }

  /**
   * Annulla il download di una clip non in riproduzione e ne libera la memoria (es. l'entrata a cui si rinuncia
   * su una rete lenta: la banda va alle clip che servono davvero). Un load() successivo la riscarica.
   */
  cancel(name: string) {
    if (this.current?.name === name) return false;
    const v = this.inflight.get(name);
    if (v) {
      this.cancelled.add(v);
      this.inflight.delete(name);
      this.loading.delete(name);
      releaseVideo(v);
    }
    return v ? true : this.unload(name);
  }

  /**
   * Scarica una clip (idempotente: chiamate ripetute condividono la stessa Promise).
   * Si risolve quando il video è riproducibile, o dopo LOAD_TIMEOUT_MS (la clip finirà di caricarsi al play).
   * Si rifiuta se il video non è decodificabile o la rete fallisce.
   */
  load(name: string): Promise<void> {
    if (this.disposed) return Promise.reject(new Error('player rilasciato'));
    if (this.videos.has(name)) return Promise.resolve();
    const pending = this.loading.get(name);
    if (pending) return pending;
    const def = this.sources.get(name);
    if (!def) return Promise.reject(new Error(`clip "${name}" non registrata`));

    const p = (async () => {
      let url = def.src;
      // build a file unico: Safari non riproduce bene video data: (niente range request) → blob URL
      if (url.startsWith('data:')) {
        try {
          url = URL.createObjectURL(await (await fetch(url)).blob());
          this.objectUrls.set(name, url);
        } catch {
          /* si prova comunque con il data URI */
        }
      }
      const v = document.createElement('video');
      this.watchFrames(v);
      v.muted = true;
      v.defaultMuted = true;
      v.playsInline = true;
      v.setAttribute('playsinline', '');
      v.setAttribute('webkit-playsinline', '');
      v.setAttribute('muted', '');
      v.preload = 'auto';
      v.crossOrigin = 'anonymous';
      v.disablePictureInPicture = true;
      v.src = url;
      this.inflight.set(name, v);

      await new Promise<void>((res, rej) => {
        let settled = false;
        let timer = 0;
        const done = (err?: Error) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          v.removeEventListener('canplaythrough', onOk);
          v.removeEventListener('loadeddata', onData);
          v.removeEventListener('error', onErr);
          if (err) rej(err);
          else res();
        };
        const onOk = () => done();
        // alcuni browser mobili non emettono canplaythrough senza interazione: basta loadeddata
        const onData = () => setTimeout(onOk, 50);
        const onErr = () => done(new Error(this.cancelled.has(v) ? `clip "${name}" annullata` : `clip "${name}" non caricata (${mediaErrorText(v.error)})`));
        v.addEventListener('canplaythrough', onOk);
        v.addEventListener('loadeddata', onData);
        v.addEventListener('error', onErr);
        timer = window.setTimeout(onOk, LOAD_TIMEOUT_MS);
        v.load();
      });

      if (this.inflight.get(name) === v) this.inflight.delete(name);
      if (this.disposed || this.cancelled.has(v)) {
        releaseVideo(v);
        throw new Error(this.disposed ? 'player rilasciato' : `clip "${name}" annullata`);
      }
      // errori successivi (decodifica a metà, rete persa durante lo streaming)
      v.addEventListener('error', () => this.onVideoError(name, v));
      this.videos.set(name, v);
    })();

    this.loading.set(name, p);
    p.then(
      () => {
        if (this.loading.get(name) === p) this.loading.delete(name);
        this.ev.onLoad?.(name);
      },
      (err) => {
        const own = this.loading.get(name) === p;
        if (own) this.loading.delete(name);
        const u = this.objectUrls.get(name);
        if (u && own) {
          URL.revokeObjectURL(u);
          this.objectUrls.delete(name);
        }
        if (!this.disposed && own) this.ev.onError?.(name, toError(err), false);
      },
    );
    return p;
  }

  /** Libera il video di una clip non in riproduzione (memoria su mobile). Verrà riscaricato al prossimo play. */
  unload(name: string) {
    if (this.current?.name === name) return false;
    const v = this.videos.get(name);
    if (v) releaseVideo(v);
    this.videos.delete(name);
    const u = this.objectUrls.get(name);
    if (u) URL.revokeObjectURL(u);
    this.objectUrls.delete(name);
    return true;
  }

  private onVideoError(name: string, v: HTMLVideoElement) {
    if (this.disposed) return;
    this.ev.onError?.(name, new Error(`errore di riproduzione "${name}" (${mediaErrorText(v.error)})`), false);
    if (this.current?.video === v) this.finish('error');
    this.videos.delete(name);
  }

  // ─────────────────────────── riproduzione ───────────────────────────

  get playing() {
    return this.current?.name ?? null;
  }

  get looping() {
    return this.current?.loop ?? false;
  }

  /** progresso 0..1 della clip corrente */
  get progress() {
    const v = this.current?.video;
    return v && v.duration ? v.currentTime / v.duration : 0;
  }

  /** durata in secondi di una clip caricata (NaN se ignota) */
  duration(name: string) {
    return this.videos.get(name)?.duration ?? NaN;
  }

  /**
   * Avvia una clip; se non è ancora scaricata la scarica prima (il fotogramma corrente resta a schermo).
   * Se un'altra clip è a metà, dissolvenza incrociata di `crossfade` ms.
   * La Promise si risolve con l'esito: 'ended' a fine clip (mai, per una clip in loop finché non viene
   * interrotta), 'interrupted' se un'altra play() la sostituisce, 'stopped' con stop(), 'error' in caso di errore.
   */
  async play(name: string, opts: EnginePlayOptions = {}): Promise<PlayOutcome> {
    if (this.disposed) return 'error';
    const tok = ++this.playToken;
    if (!this.videos.has(name)) {
      try {
        await this.load(name);
      } catch {
        return tok === this.playToken ? 'error' : 'interrupted';
      }
      if (tok !== this.playToken || this.disposed) return 'interrupted';
    }
    const v = this.videos.get(name);
    if (!v) return 'error';

    const crossfade = opts.crossfade ?? 250;
    const prev = this.current;
    this.finish('interrupted');
    const midClip = prev && prev.video.currentTime > EDGE_S && prev.video.currentTime < prev.video.duration - EDGE_S;
    if (prev && midClip && crossfade > 0 && this.uploaded) {
      // il fotogramma corrente resta in texB e svanisce
      const tmp = this.texA;
      this.texA = this.texB;
      this.texB = tmp;
      const now = performance.now();
      this.previous = { tex: this.texB, start: now, until: now + crossfade, waiting: true };
    }
    if (prev && prev.video !== v) prev.video.pause();
    this.pausedByVisibility = false;
    if (opts.blank) {
      this.previous = null;
      this.blank = true;
      this.clearCanvas();
    }

    v.loop = false; // il loop è gestito a mano per poter contare le iterazioni
    v.playbackRate = opts.rate ?? 1;
    try {
      v.currentTime = 0;
    } catch {
      /* ignore */
    }
    const layer: Layer = { video: v, name, loop: !!opts.loop, iteration: 0, resolve: null };
    this.current = layer;
    this.uploaded = null;
    this.seeking = true;
    const clearSeek = () => (this.seeking = false);
    v.addEventListener('seeked', clearSeek, { once: true });
    setTimeout(clearSeek, 300);

    const outcome = new Promise<PlayOutcome>((res) => (layer.resolve = res));
    this.ev.onStart?.(name, layer.loop);

    const p = v.play();
    if (p)
      p.catch((err: unknown) => {
        if (this.current !== layer) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;
        // riproduzione bloccata (risparmio energetico, autoplay): la clip "dura" comunque il suo tempo,
        // così chi attende la fine non resta appeso; al primo tocco si riprova
        this.blockedLayer = layer;
        this.ev.onBlocked?.(name);
        const ms = ((v.duration || 5) / (v.playbackRate || 1)) * 1000;
        if (!layer.loop)
          setTimeout(() => {
            if (this.current === layer) this.finish('ended');
          }, ms);
        if (!this.blockedRetry) {
          this.blockedRetry = () => {
            this.blockedRetry = null;
            this.blockedLayer = null;
            this.current?.video.play().catch(() => undefined);
          };
          window.addEventListener('pointerdown', this.blockedRetry, { once: true });
        }
      });
    return outcome;
  }

  /** Ferma la clip corrente sull'ultimo fotogramma mostrato. */
  stop() {
    this.playToken++;
    this.current?.video.pause();
    this.finish('stopped');
  }

  /** Chiude la clip corrente con un esito, notificando una sola volta. */
  private finish(outcome: PlayOutcome) {
    const c = this.current;
    if (!c || !c.resolve) return;
    const r = c.resolve;
    c.resolve = null;
    this.ev.onEnd?.(c.name, outcome);
    r(outcome);
  }

  // ─────────────────────────── render loop ───────────────────────────

  /** conta i fotogrammi che il video presenta davvero (vedi UPLOAD_STEP_S) */
  private watchFrames(v: HTMLVideoElement) {
    const rv = (v as HTMLVideoElement & { requestVideoFrameCallback?: (cb: () => void) => number }).requestVideoFrameCallback;
    if (typeof rv !== 'function') return;
    const on = () => {
      if (this.disposed) return;
      this.frames.set(v, (this.frames.get(v) ?? 0) + 1);
      rv.call(v, on);
    };
    rv.call(v, on);
  }

  private tick() {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.tick);
    // contesto grafico perso (iOS in background, troppe schede): non si disegna, ma il tempo delle clip continua a
    // contare (fine clip, evento frame), così chi aspetta la fine di un gesto non resta appeso
    const gl = this.gl;
    const cur = this.current;
    let changed = false;
    if (cur) {
      const v = cur.video;
      const n = this.frames.get(v);
      const u = this.uploaded;
      const step = u ? Math.abs(v.currentTime - u.t) : 0;
      const fresh = !u || u.v !== v || (step > 0 && v.paused) || (n !== undefined ? n !== u.n || step >= 2 * UPLOAD_STEP_S : step >= UPLOAD_STEP_S);
      if (!this.lost && v.readyState >= 2 && !this.seeking && fresh && this.fade > 0) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.texA);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, v);
        this.uploaded = { v, t: v.currentTime, n };
        changed = true;
        this.blank = false;
        if (!this.firstFrameSent) {
          this.firstFrameSent = true;
          this.ev.onFirstFrame?.();
        }
        if (this.previous?.waiting) {
          const d = this.previous.until - this.previous.start;
          this.previous.waiting = false;
          this.previous.start = performance.now();
          this.previous.until = this.previous.start + d;
        }
      }
      if (!this.seeking && (v.ended || (v.duration && v.currentTime >= v.duration - 0.001))) {
        if (cur.loop) {
          cur.iteration++;
          this.ev.onLoop?.(cur.name, cur.iteration);
          v.currentTime = 0;
          v.play().catch(() => undefined);
        } else this.finish('ended');
      }
      this.ev.onFrame?.(cur.name, v.currentTime);
      this.watchStall(cur);
    }

    if (this.blank || this.lost) return;
    // nulla da ridisegnare: stesso fotogramma, nessuna dissolvenza in corso
    if (!changed && !this.previous && this.fade === this.lastFade && !this.gradeDirty) return;
    this.gradeDirty = false;
    if (this.fade === 0 && !this.previous) {
      if (this.drewZero) return;
      this.drewZero = true;
    } else this.drewZero = false;
    this.lastFade = this.fade;

    let mixAB = 1;
    let hasB = 0;
    if (this.previous?.waiting) {
      hasB = 1;
      mixAB = 0;
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.previous.tex);
    } else if (this.previous) {
      const k = (performance.now() - this.previous.start) / (this.previous.until - this.previous.start);
      if (k >= 1) this.previous = null;
      else {
        hasB = 1;
        mixAB = k * k * (3 - 2 * k); // smoothstep
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, this.previous.tex);
      }
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.texA);
    gl.useProgram(this.prog);
    gl.uniform1f(this.uMix, mixAB);
    gl.uniform1f(this.uHasB, hasB);
    gl.uniform1f(this.uFade, this.fade);
    gl.uniform3f(this.uGrade, this.grade[0], this.grade[1], this.grade[2]);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  /** vedi STALL_NUDGE_MS: vale solo per una clip in corso, a pagina visibile, che il browser ha lasciato partire */
  private watchStall(cur: Layer) {
    const now = performance.now();
    const gap = now - this.lastTick;
    this.lastTick = now;
    const v = cur.video;
    const st = this.stall;
    const idle = !cur.resolve || this.seeking || document.hidden || this.pausedByVisibility || this.blockedLayer === cur;
    // un giro saltato (scheda in secondo piano, pagina bloccata) non è una clip ferma: il conto riparte
    if (idle || st.layer !== cur || v.currentTime !== st.t || gap > 500) {
      this.stall = { layer: cur, t: v.currentTime, since: now, nudged: false };
      return;
    }
    const still = now - st.since;
    if (still >= STALL_NUDGE_MS && !st.nudged) {
      st.nudged = true;
      v.play().catch(() => undefined);
    }
    if (still >= STALL_GIVE_UP_MS) {
      this.stall = { layer: null, t: -1, since: now, nudged: false };
      this.ev.onError?.(cur.name, new Error(`clip "${cur.name}" ferma da ${Math.round(still / 100) / 10} s`), false);
      if (cur.loop) {
        // una clip in loop non «finisce»: si riparte dall'inizio
        try {
          v.currentTime = 0;
        } catch {
          /* ignore */
        }
        v.play().catch(() => undefined);
      } else {
        v.pause();
        this.finish('error');
      }
    }
  }

  /**
   * Bilanciamento del colore del personaggio secondo la luce della scena (moltiplicatori r, g, b; 1 = neutro).
   * Agisce solo sui pixel del personaggio, nello shader: nessun alone, nessun costo in più per fotogramma.
   */
  setGrade(r: number, g: number, b: number) {
    const n = [r, g, b].map((x) => Math.max(0, Math.min(1.5, Number.isFinite(x) ? x : 1))) as [number, number, number];
    if (n.every((x, i) => Math.abs(x - this.grade[i]) < 0.001)) return;
    this.grade = n;
    this.gradeDirty = true;
  }

  /** Canvas trasparente subito (senza attendere il prossimo giro del ciclo di disegno). */
  private clearCanvas() {
    const gl = this.gl;
    if (this.lost || gl.isContextLost()) return;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    this.lastFade = -1;
  }

  // ─────────────────────────── rilascio ───────────────────────────

  get isDisposed() {
    return this.disposed;
  }

  /** Rilascia video, blob URL, texture, programma, buffer e (se il canvas è proprio) il contesto WebGL. */
  dispose() {
    if (this.disposed) return;
    this.finish('stopped');
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    for (const v of this.videos.values()) releaseVideo(v);
    for (const v of this.inflight.values()) releaseVideo(v);
    this.inflight.clear();
    this.videos.clear();
    this.loading.clear();
    for (const u of this.objectUrls.values()) URL.revokeObjectURL(u);
    this.objectUrls.clear();
    this.current = null;
    this.previous = null;
    if (this.blockedRetry) window.removeEventListener('pointerdown', this.blockedRetry);
    this.blockedRetry = null;
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.canvas.removeEventListener('webglcontextlost', this.onLost);
    this.canvas.removeEventListener('webglcontextrestored', this.onRestored);
    const gl = this.gl;
    if (!this.lost && !gl.isContextLost()) {
      gl.deleteTexture(this.texA);
      gl.deleteTexture(this.texB);
      gl.deleteProgram(this.prog);
      if (this.buf) gl.deleteBuffer(this.buf);
      // un canvas condiviso (es. di React) può essere riusato: si forza la perdita del contesto solo se è nostro
      if (this.ownsCanvas) gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  }
}

function releaseVideo(v: HTMLVideoElement) {
  v.pause();
  v.removeAttribute('src');
  v.load(); // interrompe il download e libera il decoder
}

function toError(e: unknown): Error {
  return e instanceof Error ? e : new Error(String(e));
}

function mediaErrorText(e: MediaError | null) {
  if (!e) return 'errore sconosciuto';
  return (
    ({ 1: 'caricamento interrotto', 2: 'errore di rete', 3: 'errore di decodifica', 4: 'formato non supportato' } as Record<number, string>)[e.code] ??
    `codice ${e.code}`
  );
}

/** true se il browser può creare un contesto WebGL (da usare prima di montare il player). */
export function isWebGLAvailable(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl');
    const ok = !!gl;
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return ok;
  } catch {
    return false;
  }
}
