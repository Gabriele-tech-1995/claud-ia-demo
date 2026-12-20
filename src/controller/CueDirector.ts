/**
 * CueDirector — collega gli eventi dell'interfaccia (benvenuto, conferma, errore…) alle clip.
 *
 * Responsabilità (e solo queste):
 *  - precedenza: un cue interrompe quello in corso solo se ha priorità maggiore;
 *  - niente code obsolete: al massimo UN cue in attesa (l'ultimo vince a parità di priorità) e scade dopo `ttlMs`;
 *  - cue «una volta per ingresso» (benvenuto), riattivati da `enterExperience()`;
 *  - varianti per composizione (desktop/mobile) per i gesti che indicano un elemento della pagina;
 *  - a fine cue si torna allo stato di riposo (alternanza delle clip di attesa gestita dalla regia degli stati).
 * Non conosce WebGL, video o React: parla con il controller attraverso `CueHost`.
 */
import type { AvatarLayout, CueClip, CueRule, CueRules } from '../config/types';
import type { PlayOutcome } from '../engine/types';
import type { AvatarState, PlayOptions } from './types';

/** ciò che il CueDirector usa del controller (AvatarController lo soddisfa) */
export interface CueHost {
  play(name: string, opts?: PlayOptions): Promise<PlayOutcome>;
  setState(state: AvatarState): Promise<void>;
  setVisible(visible: boolean, ms?: number): void;
  readonly state: AvatarState;
}

export type CueOutcome =
  /** clip suonata fino alla fine */
  | 'played'
  /** interrotta da un cue con priorità maggiore */
  | 'interrupted'
  /** in attesa e sostituita da un cue più recente o più importante */
  | 'superseded'
  /** rifiutata: è in corso un cue più importante e questo non può attendere */
  | 'dropped'
  /** scaduta in attesa (oltre ttlMs) */
  | 'stale'
  /** già eseguita in questo ingresso */
  | 'once'
  /** cue sconosciuto, clip guasta o director chiuso */
  | 'error';

export interface CueLogEntry<C extends string = string> {
  cue: C;
  clip: string | null;
  outcome: CueOutcome | 'started' | 'queued';
  at: number;
}

export interface CueDirectorOptions {
  /** composizione corrente, o funzione letta a ogni cue. Default 'desktop' */
  layout?: AvatarLayout | (() => AvatarLayout);
  /** stato a cui tornare dopo un cue. Default 'IDLE' */
  restState?: AvatarState;
  /** orologio (iniettabile nei test) */
  now?: () => number;
}

interface Active<C> {
  cue: C;
  priority: number;
  token: number;
}
interface Pending<C> {
  cue: C;
  rule: CueRule;
  at: number;
  resolve: (o: CueOutcome) => void;
}

const DEFAULT_TTL = 1500;
const DEFAULT_CROSSFADE = 220;
const LOG_SIZE = 30;

export class CueDirector<C extends string = string> {
  private active: Active<C> | null = null;
  private pending: Pending<C> | null = null;
  private used = new Set<C>();
  private token = 0;
  private lastPick = new Map<string, string>();
  private listeners = new Set<() => void>();
  private closed = false;
  private offstage = false;
  readonly log: CueLogEntry<C>[] = [];

  constructor(
    private host: CueHost,
    private rules: CueRules<C>,
    private opts: CueDirectorOptions = {},
  ) {}

  /** cue in corso (null = riposo) */
  get current(): C | null {
    return this.active?.cue ?? null;
  }

  /** cue in attesa (null = nessuno) */
  get waiting(): C | null {
    return this.pending?.cue ?? null;
  }

  get layout(): AvatarLayout {
    const l = this.opts.layout;
    return typeof l === 'function' ? l() : l ?? 'desktop';
  }

  setLayout(layout: AvatarLayout | (() => AvatarLayout)) {
    this.opts.layout = layout;
  }

  /** nuovo ingresso nell'esperienza: i cue «una volta per ingresso» tornano disponibili */
  enterExperience() {
    this.used.clear();
    if (this.offstage) {
      this.offstage = false;
      this.host.setVisible(true, 300);
    }
    this.emit();
  }

  /** true dopo un cue di congedo, fino al prossimo ingresso */
  get isOffstage() {
    return this.offstage;
  }

  /** notifica a ogni cambiamento (pannello di debug) */
  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  /** Richiama un evento. Si risolve con l'esito quando il cue è finito, scartato o sostituito.
   *  Se è in corso un cue uguale o più importante, resta in attesa (`waiting`) e parte quando quello finisce. */
  trigger(cue: C, opts?: { ttlMs?: number }): Promise<CueOutcome> {
    const base = this.rules[cue];
    // `ttlMs` sostituisce l'attesa massima della regola (es. un comando esplicito che deve partire appena possibile)
    const rule = base && opts?.ttlMs !== undefined ? { ...base, ttlMs: opts.ttlMs } : base;
    if (this.closed || !rule) {
      this.record(cue, null, 'error');
      return Promise.resolve('error');
    }
    if (this.offstage) {
      this.record(cue, null, 'dropped');
      return Promise.resolve('dropped');
    }
    if (rule.oncePerEntry && this.used.has(cue)) {
      this.record(cue, null, 'once');
      return Promise.resolve('once');
    }
    const a = this.active;
    if (a && rule.priority <= a.priority) {
      // c'è un cue uguale o più importante in corso: si attende (al massimo uno, l'ultimo vince)
      if (this.pending && this.pending.rule.priority > rule.priority) {
        this.record(cue, null, 'dropped');
        return Promise.resolve('dropped');
      }
      return new Promise<CueOutcome>((resolve) => {
        if (this.pending) {
          this.record(this.pending.cue, null, 'superseded');
          this.pending.resolve('superseded');
        }
        this.pending = { cue, rule, at: this.now(), resolve };
        this.record(cue, null, 'queued');
      });
    }
    // nessun cue o cue meno importante in corso: parte subito (il controller dissolve la clip a metà)
    return this.start(cue, rule);
  }

  /** annulla il cue in attesa e torna a riposo dopo quello in corso */
  clearPending() {
    if (!this.pending) return;
    this.record(this.pending.cue, null, 'superseded');
    this.pending.resolve('superseded');
    this.pending = null;
  }

  dispose() {
    this.closed = true;
    this.clearPending();
    this.token++;
    this.active = null;
    this.listeners.clear();
  }

  // ─────────────────────────── interno ───────────────────────────

  private async start(cue: C, rule: CueRule): Promise<CueOutcome> {
    const tok = ++this.token;
    const clip = this.resolveClip(cue, rule.clip);
    this.active = { cue, priority: rule.priority, token: tok };
    if (rule.oncePerEntry) this.used.add(cue);
    this.record(cue, clip, 'started');
    const out = await this.host.play(clip, { crossfade: rule.crossfade ?? DEFAULT_CROSSFADE, rate: rule.rate });
    const result: CueOutcome = out === 'ended' ? 'played' : out === 'error' ? 'error' : 'interrupted';
    this.record(cue, clip, result);
    if (tok !== this.token) return result; // un cue più importante ha preso il posto: tocca a lui proseguire
    this.active = null;
    if (rule.then === 'leave' && result === 'played') {
      this.offstage = true;
      this.clearPending();
      this.host.setVisible(false, 400);
      this.emit();
      return result;
    }
    this.next();
    return result;
  }

  /** a fine cue: il cue in attesa se non è scaduto, altrimenti il riposo */
  private next() {
    const p = this.pending;
    this.pending = null;
    if (p) {
      if (this.now() - p.at <= (p.rule.ttlMs ?? DEFAULT_TTL)) {
        void this.start(p.cue, p.rule).then(p.resolve);
        return;
      }
      this.record(p.cue, null, 'stale');
      p.resolve('stale');
    }
    void this.host.setState(this.opts.restState ?? 'IDLE');
    this.emit();
  }

  private resolveClip(cue: C, c: CueClip): string {
    const pool = typeof c === 'string' || Array.isArray(c) ? c : (c as { desktop: string | readonly string[]; mobile: string | readonly string[] })[this.layout];
    const all: readonly string[] = typeof pool === 'string' ? [pool] : pool;
    if (all.length <= 1) return all[0] ?? '';
    const key = `${cue}:${this.layout}`;
    const options = all.filter((n) => n !== this.lastPick.get(key));
    const name = options[Math.floor(Math.random() * options.length)];
    this.lastPick.set(key, name);
    return name;
  }

  private now() {
    return (this.opts.now ?? Date.now)();
  }

  private record(cue: C, clip: string | null, outcome: CueLogEntry<C>['outcome']) {
    this.log.push({ cue, clip, outcome, at: this.now() });
    if (this.log.length > LOG_SIZE) this.log.shift();
    this.emit();
  }

  private emit() {
    this.listeners.forEach((f) => f());
  }
}
