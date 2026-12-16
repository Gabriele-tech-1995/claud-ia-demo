/** Configurazione delle animazioni: per aggiungere una clip basta aggiungere una voce a `clips`. */

export type PreloadPolicy =
  /** scaricata subito: l'evento `ready` attende queste clip */
  | 'eager'
  /** scaricata in differita, nei momenti di inattività dopo `ready` (o al primo play se richiesta prima) */
  | 'lazy'
  /** scaricata solo al primo play() o con preload() esplicito */
  | 'manual';

export interface ClipConfig {
  /** identificativo univoco, usato da play('nome') */
  name: string;
  /** URL del file MP4 stacked-alpha (vedi docs/CLIP_SPEC.md) */
  src: string;
  /** default 'lazy' */
  preload?: PreloadPolicy;
  /** valori predefiniti quando la clip viene avviata senza opzioni */
  loop?: boolean;
  rate?: number;
  /** ms di dissolvenza incrociata se interrompe una clip a metà (default 250) */
  crossfade?: number;
  /** etichetta leggibile (pagina demo, strumenti) */
  label?: string;
}

/** Associazione tra stati semantici e clip. Ogni campo indica il NOME di una clip in `clips`. */
export interface Choreography {
  intro: string;
  greet: string;
  /** clip di riposo usata nei passaggi di stato (rientro dopo parlato/ascolto) */
  idle: string;
  /** clip della "micro-vita" in riposo, scelte a caso senza ripetere la precedente (default: [idle]) */
  life?: string[];
  /** ascolto: una clip o più clip alternate a caso (es. ascolto e cenno di conferma) */
  listen: string | string[];
  think: string;
  /** clip di parlato, scelte a caso senza ripetere la precedente finché il parlato è attivo */
  talk: string[];
  uncertain: string;
  error: string;
  goodbye: string;
  /** gesto firma eseguito una sola volta al primo riposo dopo intro/saluto (facoltativo) */
  signature?: string;
  /** velocità della clip di incertezza/errore */
  uncertainRate: number;
  /** dissolvenze (ms) quando lo stato interrompe una clip a metà */
  crossfade: { idle: number; listen: number; think: number; talk: number; uncertain: number; goodbye: number };
  /** intervallo della "micro-vita" in riposo (ms) */
  lifeMinMs: number;
  lifeMaxMs: number;
  /** se una clip di parlato ha meno di questi secondi residui, la si lascia finire invece di dissolvere */
  talkTailSeconds: number;
  /** con prefers-reduced-motion l'intro è sostituita dalla clip di riposo a questa velocità */
  reducedIntroRate: number;
}

export interface AvatarConfig {
  clips: ClipConfig[];
  /** dimensione di UN fotogramma visibile (metà del video stacked). Default 720×1280. */
  frameWidth?: number;
  frameHeight?: number;
  choreography?: Partial<Choreography>;
}
