/**
 * Configurazione del personaggio CLAUD-IA (direzione A — Cinema).
 * Nessun import di file: gli URL vengono costruiti da una cartella base, così il pacchetto funziona con
 * qualunque bundler o CDN. Per i progetti Vite/webpack che importano i sorgenti c'è anche `bundled.ts`.
 */
import type { AvatarConfig, Choreography, ClipConfig } from './types';

/** clip incluse, nell'ordine in cui conviene scaricarle */
export const CLAUDIA_CLIP_NAMES = ['intro', 'idle', 'greet', 'listen', 'think', 'talk', 'talk2', 'talk3', 'talk4', 'nod', 'idle2', 'uncertain', 'foglia', 'goodbye'] as const;
export type ClaudiaClipName = (typeof CLAUDIA_CLIP_NAMES)[number];

const META: Record<ClaudiaClipName, Omit<ClipConfig, 'name' | 'src'>> = {
  intro: { preload: 'eager', label: 'Ingresso (si affaccia)' },
  idle: { preload: 'eager', label: 'Riposo / micro-vita' },
  greet: { preload: 'eager', label: 'Saluto' },
  listen: { preload: 'eager', label: 'Ascolto' },
  think: { preload: 'eager', label: 'Riflessione' },
  talk: { preload: 'eager', label: 'Parlato 1' },
  talk2: { preload: 'lazy', label: 'Parlato 2' },
  talk3: { preload: 'lazy', label: 'Parlato 3' },
  talk4: { preload: 'lazy', label: 'Parlato 4' },
  nod: { preload: 'lazy', label: 'Conferma (annuisce)' },
  idle2: { preload: 'lazy', label: 'Riposo 2 (sguardo)' },
  uncertain: { preload: 'lazy', rate: 1.15, label: 'Incertezza' },
  foglia: { preload: 'lazy', label: 'Gesto firma (foglia)' },
  goodbye: { preload: 'lazy', label: 'Congedo' },
};

/** Costruisce la lista clip a partire da una mappa nome → URL. */
export function claudiaClipsFromUrls(urls: Record<ClaudiaClipName, string>): ClipConfig[] {
  return CLAUDIA_CLIP_NAMES.map((name) => ({ name, src: urls[name], ...META[name] }));
}

/** Costruisce la lista clip da una cartella pubblica, es. `/claudia/clips` → `/claudia/clips/intro.mp4`. */
export function claudiaClipsFromBase(baseUrl: string): ClipConfig[] {
  const b = baseUrl.replace(/\/+$/, '');
  return claudiaClipsFromUrls(Object.fromEntries(CLAUDIA_CLIP_NAMES.map((n) => [n, `${b}/${n}.mp4`])) as Record<ClaudiaClipName, string>);
}

export const CLAUDIA_CHOREOGRAPHY: Choreography = {
  intro: 'intro',
  greet: 'greet',
  idle: 'idle',
  life: ['idle', 'idle2'],
  listen: ['listen', 'nod'],
  think: 'think',
  talk: ['talk', 'talk2', 'talk3', 'talk4'],
  uncertain: 'uncertain',
  error: 'uncertain',
  goodbye: 'goodbye',
  signature: 'foglia',
  uncertainRate: 1.15,
  crossfade: { idle: 260, listen: 240, think: 240, talk: 220, uncertain: 240, goodbye: 240 },
  lifeMinMs: 10000,
  lifeMaxMs: 16000,
  talkTailSeconds: 1.6,
  reducedIntroRate: 4,
};

export function createClaudiaConfig(clips: ClipConfig[], extra: Partial<AvatarConfig> = {}): AvatarConfig {
  return { frameWidth: 720, frameHeight: 1280, ...extra, clips, choreography: { ...CLAUDIA_CHOREOGRAPHY, ...extra.choreography } };
}

/**
 * Posizione orizzontale (0..1 della larghezza del fotogramma) del bordo verticale da cui il personaggio
 * si affaccia nel primo fotogramma dell'intro. Allineare questo punto al bordo del pannello "dietro" cui si nasconde.
 */
export const PEEK_EDGE = 0.0944;
