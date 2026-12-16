/**
 * CLAUD-IA — contratti condivisi tra motore conversazionale, controller e renderer del personaggio.
 * Il renderer (la "faccia") non conosce il motore AI; il motore non conosce il renderer.
 */

/** Stati espliciti del personaggio. OFFSTAGE = non ancora comparso / uscito di scena. */
export type AvatarState =
  | 'OFFSTAGE'
  | 'INTRO'
  | 'GREETING'
  | 'IDLE'
  | 'LISTENING'
  | 'THINKING'
  | 'SPEAKING'
  | 'UNCERTAIN'
  | 'ERROR'
  | 'GOODBYE';

export const AVATAR_STATES: AvatarState[] = [
  'OFFSTAGE', 'INTRO', 'GREETING', 'IDLE', 'LISTENING', 'THINKING', 'SPEAKING', 'UNCERTAIN', 'ERROR', 'GOODBYE',
];

/** Eventi che fanno avanzare la macchina a stati. */
export type AvatarEvent =
  | 'START'            // avvia l'introduzione
  | 'SKIP_INTRO'       // salta direttamente al riposo (es. utente abituale)
  | 'INTRO_DONE'
  | 'GREETING_DONE'
  | 'USER_TYPING'
  | 'USER_STOPPED_TYPING'
  | 'USER_SUBMIT'
  | 'ANSWER_READY'
  | 'ANSWER_UNCERTAIN'
  | 'ANSWER_FAILED'
  | 'SPEECH_DONE'
  | 'RECOVERED'
  | 'BYE'
  | 'GOODBYE_DONE'
  | 'RESET'
  | 'FORCE';           // solo modalità sviluppatore

/**
 * Viseme semplificati (sottoinsieme compatibile con Oculus/Azure/ARKit):
 *  sil = bocca chiusa a riposo, PP = m/b/p, FF = f/v, TH, DD = t/d/n/l, kk = k/g, CH = sc/ci/gi,
 *  SS = s/z, RR = r, aa, E, I, O, U.
 */
export type Viseme = 'sil' | 'PP' | 'FF' | 'TH' | 'DD' | 'kk' | 'CH' | 'SS' | 'RR' | 'aa' | 'E' | 'I' | 'O' | 'U';

/** Un fotogramma di parlato, emesso ~60 volte al secondo mentre il personaggio parla. */
export interface SpeechFrame {
  viseme: Viseme;
  /** 0..1 apertura indicativa della mandibola */
  jaw: number;
  /** 0..1 larghezza labbra (sorriso/E/I alto, O/U basso) */
  wide: number;
  /** 0..1 arrotondamento labbra (O/U) */
  round: number;
  /** true se il frame proviene da voce reale (Web Speech), false se simulato dal testo */
  voiced: boolean;
}

export const SILENT_FRAME: SpeechFrame = { viseme: 'sil', jaw: 0, wide: 0, round: 0, voiced: false };

/** Gesto suggerito dal controller al renderer durante una risposta (il renderer può ignorarlo). */
export type Gesture = 'none' | 'explain' | 'emphasis' | 'point' | 'open-hands' | 'nod' | 'shrug' | 'wave';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  /** testo completo */
  text: string;
  /** quanta parte del testo è già "detta" (typewriter); === text.length a fine risposta */
  visibleChars: number;
  /** fonte mostrata sotto la risposta (requisito del registro idee) */
  source?: string;
  kind?: 'normal' | 'uncertain' | 'error' | 'greeting' | 'goodbye';
  at: number;
}

export interface EngineReply {
  text: string;
  /** high = risposta trovata nelle fonti; low = il motore non è sicuro → stato UNCERTAIN */
  confidence: 'high' | 'low';
  source?: string;
  intent?: 'answer' | 'goodbye' | 'smalltalk';
  gesture?: Gesture;
}

/**
 * Interfaccia verso il motore AI proprietario del CTO.
 * Nella demo è implementata da MockConversationEngine; in produzione da un adapter HTTP/WebSocket.
 */
export interface ConversationEngine {
  readonly name: string;
  ask(text: string, history: ChatMessage[], signal: AbortSignal): Promise<EngineReply>;
}

export interface TransitionRecord {
  at: number;
  from: AvatarState;
  to: AvatarState;
  event: AvatarEvent;
  note?: string;
}

export interface LogEntry {
  at: number;
  level: 'info' | 'warn' | 'error';
  message: string;
}

/**
 * Contratto che ogni rappresentazione grafica del personaggio deve implementare.
 * Il controller chiama questi metodi; il renderer non chiama mai il motore conversazionale.
 */
export interface AvatarRenderer {
  /**
   * Invocato a ogni cambio di stato. Per gli stati "one-shot" (INTRO, GREETING, UNCERTAIN, ERROR, GOODBYE)
   * la Promise deve risolversi a fine animazione: il controller la attende (con timeout di sicurezza).
   * Per gli stati continui (IDLE, LISTENING, THINKING, SPEAKING) basta impostare il loop e tornare subito.
   * Se l'animazione viene interrotta da un nuovo stato, risolvere comunque la Promise.
   */
  enterState(state: AvatarState, prev: AvatarState): void | Promise<void>;
  /** Fotogrammi di parlato (lip-sync), solo durante SPEAKING/GREETING. */
  speech(frame: SpeechFrame): void;
  /** Gesto suggerito durante la risposta. Opzionale. */
  gesture?(g: Gesture): void;
  /** Interrompe ogni animazione in corso e torna alla posa iniziale (usato da "Riproduci intro"). */
  reset(): void;
  dispose(): void;
}

export interface ControllerSettings {
  /** Fase 2: voce sintetica dimostrativa. Off = esperienza Fase 1 (solo testo). */
  voiceEnabled: boolean;
  /** caratteri al secondo del "typewriter" quando la voce è spenta */
  readingCps: number;
}
