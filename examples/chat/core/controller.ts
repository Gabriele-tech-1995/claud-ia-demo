import { AvatarStateMachine } from './machine';
import { MockConversationEngine } from './mockEngine';
import type {
  AvatarEvent,
  AvatarRenderer,
  AvatarState,
  ChatMessage,
  ControllerSettings,
  ConversationEngine,
  Gesture,
  LogEntry,
  SpeechFrame,
} from './types';
import { VoiceEngine, type SpeakHandle } from './voice';

/** Timeout di sicurezza per gli stati one-shot: se il renderer non risolve, si prosegue e si registra un errore. */
const ONE_SHOT_TIMEOUT: Partial<Record<AvatarState, number>> = {
  INTRO: 15000,
  GREETING: 12000,
  UNCERTAIN: 8000,
  ERROR: 6000,
  GOODBYE: 8000,
};
const MIN_THINKING_MS = 900;
const TYPING_IDLE_MS = 3500;

export const GREETING_TEXT =
  'Ciao, sono CLAUD-IA, l\'assistente virtuale di Evergreen Life. Sono qui per aiutarti: scrivimi pure quando vuoi.';

type Listener = () => void;

/**
 * Orchestratore: unico punto che conosce macchina a stati, chat, voce, motore conversazionale e renderer.
 * Il renderer è intercambiabile (5 prototipi), il motore anche (mock ↔ motore proprietario).
 */
export class AvatarController {
  readonly machine = new AvatarStateMachine();
  readonly voice = new VoiceEngine();
  messages: ChatMessage[] = [];
  logs: LogEntry[] = [];
  settings: ControllerSettings = { voiceEnabled: false, readingCps: 34 };
  /** ultimo fotogramma di parlato (utile ai pannelli di debug) */
  lastFrame: SpeechFrame = { viseme: 'sil', jaw: 0, wide: 0, round: 0, voiced: false };
  currentGesture: Gesture = 'none';

  private renderer: AvatarRenderer | null = null;
  private listeners = new Set<Listener>();
  private frameListeners = new Set<(f: SpeechFrame) => void>();
  private speakHandle: SpeakHandle | null = null;
  private abort: AbortController | null = null;
  private typingTimer: ReturnType<typeof setTimeout> | null = null;
  private epoch = 0; // invalida le sequenze asincrone dopo un reset
  private idSeq = 0;
  /** messaggio inviato mentre lei pensa/risponde/saluta: viene evaso al prossimo IDLE, mai perso */
  private queued: string | null = null;

  constructor(public engine: ConversationEngine = new MockConversationEngine()) {
    this.machine.onTransition((rec) => {
      this.log('info', `${rec.from} → ${rec.to}  [${rec.event}]${rec.note ? ' · ' + rec.note : ''}`);
      this.runRenderer(rec.to, rec.from);
      this.emit();
      if (rec.to === 'GOODBYE' || rec.to === 'OFFSTAGE') this.queued = null;
      if (rec.to === 'IDLE' && this.queued) {
        const t = this.queued;
        this.queued = null;
        queueMicrotask(() => void this.sendUserMessage(t, true));
      }
    });
    this.machine.onRejected((state, event) => {
      this.log('warn', `Transizione rifiutata: evento ${event} non valido nello stato ${state}`);
    });
  }

  // ---------------------------------------------------------------- renderer
  attachRenderer(r: AvatarRenderer) {
    this.renderer = r;
    this.log('info', 'Renderer collegato');
  }
  detachRenderer(r: AvatarRenderer) {
    if (this.renderer === r) this.renderer = null;
  }

  private pending = new Map<AvatarState, Promise<void>>();

  private runRenderer(state: AvatarState, prev: AvatarState) {
    if (!this.renderer) return;
    let result: void | Promise<void>;
    try {
      result = this.renderer.enterState(state, prev);
    } catch (e) {
      this.log('error', `Renderer: eccezione in enterState(${state}): ${(e as Error).message}`);
      return;
    }
    const timeout = ONE_SHOT_TIMEOUT[state];
    if (result && timeout) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const guard = new Promise<void>((res) => {
        timer = setTimeout(() => {
          this.log('error', `Renderer: animazione ${state} non conclusa entro ${timeout} ms (timeout di sicurezza)`);
          res();
        }, timeout);
      });
      const done = result
        .catch((e) => this.log('error', `Renderer: animazione ${state} fallita: ${(e as Error).message}`))
        .finally(() => clearTimeout(timer));
      this.pending.set(state, Promise.race([done, guard]) as Promise<void>);
    } else if (timeout) {
      this.pending.set(state, Promise.resolve());
    }
  }

  private waitRenderer(state: AvatarState): Promise<void> {
    return this.pending.get(state) ?? Promise.resolve();
  }

  // ---------------------------------------------------------------- public API
  get state(): AvatarState {
    return this.machine.state;
  }

  /** Avvia (o riavvia) la sequenza introduttiva completa: INTRO → GREETING → IDLE. */
  async startIntro() {
    this.hardReset();
    const ep = this.epoch;
    this.machine.send('START');
    await this.waitRenderer('INTRO');
    if (ep !== this.epoch) return;
    this.machine.send('INTRO_DONE');
    const msg = this.pushMessage('assistant', GREETING_TEXT, { kind: 'greeting', visibleChars: 0 });
    const speech = this.speakInto(msg);
    await Promise.all([this.waitRenderer('GREETING'), speech]);
    if (ep !== this.epoch) return;
    if (this.state === 'GREETING') this.machine.send('GREETING_DONE');
  }

  /** Salta l'introduzione (utente abituale): il personaggio è subito a riposo. */
  skipIntro() {
    this.hardReset();
    this.machine.send('SKIP_INTRO');
  }

  /** Riporta tutto allo stato iniziale (chat vuota, personaggio fuori scena). */
  hardReset() {
    this.epoch++;
    this.queued = null;
    this.abort?.abort();
    this.speakHandle?.cancel();
    this.speakHandle = null;
    if (this.typingTimer) clearTimeout(this.typingTimer);
    this.messages = [];
    this.pending.clear();
    this.renderer?.reset();
    if (this.state !== 'OFFSTAGE') this.machine.send('RESET', 'riavvio');
    this.emit();
  }

  notifyTyping(hasText: boolean) {
    if (this.typingTimer) clearTimeout(this.typingTimer);
    if (!hasText) {
      if (this.state === 'LISTENING') this.machine.send('USER_STOPPED_TYPING');
      return;
    }
    if (this.state === 'IDLE' || this.state === 'GREETING') this.machine.send('USER_TYPING');
    this.typingTimer = setTimeout(() => {
      if (this.state === 'LISTENING') this.machine.send('USER_STOPPED_TYPING', 'inattività');
    }, TYPING_IDLE_MS);
  }

  async sendUserMessage(text: string, alreadyShown = false) {
    text = text.trim();
    if (!text) return;
    if (this.state === 'OFFSTAGE' || this.state === 'INTRO') {
      // l'utente scrive prima dell'intro: il personaggio entra subito senza sequenza completa
      this.machine.send('SKIP_INTRO', 'messaggio prima dell\'intro');
    }
    if (this.state === 'GREETING') {
      this.speakHandle?.cancel();
      this.machine.send('GREETING_DONE', 'interrotto dall\'utente');
    }
    if (this.state === 'SPEAKING') this.speakHandle?.cancel();
    if (this.typingTimer) clearTimeout(this.typingTimer);
    if (!alreadyShown) this.pushMessage('user', text);
    if (!this.machine.can('USER_SUBMIT')) {
      this.queued = text;
      this.log('info', `Messaggio in coda: verrà evaso appena CLAUD-IA torna disponibile (stato ${this.state})`);
      return;
    }
    if (!this.machine.send('USER_SUBMIT')) return;

    const ep = this.epoch;
    this.abort?.abort();
    this.abort = new AbortController();
    const t0 = performance.now();
    try {
      const reply = await this.engine.ask(text, this.messages, this.abort.signal);
      const elapsed = performance.now() - t0;
      if (elapsed < MIN_THINKING_MS) await sleep(MIN_THINKING_MS - elapsed);
      if (ep !== this.epoch || this.state !== 'THINKING') return;

      if (reply.confidence === 'low') {
        this.machine.send('ANSWER_UNCERTAIN', 'confidenza bassa');
        await this.waitRenderer('UNCERTAIN');
        if (ep !== this.epoch) return;
      }
      this.machine.send('ANSWER_READY');
      const msg = this.pushMessage('assistant', reply.text, {
        source: reply.source,
        kind: reply.intent === 'goodbye' ? 'goodbye' : reply.confidence === 'low' ? 'uncertain' : 'normal',
        visibleChars: 0,
      });
      if (reply.gesture) this.setGesture(reply.gesture);
      await this.speakInto(msg);
      if (ep !== this.epoch) return;
      this.setGesture('none');
      if (reply.intent === 'goodbye') {
        this.machine.send('BYE');
        await this.waitRenderer('GOODBYE');
        if (ep !== this.epoch) return;
        this.machine.send('GOODBYE_DONE');
      } else if ((this.state as AvatarState) === 'SPEAKING') {
        this.machine.send('SPEECH_DONE');
      }
    } catch (e) {
      if ((e as Error).name === 'AbortError' || ep !== this.epoch) return;
      this.log('error', `Motore conversazionale: ${(e as Error).message}`);
      this.machine.send('ANSWER_FAILED', (e as Error).message);
      this.pushMessage('assistant', 'Scusami, in questo momento non riesco a rispondere. Riprova tra poco.', {
        kind: 'error',
        source: 'Messaggio di errore del sistema',
      });
      await this.waitRenderer('ERROR');
      if (ep !== this.epoch) return;
      this.machine.send('RECOVERED');
    }
  }

  setVoiceEnabled(on: boolean) {
    this.settings.voiceEnabled = on;
    if (!on && typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
    this.log('info', on ? 'Voce sintetica dimostrativa ATTIVATA (Fase 2)' : 'Voce disattivata (esperienza Fase 1)');
    this.emit();
  }

  /** Modalità sviluppatore: forza uno stato per osservarne l'animazione. */
  forceState(s: AvatarState) {
    this.speakHandle?.cancel();
    this.abort?.abort();
    this.epoch++;
    this.machine.force(s);
    if (s === 'SPEAKING') {
      const msg = this.pushMessage('assistant', 'Questa è una frase di prova per osservare il labiale e i gesti.', {
        visibleChars: 0,
        source: 'Test dal pannello sviluppatore',
      });
      const ep = this.epoch;
      this.setGesture('explain');
      this.speakInto(msg).then(() => {
        if (ep === this.epoch && this.state === 'SPEAKING') this.machine.send('SPEECH_DONE');
      });
    }
  }

  // ---------------------------------------------------------------- subscriptions
  subscribe(l: Listener) {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }
  onSpeechFrame(l: (f: SpeechFrame) => void) {
    this.frameListeners.add(l);
    return () => this.frameListeners.delete(l);
  }

  log(level: LogEntry['level'], message: string) {
    this.logs.push({ at: performance.now(), level, message });
    if (this.logs.length > 400) this.logs.shift();
    if (level === 'error') console.error('[CLAUD-IA]', message);
    this.emit();
  }

  dispose() {
    this.epoch++;
    this.queued = null;
    if (this.typingTimer) clearTimeout(this.typingTimer);
    this.abort?.abort();
    this.speakHandle?.cancel();
    this.listeners.clear();
    this.frameListeners.clear();
  }

  // ---------------------------------------------------------------- internals
  private setGesture(g: Gesture) {
    this.currentGesture = g;
    try {
      this.renderer?.gesture?.(g);
    } catch (e) {
      this.log('error', `Renderer: eccezione in gesture(${g}): ${(e as Error).message}`);
    }
  }

  private speakInto(msg: ChatMessage): Promise<unknown> {
    this.speakHandle?.cancel();
    const handle = this.voice.speak(msg.text, {
      voice: this.settings.voiceEnabled,
      cps: this.settings.readingCps,
      onChars: (n) => {
        if (msg.visibleChars !== n) {
          msg.visibleChars = n;
          this.messages = [...this.messages];
          this.emitThrottled();
        }
      },
      onFrame: (f) => {
        this.lastFrame = f;
        try {
          this.renderer?.speech(f);
        } catch (e) {
          /* un renderer che fallisce sul labiale non deve bloccare la chat */
        }
        this.frameListeners.forEach((l) => l(f));
      },
      onLog: (lvl, m) => this.log(lvl, m),
    });
    this.speakHandle = handle;
    return handle.done.then((how) => {
      if (msg.visibleChars !== msg.text.length) {
        msg.visibleChars = msg.text.length;
        this.messages = [...this.messages];
        this.emit();
      }
      return how;
    });
  }

  private pushMessage(
    role: ChatMessage['role'],
    text: string,
    extra: Partial<Omit<ChatMessage, 'id' | 'role' | 'text'>> = {},
  ): ChatMessage {
    const msg: ChatMessage = {
      id: `m${++this.idSeq}`,
      role,
      text,
      visibleChars: extra.visibleChars ?? text.length,
      source: extra.source,
      kind: extra.kind ?? 'normal',
      at: Date.now(),
    };
    this.messages = [...this.messages, msg];
    this.emit();
    return msg;
  }

  private emitScheduled = false;
  private emitThrottled() {
    if (this.emitScheduled) return;
    this.emitScheduled = true;
    requestAnimationFrame(() => {
      this.emitScheduled = false;
      this.emit();
    });
  }

  private emit() {
    this.listeners.forEach((l) => l());
  }

  /** Accesso diretto per test: invia un evento qualsiasi alla macchina. */
  send(event: AvatarEvent) {
    return this.machine.send(event);
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
