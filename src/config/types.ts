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
/** un passo del riposo deciso da `Choreography.lifeDirector` */
export interface LifeStep {
  clip: string | null;
  waitMs: number;
  rate?: number;
}

export interface Choreography {
  intro: string;
  greet: string;
  /** clip di riposo usata nei passaggi di stato (rientro dopo parlato/ascolto) */
  idle: string;
  /** clip della "micro-vita" in riposo, scelte a caso senza ripetere la precedente (default: [idle]) */
  life?: string[];
  /**
   * distanza minima (ms) tra due esecuzioni della stessa clip di micro-vita o di parlato: un gesto riconoscibile
   * (es. lo sguardo di lato) non deve tornare troppo presto anche se il sorteggio lo ripescherebbe
   */
  lifeSpacingMs?: Readonly<Record<string, number>>;
  /**
   * Regia del riposo (facoltativa). Se c'è, decide lei ogni passo al posto del sorteggio di `life`: quale clip,
   * dopo quanta pausa sulla posa di riposo e a che velocità; `clip: null` = resta ferma per `waitMs` e richiedi.
   * Senza, il riposo funziona come sempre (`life`, `lifeMinMs`, `lifeMaxMs`).
   */
  lifeDirector?: () => LifeStep;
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
  /** @deprecated non più usato: con prefers-reduced-motion non parte nessuna clip, resta la posa statica */
  reducedIntroRate: number;
}

export interface AvatarConfig {
  clips: ClipConfig[];
  /** dimensione di UN fotogramma visibile (metà del video stacked). Default 720×1280. */
  frameWidth?: number;
  frameHeight?: number;
  choreography?: Partial<Choreography>;
}

// ─────────────────────────── eventi dell'interfaccia (cue) ───────────────────────────

/** Composizione della pagina: decide la variante dei gesti che indicano un elemento (es. cambio lingua). */
export type AvatarLayout = 'desktop' | 'mobile';

/** Una clip, un insieme da alternare, oppure varianti per composizione. */
export type CueClip =
  | string
  | readonly string[]
  | { readonly desktop: string | readonly string[]; readonly mobile: string | readonly string[] };

/**
 * Regola di un evento dell'interfaccia (cue): quale clip suonare e con quale precedenza.
 * Ogni clip parte e finisce sulla posa di riposo, quindi i cue si possono richiamare in qualsiasi ordine.
 */
export interface CueRule {
  clip: CueClip;
  /** precedenza: un cue interrompe quello in corso solo se ha priorità STRETTAMENTE maggiore */
  priority: number;
  /** ms massimi di attesa se c'è un cue in corso; oltre, il cue è obsoleto e viene scartato. Default 1500 */
  ttlMs?: number;
  /** una sola volta per ingresso nell'esperienza (es. benvenuto); si riattiva con `enterExperience()` */
  oncePerEntry?: boolean;
  /** dissolvenza quando interrompe una clip a metà (ms). Default 220 */
  crossfade?: number;
  rate?: number;
  /** 'leave' = dopo la clip il personaggio esce di scena (dissolvenza) fino al prossimo `enterExperience()` */
  then?: 'rest' | 'leave';
}

export type CueRules<C extends string = string> = Readonly<Record<C, CueRule>>;

/** Un personaggio completo: clip, regia degli stati, eventi e poster. Il motore è lo stesso per tutti. */
export interface CharacterDefinition<C extends string = string> {
  id: string;
  /** testo per lettori di schermo: deve dichiarare che è un personaggio virtuale generato con IA */
  ariaLabel: string;
  config: AvatarConfig;
  cues: CueRules<C>;
  /** immagine statica (posa di riposo, sfondo trasparente) per fallback e reduced motion */
  posterSrc?: string;
}
