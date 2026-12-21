/** Tipi del motore video (nessuna dipendenza da React). */

export interface EngineClipSource {
  /** identificativo univoco della clip */
  name: string;
  /** URL del file MP4 stacked-alpha (http(s), relativo, blob: o data:) */
  src: string;
}

export interface EnginePlayOptions {
  /** ripete la clip finché un'altra play()/stop() non la interrompe */
  loop?: boolean;
  /** durata della dissolvenza incrociata in ms se la clip precedente è a metà (default 250; 0 = taglio netto) */
  crossfade?: number;
  /** velocità di riproduzione (default 1) */
  rate?: number;
  /** svuota subito il canvas e non mostra nulla finché non è pronto il primo fotogramma della nuova clip
   *  (per le entrate da fuori scena: niente fotogramma precedente lasciato a schermo durante il caricamento) */
  blank?: boolean;
  /** secondo della clip da cui partire (default 0) */
  start?: number;
}

/** esito di una riproduzione */
export type PlayOutcome = 'ended' | 'interrupted' | 'stopped' | 'error';

export interface EngineEvents {
  onStart?: (name: string, loop: boolean) => void;
  onEnd?: (name: string, outcome: PlayOutcome) => void;
  onLoop?: (name: string, iteration: number) => void;
  onLoad?: (name: string) => void;
  /** fatal = il player non può più disegnare (es. shader non ricompilabile dopo la perdita del contesto) */
  onError?: (name: string | null, error: Error, fatal: boolean) => void;
  /** il browser ha bloccato play() (autoplay, risparmio energetico): si riprova al primo tocco */
  onBlocked?: (name: string) => void;
  onFirstFrame?: () => void;
  onFrame?: (name: string, time: number) => void;
  onContextLost?: () => void;
  onContextRestored?: () => void;
}
