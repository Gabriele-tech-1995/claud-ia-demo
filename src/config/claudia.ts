/**
 * CLAUD-IA, il personaggio definitivo (volto e animazioni approvati il 22-23/12/2026) e le sue animazioni.
 *
 * Ogni animazione è UNA ripresa generata continua (mai rimontata ripetendo o invertendo fotogrammi).
 * Tutte, tranne l'entrata, partono e finiscono sulla stessa posa di riposo: si possono concatenare in
 * qualunque ordine senza scatti. L'entrata finisce sulla posa di riposo.
 *
 * In Roots: ENTRATA all'apertura, GESTO che presenta il modulo, SALUTO, poi a riposo resta nella posa e fa un
 * CENNO DEL CAPO ogni 22-40 secondi, anche durante la chat (decisioni di Gabriele: 23/12 il riposo col respiro
 * profondo non si usa più; 28/12 niente più sguardi di lato a riposo, movimenti molto più radi). Le altre (spiegazione, sorriso, errore) sono pronte
 * per la chat vera: si richiamano con gli eventi di `CLAUDIA_CUE_RULES` (vedi docs/CONSEGNE.md).
 *
 * Nessun import di file: gli URL vengono costruiti da una cartella base, così il pacchetto funziona con
 * qualunque bundler o CDN. Per i progetti Vite/webpack che importano i sorgenti c'è anche `bundled.ts`.
 */
import type { AvatarConfig, Choreography, ClipConfig, CueRules } from './types';

/** clip incluse, nell'ordine in cui conviene scaricarle */
export const CLAUDIA_CLIP_NAMES = ['entrata', 'gesto', 'saluto', 'riposo2', 'ascolto', 'spiegazione', 'riposo'] as const;
export type ClaudiaClipName = (typeof CLAUDIA_CLIP_NAMES)[number];

const META: Record<ClaudiaClipName, Omit<ClipConfig, 'name' | 'src'>> = {
  entrata: { preload: 'eager', label: 'Entrata (sbircia dal bordo destro e cammina fino al suo posto), 7,8 s' },
  riposo: { preload: 'lazy', label: 'Riposo col respiro profondo, 8 s (dal 23/12 non più usato a riposo)' },
  saluto: { preload: 'eager', label: 'Saluto con la mano destra e sorriso aperto, 4 s' },
  gesto: { preload: 'eager', label: 'Gesto che presenta il modulo (apre le mani, palmi in su), 5 s' },
  riposo2: { preload: 'eager', label: 'Riposo 2 (guarda di lato, torna e sorride), 6 s' },
  ascolto: { preload: 'eager', label: 'Cenno del capo (ascolto, conferma), 5 s' },
  spiegazione: { preload: 'lazy', label: 'Spiegazione (gesti delle mani), 8 s' },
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
  idle: 'ascolto',
  // attesa calma (decisione di Gabriele, 28/12): niente più sguardi di lato a riposo, davano fastidio; resta ferma
  // nella posa e ogni tanto, tra 22 e 40 secondi, fa un solo cenno del capo, quanto basta a far vedere che è viva.
  // Lo sguardo di lato (riposo2) resta soltanto nel cambio lingua, dove segue la foglia (evento «sguardo»).
  life: ['ascolto'],
  lifeSpacingMs: {},
  lifeMinMs: 22000,
  lifeMaxMs: 40000,
  listen: 'ascolto',
  think: 'ascolto',
  talk: ['ascolto'],
  uncertain: 'ascolto',
  error: 'ascolto',
  goodbye: 'ascolto',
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
export const CLAUDIA_CUES = ['saluto', 'ascolto', 'spiegazione', 'sorriso', 'errore', 'sguardo', 'gesto'] as const;
export type ClaudiaCue = (typeof CLAUDIA_CUES)[number];

/**
 * Regole degli eventi: quale clip e con quale precedenza (errore > spiegazione > ascolto > sguardo > gesto > saluto > sorriso).
 * «sguardo» è il riposo 2 (si volta verso destra, rispetto a chi guarda, e torna): la regia lo usa quando nel
 * paesaggio succede qualcosa da quella parte (cambio lingua, uno stormo).
 * Un evento interrompe quello in corso solo se ha priorità maggiore; a fine clip si torna al riposo.
 *   const cues = useAvatarCues(avatar, CLAUDIA_CUE_RULES);
 *   cues.trigger('sorriso');
 */
export const CLAUDIA_CUE_RULES: CueRules<ClaudiaCue> = {
  // il personaggio del 23/12 non ha ancora una clip per l'errore né per il sorriso: usano il cenno del capo
  errore: { clip: 'ascolto', priority: 90, ttlMs: 1500 },
  ascolto: { clip: 'ascolto', priority: 70, ttlMs: 800 },
  sguardo: { clip: 'riposo2', priority: 60, ttlMs: 600 },
  saluto: { clip: 'saluto', priority: 50, ttlMs: 4000, oncePerEntry: true },
  gesto: { clip: 'gesto', priority: 55, ttlMs: 1200 },
  sorriso: { clip: 'ascolto', priority: 40, ttlMs: 1200 },
  // la risposta della chat viene prima del cenno d'ascolto e del saluto: parte subito, ogni volta (Gabriele, 23/12)
  spiegazione: { clip: 'spiegazione', priority: 75, ttlMs: 800 },
};

/**
 * Riposo 2, misurato sulla clip: la testa comincia a voltarsi verso destra (rispetto a chi guarda) a 0,5 s,
 * è girata del tutto a 1,2 s, è di nuovo frontale a 2,8 s. La regia aggancia a questi istanti gli eventi della pagina.
 */
export const CLAUDIA_SGUARDO = { clip: 'riposo2', side: 'r', start: 0.5, peak: 1.2, back: 2.8 } as const;

/**
 * Entrata da destra: Claudia sbircia con la testa dal bordo destro del fotogramma, esce e cammina fino al suo
 * posto. Due riprese della stessa entrata: «telefono» (lei arriva al centro del fotogramma) e «computer»
 * (ripresa orizzontale: il fotogramma la segue mentre cammina, quindi fa più strada).
 * Per ogni fotogramma (24 al secondo):
 *   p = quanta strada le manca (1 = sta sbirciando dal bordo, 0 = è arrivata);
 *   o = di quanti px (su 720 di larghezza) il fotogramma è spostato a destra rispetto al suo posto.
 * La pagina sposta la figura di `o`, più quel che serve perché, mentre sbircia, il bordo destro del fotogramma
 * coincida con il bordo destro dello schermo (entrance/walk.ts). Tabelle misurate sulle clip (tools/entrata.py).
 */
export const CLAUDIA_ENTRATA = {
  fps: 24,
  telefono: { p: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0.903, 0.899, 0.893, 0.884, 0.871, 0.855, 0.836, 0.814, 0.789, 0.761, 0.731, 0.698, 0.664, 0.63, 0.596, 0.562, 0.528, 0.494, 0.462, 0.429, 0.399, 0.368, 0.339, 0.31, 0.282, 0.255, 0.228, 0.202, 0.177, 0.153, 0.131, 0.11, 0.092, 0.075, 0.06, 0.048, 0.038, 0.03, 0.024, 0.02, 0.017, 0.017, 0.017, 0.017, 0.017, 0.017, 0.017, 0.017, 0.017, 0.017, 0.017, 0.017, 0.017, 0.017, 0.017, 0.017, 0.017, 0.017, 0.017, 0.017, 0.017, 0.017, 0.017, 0.017, 0.017, 0.014, 0.009, 0.003, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] as number[], o: null as number[] | null },
  computer: { p: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0.991, 0.976, 0.955, 0.921, 0.882, 0.833, 0.779, 0.721, 0.667, 0.609, 0.555, 0.5, 0.445, 0.394, 0.342, 0.294, 0.245, 0.2, 0.155, 0.112, 0.079, 0.052, 0.03, 0.015, 0.003, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] as number[], o: [390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 390.8, 387.2, 381.3, 373, 360, 344.6, 325.7, 304.3, 281.8, 260.5, 238, 216.7, 195.4, 174.1, 153.9, 133.8, 114.9, 95.9, 78.2, 60.4, 43.8, 30.8, 20.1, 11.8, 5.9, 1.2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] as number[] | null },
};
