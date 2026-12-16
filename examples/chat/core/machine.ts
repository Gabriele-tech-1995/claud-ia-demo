import type { AvatarEvent, AvatarState, TransitionRecord } from './types';

/**
 * Tabella delle transizioni ESPLICITA: tutto ciò che non è elencato qui viene rifiutato e registrato.
 * Leggibile come documentazione: stato -> evento -> stato successivo.
 */
export const TRANSITIONS: Record<AvatarState, Partial<Record<AvatarEvent, AvatarState>>> = {
  OFFSTAGE: { START: 'INTRO', SKIP_INTRO: 'IDLE' },
  INTRO: { INTRO_DONE: 'GREETING', SKIP_INTRO: 'IDLE', RESET: 'OFFSTAGE' },
  GREETING: { GREETING_DONE: 'IDLE', USER_TYPING: 'LISTENING', RESET: 'OFFSTAGE' },
  IDLE: { USER_TYPING: 'LISTENING', USER_SUBMIT: 'THINKING', BYE: 'GOODBYE', RESET: 'OFFSTAGE' },
  LISTENING: {
    USER_STOPPED_TYPING: 'IDLE',
    USER_SUBMIT: 'THINKING',
    RESET: 'OFFSTAGE',
  },
  THINKING: {
    ANSWER_READY: 'SPEAKING',
    ANSWER_UNCERTAIN: 'UNCERTAIN',
    ANSWER_FAILED: 'ERROR',
    RESET: 'OFFSTAGE',
  },
  UNCERTAIN: { ANSWER_READY: 'SPEAKING', RESET: 'OFFSTAGE' },
  SPEAKING: { SPEECH_DONE: 'IDLE', USER_SUBMIT: 'THINKING', BYE: 'GOODBYE', RESET: 'OFFSTAGE' },
  ERROR: { RECOVERED: 'IDLE', RESET: 'OFFSTAGE' },
  GOODBYE: { GOODBYE_DONE: 'OFFSTAGE', RESET: 'OFFSTAGE' },
};

type Listener = (rec: TransitionRecord) => void;
type RejectListener = (state: AvatarState, event: AvatarEvent) => void;

export class AvatarStateMachine {
  private _state: AvatarState = 'OFFSTAGE';
  private listeners = new Set<Listener>();
  private rejectListeners = new Set<RejectListener>();
  readonly history: TransitionRecord[] = [];

  get state(): AvatarState {
    return this._state;
  }

  can(event: AvatarEvent): boolean {
    return TRANSITIONS[this._state][event] !== undefined;
  }

  /** Restituisce true se la transizione è avvenuta. */
  send(event: AvatarEvent, note?: string): boolean {
    const next = TRANSITIONS[this._state][event];
    if (!next) {
      this.rejectListeners.forEach((l) => l(this._state, event));
      return false;
    }
    this.go(next, event, note);
    return true;
  }

  /** Solo per la modalità sviluppatore: forza uno stato qualsiasi (registrato come FORCE). */
  force(to: AvatarState, note = 'forzato da pannello sviluppatore') {
    this.go(to, 'FORCE', note);
  }

  private go(to: AvatarState, event: AvatarEvent, note?: string) {
    const rec: TransitionRecord = { at: performance.now(), from: this._state, to, event, note };
    this._state = to;
    this.history.push(rec);
    if (this.history.length > 300) this.history.shift();
    this.listeners.forEach((l) => l(rec));
  }

  onTransition(l: Listener) {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }

  onRejected(l: RejectListener) {
    this.rejectListeners.add(l);
    return () => this.rejectListeners.delete(l);
  }
}
