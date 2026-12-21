/**
 * CLAUD-IA, il personaggio definitivo (master approvato il 18/12/2026) e le sue animazioni.
 *
 * Ogni animazione è UNA ripresa generata continua (mai rimontata ripetendo o invertendo fotogrammi).
 * Tutte, tranne l'entrata, partono e finiscono sulla stessa posa di riposo: si possono concatenare in
 * qualunque ordine senza scatti. L'entrata finisce sulla posa di riposo.
 *
 * In Roots se ne usano tre: ENTRATA all'apertura, SALUTO appena arrivata, poi RIPOSO (due clip alternate)
 * per sempre, anche durante la chat. Le altre quattro (ascolto, spiegazione, sorriso, errore) sono pronte
 * per la chat vera: si richiamano con gli eventi di `CLAUDIA_CUE_RULES` (vedi docs/CONSEGNE.md).
 *
 * Nessun import di file: gli URL vengono costruiti da una cartella base, così il pacchetto funziona con
 * qualunque bundler o CDN. Per i progetti Vite/webpack che importano i sorgenti c'è anche `bundled.ts`.
 */
import type { AvatarConfig, Choreography, ClipConfig, CueRules } from './types';

/** clip incluse, nell'ordine in cui conviene scaricarle */
export const CLAUDIA_CLIP_NAMES = ['entrata', 'riposo', 'saluto', 'riposo2', 'ascolto', 'spiegazione', 'sorriso', 'errore'] as const;
export type ClaudiaClipName = (typeof CLAUDIA_CLIP_NAMES)[number];

const META: Record<ClaudiaClipName, Omit<ClipConfig, 'name' | 'src'>> = {
  entrata: { preload: 'eager', label: 'Entrata (si affaccia da sinistra e cammina fino al banco), 7,9 s' },
  riposo: { preload: 'eager', label: 'Riposo 1 (respiro, ciglia, sorriso accennato), 5 s' },
  saluto: { preload: 'eager', label: 'Saluto con la mano destra, 5 s' },
  riposo2: { preload: 'lazy', label: 'Riposo 2 (sguardo di lato e ritorno), 5 s' },
  ascolto: { preload: 'lazy', label: 'Ascolto (si sporge, inclina la testa, annuisce), 5 s' },
  spiegazione: { preload: 'lazy', label: 'Spiegazione (gesti delle mani, labbra quasi chiuse), 5 s' },
  sorriso: { preload: 'lazy', label: 'Sorriso aperto, 5 s' },
  errore: { preload: 'lazy', label: 'Errore (dispiaciuta e comprensiva, poi rassicura), 5 s' },
};

/** Costruisce la lista clip a partire da una mappa nome → URL. */
export function claudiaClipsFromUrls(urls: Record<ClaudiaClipName, string>): ClipConfig[] {
  return CLAUDIA_CLIP_NAMES.map((name) => ({ name, src: urls[name], ...META[name] }));
}

/** Costruisce la lista clip da una cartella pubblica, es. `/claudia/clips` → `/claudia/clips/entrata.mp4`. */
export function claudiaClipsFromBase(baseUrl: string): ClipConfig[] {
  const b = baseUrl.replace(/\/+$/, '');
  return claudiaClipsFromUrls(Object.fromEntries(CLAUDIA_CLIP_NAMES.map((n) => [n, `${b}/${n}.mp4`])) as Record<ClaudiaClipName, string>);
}

/**
 * Regia di Roots: entrata, saluto, poi solo riposo. Tutti gli stati della conversazione (ascolto, parlato,
 * riflessione, incertezza, errore, congedo) restano sul riposo finché la chat vera non decide altrimenti.
 */
export const CLAUDIA_CHOREOGRAPHY: Choreography = {
  intro: 'entrata',
  greet: 'saluto',
  idle: 'riposo',
  // attesa viva, senza pause: quasi sempre il riposo 1, ogni tanto il 2 (mai due volte di fila)
  life: ['riposo', 'riposo', 'riposo2'],
  // lo sguardo di lato è un gesto riconoscibile: mai più di uno ogni 18 s (e la regia lo usa anche per il cambio lingua)
  lifeSpacingMs: { riposo2: 18000 },
  lifeMinMs: 0,
  lifeMaxMs: 0,
  listen: 'riposo',
  think: 'riposo',
  talk: ['riposo', 'riposo', 'riposo2'],
  uncertain: 'riposo',
  error: 'riposo',
  goodbye: 'riposo',
  signature: undefined,
  uncertainRate: 1,
  crossfade: { idle: 260, listen: 240, think: 240, talk: 220, uncertain: 240, goodbye: 240 },
  talkTailSeconds: 1.6,
  reducedIntroRate: 1,
};

export function createClaudiaConfig(clips: ClipConfig[], extra: Partial<AvatarConfig> = {}): AvatarConfig {
  return { frameWidth: 720, frameHeight: 1280, ...extra, clips, choreography: { ...CLAUDIA_CHOREOGRAPHY, ...extra.choreography } };
}

/** Eventi dell'interfaccia che il personaggio sa interpretare (per la chat). */
export const CLAUDIA_CUES = ['saluto', 'ascolto', 'spiegazione', 'sorriso', 'errore', 'sguardo'] as const;
export type ClaudiaCue = (typeof CLAUDIA_CUES)[number];

/**
 * Regole degli eventi: quale clip e con quale precedenza (errore > ascolto > sguardo > saluto > sorriso > spiegazione).
 * «sguardo» è il riposo 2 (si volta verso destra, rispetto a chi guarda, e torna): la regia lo usa quando nel
 * paesaggio succede qualcosa da quella parte (cambio lingua, uno stormo).
 * Un evento interrompe quello in corso solo se ha priorità maggiore; a fine clip si torna al riposo.
 *   const cues = useAvatarCues(avatar, CLAUDIA_CUE_RULES);
 *   cues.trigger('sorriso');
 */
export const CLAUDIA_CUE_RULES: CueRules<ClaudiaCue> = {
  errore: { clip: 'errore', priority: 90, ttlMs: 1500 },
  ascolto: { clip: 'ascolto', priority: 70, ttlMs: 800 },
  sguardo: { clip: 'riposo2', priority: 60, ttlMs: 600 },
  saluto: { clip: 'saluto', priority: 50, ttlMs: 4000, oncePerEntry: true },
  sorriso: { clip: 'sorriso', priority: 40, ttlMs: 1200 },
  spiegazione: { clip: 'spiegazione', priority: 30, ttlMs: 800 },
};

/**
 * Riposo 2, misurato sulla clip: la testa comincia a voltarsi verso destra (rispetto a chi guarda) a 0,9 s,
 * è girata del tutto a 1,9 s, è di nuovo frontale a 2,9 s. La regia aggancia a questi istanti gli eventi della pagina.
 */
export const CLAUDIA_SGUARDO = { clip: 'riposo2', side: 'r', start: 0.9, peak: 1.9, back: 2.9 } as const;

/**
 * Entrata: nel primo tratto il corpo è nascosto dietro un bordo verticale del fotogramma (lei si affaccia).
 * Coppie [fotogramma della camminata, posizione del bordo in px su 1080 di larghezza], misurate sulla clip:
 * la pagina sposta la figura perché quel bordo coincida con il bordo sinistro dello schermo.
 */
export const CLAUDIA_ENTRATA = {
  /** scena vuota prima della comparsa (s) */
  empty: 2 / 24,
  /** fine della comparsa dal bordo sinistro (s): da qui la clip mostra la camminata generata */
  peek: 20 / 24,
  /** i primi fotogrammi della camminata generata sono montati a metà velocità */
  slow: 24,
  /** fotogramma della camminata in cui parte lo spostamento e quello di arrivo al banco */
  walkFrom: 60,
  walkTo: 100,
  /** entrata corta (computer, dove il banco è lontano dal bordo): da qui (s) la clip mostra la figura intera che
   *  fa gli ultimi passi; la si mostra in dissolvenza, senza spostarla, così i piedi non scivolano */
  shortFrom: 96 / 24,
  /** spostamento (px del fotogramma) per averla tutta oltre il bordo sinistro prima della comparsa */
  hidden: 480,
  cut: [[0, 98], [46, 92], [48, 88], [50, 82], [52, 76], [54, 66], [56, 52], [58, 40], [60, 24], [62, 16], [68, 0]] as [number, number][],
};
