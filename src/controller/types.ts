import type { PlayOutcome } from '../engine/types';

/** Stati semantici del personaggio (indipendenti da chat, voce o API). */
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

export const AVATAR_STATES: readonly AvatarState[] = [
  'OFFSTAGE', 'INTRO', 'GREETING', 'IDLE', 'LISTENING', 'THINKING', 'SPEAKING', 'UNCERTAIN', 'ERROR', 'GOODBYE',
];

export interface PlayOptions {
  /** ripete finché un altro comando non la interrompe (default: valore della configurazione, poi false) */
  loop?: boolean;
  /** ms di dissolvenza incrociata se la clip corrente è a metà (default: configurazione, poi 250) */
  crossfade?: number;
  /** velocità (default: configurazione, poi 1) */
  rate?: number;
  /** canvas vuoto finché la nuova clip non ha il suo primo fotogramma (default false) */
  blank?: boolean;
}

export type { PlayOutcome };

export interface AvatarEventMap {
  /** tutte le clip 'eager' sono pronte (o fallite: vedi `failed`) */
  ready: { loaded: string[]; failed: string[] };
  /** avanzamento del precaricamento delle clip 'eager' */
  progress: { loaded: number; total: number; name: string };
  /** una clip qualsiasi è stata scaricata (anche in differita) */
  load: { name: string };
  /** inizio di un'animazione */
  clipstart: { name: string; loop: boolean; state: AvatarState | null };
  /** fine di un'animazione, con esito */
  clipend: { name: string; outcome: PlayOutcome; state: AvatarState | null };
  /** nuova iterazione di una clip in loop */
  cliploop: { name: string; iteration: number };
  /** errore; fatal = il personaggio non può essere disegnato e va mostrata l'immagine di fallback */
  error: { name: string | null; error: Error; fatal: boolean };
  statechange: { state: AvatarState; prev: AvatarState };
  /** il personaggio entra/esce di scena (opacità globale) */
  visibility: { visible: boolean };
  /** il browser ha bloccato la riproduzione (autoplay): riprende al primo tocco */
  blocked: { name: string };
  /** primo fotogramma disegnato */
  firstframe: Record<string, never>;
  /** a ogni giro di disegno: clip corrente e suo tempo (s), per sincronizzare movimenti di pagina col video */
  frame: { name: string; time: number };
  /** il contesto grafico è andato perso (reset della scheda video, ritorno dal secondo piano): mostrare la posa statica finché non torna */
  contextlost: Record<string, never>;
  /** il contesto grafico è tornato: il personaggio viene ridisegnato */
  contextrestored: Record<string, never>;
  /** il controller ha rinunciato a WebGL: mostrare l'immagine statica */
  fallback: { reason: string; error?: Error };
}

export interface ControllerOptions {
  /** riduce il movimento (intro sostituita, niente micro-vita). Default: false */
  reducedMotion?: boolean;
  /**
   * Quando scaricare le clip 'lazy':
   *  - 'idle' (default): una alla volta nei momenti di inattività dopo `ready`;
   *  - 'on-demand': solo al primo play() o con preload().
   */
  lazyStrategy?: 'idle' | 'on-demand';
}
