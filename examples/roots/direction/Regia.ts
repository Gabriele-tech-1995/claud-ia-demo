/**
 * La regia di Claudia in Roots: traduce ciò che succede nella pagina (accesso, scrittura, risposta, cambio
 * lingua, eventi del paesaggio) nelle sette animazioni approvate, senza sovrapposizioni e senza frenesia.
 *
 *   interfaccia ─┐                        ┌─ CueDirector (src/controller): precedenza, al massimo un evento in
 *   paesaggio ───┼─▶ Regia (qui) ─ cue ─▶ │  attesa, scadenza, ritorno al riposo
 *   lingua ──────┘    │                   └─ AvatarController ─▶ StateDirector: riposo vivo (riposo / riposo 2)
 *                     └─ momenti ─▶ paesaggio (atmosphere/moments.ts): uno stormo dove lei guarda, una folata…
 *
 * La Regia aggiunge al CueDirector solo ciò che riguarda il ritmo:
 *  - pause minime tra due gesti uguali (un sorriso ogni tanto, non a ogni messaggio);
 *  - la scrittura avvia l'ascolto UNA volta per frase: i tasti successivi non lo riavviano;
 *  - nulla parte se la pagina è nascosta o se la persona ha chiesto meno movimento;
 *  - il cambio lingua è una piccola sequenza agganciata al tempo reale della clip, con una rete di sicurezza:
 *    la lingua cambia comunque entro `REGIA.lingua.maxWaitMs`, anche se la clip manca o viene interrotta.
 * Non conosce React né il DOM: tutto ciò che le serve arriva da `RegiaHost` e `RegiaOptions` (testabile).
 */
import { CueDirector, type CueHost, type CueOutcome } from '../../../src/controller/CueDirector';
import { CLAUDIA_CUE_RULES, CLAUDIA_SGUARDO, type ClaudiaCue } from '../../../src/config/claudia';
import type { AvatarEventMap } from '../../../src/controller/types';

/** Tempi della regia: un solo posto dove regolarli. */
export const REGIA = {
  /** un gesto chiesto durante l'entrata aspetta che lei sia arrivata e abbia salutato, al massimo questo tempo */
  entrata: { maxWaitMs: 15000 },
  /** l'ascolto parte alla prima battuta dopo almeno `quietMs` di silenzio, e non prima di `cooldownMs` dal precedente */
  ascolto: { quietMs: 2500, cooldownMs: 14000 },
  /** all'accesso: se Claudia ha già salutato da meno di `recentMs` (all'arrivo), sorride invece di risalutare */
  accesso: { recentMs: 30000, waitMs: 6000 },
  sorriso: { cooldownMs: 25000 },
  spiegazione: { cooldownMs: 0 },
  /** quanto si aspetta una clip non ancora scaricata per intero prima di rinunciare al gesto (ms) */
  attesaClipMs: 1800,
  errore: { cooldownMs: 8000 },
  /** cambio lingua: la lingua cambia quando lo sguardo è al culmine, e in ogni caso entro maxWaitMs */
  lingua: { maxWaitMs: 2700, commitAfterPeak: 0.35 },
  /** a volte, mentre a riposo guarda di lato, da quella parte succede qualcosa */
  /**
   * Il momento nello sguardo. Lo stormo nasce già avviato (`stormoLead`, frazione della traversata) e sfuma dalla foschia
   * mentre lei si volta, così al culmine dello sguardo è davvero nel cielo dalla sua parte (non ancora fuori dal bordo);
   * la stella parte poco dopo l'inizio del voltarsi (`stellaDopoS`) e si spegne mentre lei la sta ancora guardando.
   */
  momentoSguardo: { probability: 0.35, cooldownMs: 75000, stormoLead: 0.22, stellaDopoS: 0.35 },
} as const;

export type Layout = 'desktop' | 'mobile';
export type Momento = 'stormo' | 'folata' | 'stella';
export interface MomentoEvent {
  kind: Momento;
  /** da che parte (rispetto a chi guarda) */
  side?: 'l' | 'r';
  /** chi l'ha chiesto: il calendario del paesaggio, lo sguardo di Claudia, la modalità presentazione */
  reason: 'calendario' | 'sguardo' | 'presentazione';
  /** solo stormo: quanta parte della traversata ha già fatto quando compare (0 = entra dal bordo) */
  lead?: number;
}

/** ciò che la Regia usa del controller (AvatarController lo soddisfa) */
export interface RegiaHost extends CueHost {
  isLoaded(name: string): boolean;
  /** la clip è arrivata per intero? (facoltativi: senza, ogni clip si considera pronta) */
  isBuffered?(name: string): boolean;
  preload?(names: string[]): Promise<void>;
  on<K extends keyof AvatarEventMap>(type: K, fn: (payload: AvatarEventMap[K]) => void): () => void;
}

export interface RegiaOptions {
  layout: () => Layout;
  /** meno movimento richiesto dalla persona: niente gesti, solo il riposo */
  reduced: () => boolean;
  /** pagina nascosta: niente gesti */
  hidden: () => boolean;
  /** quanto il paesaggio permette ora (dai token dell'ora): uccelli di giorno, stelle col buio */
  ambiente: () => { birds: number; stars: number };
  /** un momento del paesaggio da far accadere */
  onMomento: (m: MomentoEvent) => void;
  now?: () => number;
  random?: () => number;
}

export type LinguaEsito = 'sequenza' | 'subito';

export class Regia {
  readonly cues: CueDirector<ClaudiaCue>;
  /** ultimi passaggi della regia, per la diagnostica */
  readonly log: string[] = [];
  private last: Partial<Record<ClaudiaCue, number>> = {};
  private lastKey = -Infinity;
  private greetedAt = -Infinity;
  private momentAt = -Infinity;
  private langRun = 0;
  private finishLang: (() => void) | null = null;
  private offs: Array<() => void> = [];
  private timers = new Set<ReturnType<typeof setTimeout>>();
  private closed = false;

  constructor(
    private host: RegiaHost,
    private opts: RegiaOptions,
  ) {
    this.cues = new CueDirector(host, CLAUDIA_CUE_RULES, { layout: opts.layout, now: opts.now });
    this.offs.push(
      host.on('clipstart', ({ name, state }) => {
        if (name === 'saluto') this.greetedAt = this.now();
        // lo sguardo di lato del riposo vivo (non quello chiesto dalla regia): a volte il paesaggio risponde
        if (name === CLAUDIA_SGUARDO.clip && state === 'IDLE') this.maybeMoment();
      }),
    );
  }

  // ───────────────────────── eventi dell'interfaccia ─────────────────────────

  /** l'utente è entrato: saluto (o un sorriso, se ha appena salutato all'arrivo). Aspetta che il gesto in corso finisca. */
  async accesso(): Promise<CueOutcome> {
    this.cues.enterExperience();
    const t0 = this.now();
    while (this.host.state !== 'IDLE' && this.now() - t0 < REGIA.accesso.waitMs && !this.closed) await this.sleep(150);
    if (this.closed) return 'error';
    const cue: ClaudiaCue = this.now() - this.greetedAt < REGIA.accesso.recentMs ? 'sorriso' : 'saluto';
    return this.fire(cue, 0);
  }

  /** a ogni modifica del testo: l'ascolto parte alla prima battuta di una frase, poi non si riavvia */
  scrittura(): void {
    const t = this.now();
    const quiet = t - this.lastKey;
    this.lastKey = t;
    if (quiet < REGIA.ascolto.quietMs) return;
    void this.fire('ascolto', REGIA.ascolto.cooldownMs);
  }

  /** l'assistente risponde: spiegazione (quando la chat sarà collegata, qui si aggancia l'inizio della risposta) */
  risposta(): Promise<CueOutcome> {
    // attesa lunga: se sta finendo il cenno d'ascolto, la spiegazione parte appena finisce invece di perdersi
    return this.fire('spiegazione', REGIA.spiegazione.cooldownMs, false, 6000);
  }

  /** un momento positivo e appropriato (un saluto ricambiato, un ringraziamento) */
  positivo(): Promise<CueOutcome> {
    return this.fire('sorriso', REGIA.sorriso.cooldownMs);
  }

  /** un errore reale, o dimostrativo ma dichiarato come tale: sempre insieme al suo messaggio */
  errore(): Promise<CueOutcome> {
    return this.fire('errore', REGIA.errore.cooldownMs);
  }

  /**
   * Cambio lingua «cinematografico». `fall` stacca la foglia, `commit` cambia davvero la lingua.
   *  - computer: il ramo è in alto a sinistra di Claudia e la foglia cade portata dal vento verso destra, oltre
   *    lei: Claudia la segue con lo sguardo (la clip si volta verso destra) e la lingua cambia quando lo
   *    sguardo è al culmine;
   *  - telefono: il ramo è in alto a destra: Claudia si volta verso il ramo, la foglia si stacca quando lei
   *    comincia a guardare, la lingua cambia al culmine.
   * Se la clip non c'è, se è in corso un altro gesto, se la pagina è nascosta o con meno movimento: tutto subito.
   * Un secondo clic durante la sequenza completa all'istante quella precedente.
   */
  lingua(commit: () => void, fall: () => void): LinguaEsito {
    this.finishLang?.();
    const run = ++this.langRun;
    let committed = false;
    let fell = false;
    const doFall = () => {
      if (!fell) (fell = true), fall();
    };
    const doCommit = () => {
      if (!committed) (committed = true), commit();
    };
    const finish = () => {
      doFall();
      doCommit();
      off();
      if (this.finishLang === finish) this.finishLang = null;
    };
    let off = () => undefined as void;
    const cinematic = this.canAct() && this.host.isLoaded(CLAUDIA_SGUARDO.clip) && this.host.state === 'IDLE' && this.cues.current === null;
    if (!cinematic) {
      this.note(`lingua: subito (${this.canAct() ? 'Claudia è occupata o la clip non è pronta' : 'movimento ridotto o pagina nascosta'})`);
      doFall();
      doCommit();
      return 'subito';
    }
    this.finishLang = finish;
    const desktop = this.opts.layout() === 'desktop';
    const fallAt = desktop ? 0 : CLAUDIA_SGUARDO.start;
    const commitAt = CLAUDIA_SGUARDO.peak + REGIA.lingua.commitAfterPeak;
    if (desktop) doFall();
    off = this.host.on('frame', ({ name, time }) => {
      if (run !== this.langRun || name !== CLAUDIA_SGUARDO.clip) return;
      if (time >= fallAt) doFall();
      if (time >= commitAt) finish();
    });
    this.later(() => run === this.langRun && finish(), REGIA.lingua.maxWaitMs);
    this.note(`lingua: sequenza (${desktop ? 'computer, segue la foglia' : 'telefono, guarda il ramo'})`);
    void this.cues.trigger('sguardo').then((out) => {
      if (run !== this.langRun) return;
      finish();
      // tornata frontale, accoglie nella nuova lingua con un sorriso (non se ha appena sorriso)
      if (out === 'played') void this.positivo();
    });
    return 'sequenza';
  }

  /** modalità presentazione: un'animazione qualsiasi, con le stesse regole di precedenza */
  dimostra(cue: ClaudiaCue): Promise<CueOutcome> {
    if (cue === 'saluto') this.cues.enterExperience();
    // un comando del presentatore non scade: se Claudia sta facendo un altro gesto, parte appena lo finisce
    return this.fire(cue, 0, true, Infinity);
  }

  dispose() {
    this.closed = true;
    this.finishLang?.();
    this.offs.forEach((f) => f());
    this.timers.forEach((t) => clearTimeout(t));
    this.timers.clear();
    this.cues.dispose();
  }

  // ─────────────────────────────── interno ───────────────────────────────

  private maybeMoment() {
    const t = this.now();
    if (!this.canAct() || t - this.momentAt < REGIA.momentoSguardo.cooldownMs) return;
    if (this.random() > REGIA.momentoSguardo.probability) return;
    const env = this.opts.ambiente();
    const kind: Momento | null = env.birds > 0.3 ? 'stormo' : env.stars > 0.5 ? 'stella' : null;
    if (!kind) return;
    this.momentAt = t;
    // il momento arriva mentre lei comincia a voltarsi, così lo «scopre» con lo sguardo
    const m = REGIA.momentoSguardo;
    const at = kind === 'stella' ? (CLAUDIA_SGUARDO.start + m.stellaDopoS) * 1000 : CLAUDIA_SGUARDO.start * 1000 - 300;
    const lead = kind === 'stormo' ? m.stormoLead : undefined;
    this.later(() => this.opts.onMomento({ kind, side: CLAUDIA_SGUARDO.side, reason: 'sguardo', lead }), at);
    this.note(`momento: ${kind} dove guarda Claudia`);
  }

  private canAct() {
    return !this.closed && !this.opts.reduced() && !this.opts.hidden();
  }

  private fire(cue: ClaudiaCue, cooldownMs: number, force = false, ttlMs?: number): Promise<CueOutcome> {
    if (!force && !this.canAct()) {
      this.note(`${cue}: no (movimento ridotto o pagina nascosta)`);
      return Promise.resolve('dropped');
    }
    const t = this.now();
    if (!force && t - (this.last[cue] ?? -Infinity) < cooldownMs) {
      this.note(`${cue}: no (troppo presto dopo il precedente)`);
      return Promise.resolve('dropped');
    }
    // Un gesto la cui clip non è ancora arrivata per intero non parte subito: su una rete lenta andrebbe a
    // scatti. La si scarica e le si dà un momento (`REGIA.attesaClipMs`): su una rete normale arriva in tempo e
    // il gesto parte lo stesso; se non arriva si rinuncia, e la prossima volta c'è. (Chi presenta non aspetta.)
    const clip = CLAUDIA_CUE_RULES[cue]?.clip;
    if (!force && typeof clip === 'string' && this.host.isBuffered && !this.host.isBuffered(clip)) {
      this.last[cue] = t;
      const arrivo = this.host.preload?.([clip]).catch(() => undefined) ?? Promise.resolve();
      return Promise.race([arrivo, this.sleep(REGIA.attesaClipMs)]).then(() => {
        if (this.closed || !this.host.isBuffered?.(clip)) {
          this.last[cue] = -Infinity; // non è partito: nessuna pausa da rispettare
          this.note(`${cue}: no (la clip non è ancora arrivata)`);
          return 'dropped' as CueOutcome;
        }
        return this.avvia(cue, ttlMs);
      });
    }
    this.last[cue] = t;
    return this.avvia(cue, ttlMs);
  }

  private avvia(cue: ClaudiaCue, ttlMs?: number): Promise<CueOutcome> {
    // l'entrata (camminata e saluto d'arrivo) è una sola sequenza: un gesto chiesto mentre è in corso (l'accesso
    // ora compare prima che lei arrivi) parte quando lei è al suo posto, invece di interromperla a metà
    if (this.inEntrata()) {
      this.note(`${cue}: dopo l'entrata`);
      return this.dopoEntrata().then(() => (this.closed ? 'dropped' : this.cues.trigger(cue, ttlMs === undefined ? undefined : { ttlMs })));
    }
    this.note(`${cue}`);
    return this.cues.trigger(cue, ttlMs === undefined ? undefined : { ttlMs });
  }

  private inEntrata() {
    return this.host.state === 'INTRO' || this.host.state === 'GREETING';
  }

  private async dopoEntrata() {
    const t0 = this.now();
    while (this.inEntrata() && !this.closed && this.now() - t0 < REGIA.entrata.maxWaitMs) await this.sleep(150);
  }

  private note(s: string) {
    this.log.push(`${new Date(this.now()).toLocaleTimeString('it-IT')} ${s}`);
    if (this.log.length > 40) this.log.shift();
  }

  private later(fn: () => void, ms: number) {
    const id = setTimeout(() => {
      this.timers.delete(id);
      fn();
    }, Math.max(0, ms));
    this.timers.add(id);
  }

  private sleep(ms: number) {
    return new Promise<void>((r) => this.later(r, ms));
  }

  private now() {
    return (this.opts.now ?? Date.now)();
  }

  private random() {
    return (this.opts.random ?? Math.random)();
  }
}
