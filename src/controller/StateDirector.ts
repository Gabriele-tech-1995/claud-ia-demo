/**
 * StateDirector — regia semantica: traduce uno stato (IDLE, LISTENING, SPEAKING…) nella sequenza di clip.
 * È la stessa regia del prototipo, senza dipendenze da chat, voce o API:
 *  - ogni clip parte e finisce sulla posa di riposo → raccordi invisibili;
 *  - dopo un'azione il personaggio resta fermo sulla posa di riposo; solo ogni 10–16 s una "micro-vita";
 *  - durante il parlato si alternano le clip di conversazione finché il parlato è attivo (setSpeaking).
 * Il labiale delle clip è generico, NON sincronizzato ai fonemi di una voce.
 */
import type { Choreography } from '../config/types';
import type { PlayOutcome } from '../engine/types';
import type { AvatarState, PlayOptions } from './types';

/** ciò che la regia richiede al controller */
export interface DirectorHost {
  playClip(name: string, opts: PlayOptions, state: AvatarState): Promise<PlayOutcome>;
  stopClip(): void;
  setVisible(visible: boolean): void;
  readonly currentClip: string | null;
  readonly currentProgress: number;
  clipDuration(name: string): number;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class StateDirector {
  private state: AvatarState = 'OFFSTAGE';
  private token = 0;
  private lifeTimer: ReturnType<typeof setTimeout> | null = null;
  private lastPick: Record<string, string> = {};
  /** quando è partita l'ultima volta ogni clip (per `lifeSpacingMs`) */
  private lastAt: Record<string, number> = {};
  private signatureDone = false;
  private speaking = false;
  /** riposi falliti di seguito (clip non caricabile): tra un tentativo e l'altro la pausa si allunga */
  private lifeFails = 0;

  constructor(
    private host: DirectorHost,
    private ch: Choreography,
    private reduced = false,
  ) {}

  get current() {
    return this.state;
  }

  /**
   * Movimento ridotto, anche a sessione già aperta: attivandolo si annullano le routine in corso e la clip si
   * ferma (chi la attende riceve 'stopped' e prosegue senza animazioni; la posa statica la mostra la vista).
   * Disattivandolo, se il personaggio è in scena riprende il riposo vivo.
   */
  setReducedMotion(r: boolean) {
    const was = this.reduced;
    this.reduced = r;
    if (r === was) {
      if (r) this.clearLife();
      return;
    }
    if (r) {
      this.token++;
      this.clearLife();
      this.host.stopClip();
    } else if (this.state !== 'OFFSTAGE' && this.state !== 'INTRO') {
      void this.arriveStill();
    }
  }

  /** attiva/disattiva il parlato: in SPEAKING (e dopo il saluto) le clip di parlato si alternano solo se attivo */
  setSpeaking(on: boolean) {
    this.speaking = on;
  }

  get isSpeaking() {
    return this.speaking;
  }

  /** annulla le routine in corso (talk loop, micro-vita) senza cambiare stato: usato dai comandi manuali */
  cancel() {
    this.token++;
    this.clearLife();
  }

  /** torna alla condizione iniziale (fuori scena, gesto firma di nuovo disponibile) */
  reset() {
    this.cancel();
    this.signatureDone = false;
    this.speaking = false;
    this.state = 'OFFSTAGE';
    this.host.stopClip();
    this.host.setVisible(false);
  }

  /**
   * Sceglie una clip dall'insieme, a caso, evitando di ripetere l'ultima scelta per quella chiave.
   * Una clip elencata più volte pesa di più e può ripetersi (es. ['riposo', 'riposo', 'riposo2']: il riposo 1
   * torna spesso, il 2 ogni tanto e mai due volte di fila).
   */
  private pick(key: string, pool: string | readonly string[]): string {
    const all = typeof pool === 'string' ? [pool] : pool;
    if (all.length <= 1) return all[0] ?? '';
    const last = this.lastPick[key];
    const now = Date.now();
    const spacing = this.ch.lifeSpacingMs ?? {};
    const rested = (n: string) => !(n in spacing) || now - (this.lastAt[n] ?? -Infinity) >= spacing[n];
    let options = all.filter((n) => (n !== last || all.indexOf(n) !== all.lastIndexOf(n)) && rested(n));
    if (!options.length) options = all.filter((n) => !(n in spacing)); // tutte a riposo forzato: la clip neutra
    if (!options.length) options = [...all];
    const name = options[Math.floor(Math.random() * options.length)];
    this.lastPick[key] = name;
    this.lastAt[name] = now;
    return name;
  }

  private play(name: string, opts: PlayOptions = {}) {
    return this.host.playClip(name, opts, this.state);
  }

  private clearLife() {
    if (this.lifeTimer) clearTimeout(this.lifeTimer);
    this.lifeTimer = null;
  }

  /** micro-vita: rara, solo in IDLE */
  private scheduleLife(tok: number) {
    this.clearLife();
    if (this.reduced) return;
    // dopo un riposo fallito non si riprova subito: 1 s, 2 s, 4 s… fino a 15 s (dispositivo o rete in difficoltà)
    const backoff = this.lifeFails ? Math.min(15000, 500 * 2 ** this.lifeFails) : 0;
    // con una regia del riposo è lei a dire cosa fare e dopo quanto; altrimenti il sorteggio di sempre
    const step = this.ch.lifeDirector?.();
    const wait = backoff + (step ? Math.max(0, step.waitMs) : this.ch.lifeMinMs + Math.random() * (this.ch.lifeMaxMs - this.ch.lifeMinMs));
    this.lifeTimer = setTimeout(async () => {
      if (tok !== this.token || this.state !== 'IDLE') return;
      if (step && !step.clip) return this.scheduleLife(tok); // pausa sulla posa: si richiede il passo successivo
      const out = step?.clip
        ? await this.play(step.clip, step.rate ? { rate: step.rate } : {})
        : await this.play(this.pick('life', this.ch.life?.length ? this.ch.life : this.ch.idle));
      if (out === 'error') this.lifeFails++;
      else if (out === 'ended') this.lifeFails = 0;
      if (tok === this.token) this.scheduleLife(tok);
    }, wait);
  }

  /** alterna le clip di parlato finché il parlato è attivo */
  private async talkLoop(tok: number) {
    await sleep(120); // margine: il parlato reale parte qualche ms dopo il cambio di stato
    while (tok === this.token && (this.state === 'SPEAKING' || this.state === 'GREETING')) {
      if (!this.speaking || this.ch.talk.length === 0) {
        await sleep(100);
        continue;
      }
      const out = await this.play(this.pick('talk', this.ch.talk), { crossfade: this.ch.crossfade.talk });
      if (out === 'error') await sleep(250); // evita un ciclo stretto se una clip è guasta
    }
  }

  /**
   * In scena direttamente nella posa di riposo, senza entrata (che da OFFSTAGE → IDLE partirebbe da sola).
   * Con il movimento ridotto non parte nessuna clip: resta la posa statica.
   */
  arriveStill(): Promise<void> {
    const tok = ++this.token;
    this.clearLife();
    this.state = 'IDLE';
    if (this.reduced) return Promise.resolve();
    this.host.setVisible(true);
    return this.play(this.ch.idle, { crossfade: 0 }).then(() => {
      if (tok === this.token) this.scheduleLife(tok);
    });
  }

  /** Porta il personaggio in uno stato. La Promise si risolve quando la sequenza principale dello stato è finita. */
  setState(state: AvatarState): Promise<void> {
    const prev = this.state;
    const tok = ++this.token;
    const ch = this.ch;
    this.state = state;
    this.clearLife();
    if (state !== 'OFFSTAGE') this.host.setVisible(true);
    // movimento ridotto: nessuna clip (né entrata, né saluto, né gesti). Resta la posa statica; lo stato cambia
    // comunque, così la pagina e la regia sanno dove si trova il personaggio
    if (this.reduced && state !== 'OFFSTAGE') return Promise.resolve();

    switch (state) {
      case 'OFFSTAGE':
        this.host.stopClip();
        this.host.setVisible(false);
        return Promise.resolve();

      case 'INTRO':
        // canvas vuoto finché non c'è il primo fotogramma dell'entrata: nessuna posa di riposo fuori posto
        return this.play(ch.intro, { crossfade: 0, blank: true }).then(noop);

      case 'GREETING':
        return (async () => {
          await this.play(ch.greet);
          if (tok !== this.token) return;
          // se il saluto parlato non è finito, la conversazione prosegue con il parlato
          void this.talkLoop(tok);
        })();

      case 'IDLE':
        return (async () => {
          const p = this.host.currentClip;
          if (p && ch.talk.includes(p)) {
            // stava parlando ed è quasi alla fine: lascia chiudere la clip (niente dissolvenza)
            const remaining = (1 - this.host.currentProgress) * (this.host.clipDuration(p) || 5);
            if (remaining < ch.talkTailSeconds) {
              await sleep(remaining * 1000);
              if (tok !== this.token) return;
            }
          }
          if (ch.signature && !this.signatureDone && (prev === 'GREETING' || prev === 'INTRO')) {
            // primo riposo dopo il saluto: gesto firma, una sola volta
            this.signatureDone = true;
            await this.play(ch.signature, { crossfade: ch.crossfade.idle });
          } else if (prev === 'SPEAKING' || prev === 'LISTENING' || prev === 'GREETING') {
            await this.play(ch.idle, { crossfade: ch.crossfade.idle });
          } else if (prev === 'OFFSTAGE' || prev === 'GOODBYE') {
            // rientro in scena: si riaffaccia
            await this.play(ch.intro);
          }
          if (tok === this.token) this.scheduleLife(tok);
        })();

      case 'LISTENING':
        return this.play(this.pick('listen', ch.listen), { crossfade: ch.crossfade.listen }).then(noop);

      case 'THINKING':
        return this.play(ch.think, { crossfade: ch.crossfade.think }).then(noop);

      case 'SPEAKING':
        this.speaking = true;
        void this.talkLoop(tok);
        return Promise.resolve();

      case 'UNCERTAIN':
        return this.play(ch.uncertain, { crossfade: ch.crossfade.uncertain, rate: ch.uncertainRate }).then(noop);

      case 'ERROR':
        return this.play(ch.error, { crossfade: ch.crossfade.uncertain, rate: ch.uncertainRate }).then(noop);

      case 'GOODBYE':
        return (async () => {
          const out = await this.play(ch.goodbye, { crossfade: ch.crossfade.goodbye });
          if (tok === this.token && out === 'ended') this.host.setVisible(false);
        })();
    }
  }

  dispose() {
    this.cancel();
  }
}

function noop() {
  /* esito ignorato */
}
