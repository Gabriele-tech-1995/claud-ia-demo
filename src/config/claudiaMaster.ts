/**
 * CLAUD-IA, personaggio master in 3D intermedio, volto «occhi più grandi» (fase 2.4).
 * Libreria di clip indipendenti da 5 s: tutte partono e finiscono sulla stessa posa di riposo.
 * Le clip non hanno labiale: la bocca resta chiusa o si muove solo per sorridere, così nessun movimento
 * casuale contraddice una futura risposta vocale sincronizzata.
 * Le clip non sono ancora incluse nel pacchetto: si caricano da una cartella pubblica (`baseUrl`).
 */
import type { CharacterDefinition, ClipConfig, CueRules, PreloadPolicy } from './types';
import { createClaudiaConfig } from './claudia';

export const CLAUDIA_MASTER_CLIPS = [
  'intro', 'idle', 'idle2', 'welcome', 'smile', 'listen', 'think', 'confirm',
  'language-desktop', 'language-mobile', 'explain', 'explain2', 'error', 'goodbye',
] as const;
export type ClaudiaMasterClip = (typeof CLAUDIA_MASTER_CLIPS)[number];

/**
 * Clip che riusano il file di un'altra: il congedo usa il saluto del benvenuto, il cambio lingua su telefono
 * usa lo sguardo verso l'alto della versione da computer (le versioni generate apposta non erano all'altezza).
 */
export const CLAUDIA_MASTER_ALIASES: Partial<Record<ClaudiaMasterClip, ClaudiaMasterClip>> = {
  goodbye: 'welcome',
  'language-mobile': 'language-desktop',
};

/** Nella clip «intro» il corpo è nascosto dietro un bordo verticale a questa frazione della larghezza del
 *  fotogramma: finché è affacciata, quel bordo va fatto coincidere con il bordo sinistro dello schermo. */
export const CLAUDIA_MASTER_INTRO_EDGE = 0.0972;

/** Eventi dell'interfaccia che il personaggio sa interpretare. */
export const CLAUDIA_CUES = ['welcome', 'smile', 'listen', 'think', 'confirm', 'language', 'explain', 'error', 'goodbye'] as const;
export type ClaudiaCue = (typeof CLAUDIA_CUES)[number];

/** Precedenze: congedo > errore > cambio lingua (azione diretta) > ascolto/riflessione > conferma > benvenuto > sorriso > spiegazione. */
export const CLAUDIA_CUE_RULES: CueRules<ClaudiaCue> = {
  goodbye: { clip: 'goodbye', priority: 100, ttlMs: 3000, then: 'leave' },
  error: { clip: 'error', priority: 90, ttlMs: 1500 },
  language: { clip: { desktop: 'language-desktop', mobile: 'language-mobile' }, priority: 80, ttlMs: 1500 },
  listen: { clip: 'listen', priority: 70, ttlMs: 800 },
  think: { clip: 'think', priority: 70, ttlMs: 1000 },
  confirm: { clip: 'confirm', priority: 60, ttlMs: 1200 },
  welcome: { clip: 'welcome', priority: 50, ttlMs: 4000, oncePerEntry: true },
  smile: { clip: 'smile', priority: 40, ttlMs: 1200 },
  explain: { clip: ['explain', 'explain2'], priority: 30, ttlMs: 800 },
};

/** Caricamento progressivo: prima riposo e benvenuto (l'esperienza può partire), poi il resto quando il browser è libero. */
const PRELOAD: Record<ClaudiaMasterClip, PreloadPolicy> = {
  intro: 'eager', idle: 'eager', welcome: 'eager',
  idle2: 'lazy', listen: 'lazy', think: 'lazy', confirm: 'lazy', smile: 'lazy', explain: 'lazy', explain2: 'lazy',
  error: 'lazy', 'language-desktop': 'lazy', 'language-mobile': 'lazy', goodbye: 'lazy',
};

export interface ClaudiaMasterOptions {
  /** cartella con le clip 720 (es. `/claudia-master/clips`); le HD stanno in `${baseUrl}/hd` */
  baseUrl: string;
  /** serie HD (1080×1920). Default: `prefersHdSeries()` */
  hd?: boolean;
  posterSrc?: string;
}

/**
 * Mobile first: la serie HD solo su schermi larghi, senza risparmio dati e con connessione non lenta.
 * La serie 720 resta il default sicuro (meno memoria video, decodifica hardware ovunque).
 */
export function prefersHdSeries(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  const nav = navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } };
  if (nav.connection?.saveData) return false;
  if (nav.connection?.effectiveType && /(^|-)2g|3g/.test(nav.connection.effectiveType)) return false;
  return window.matchMedia('(min-width: 1024px)').matches;
}

export function createClaudiaMasterCharacter(o: ClaudiaMasterOptions): CharacterDefinition<ClaudiaCue> {
  const hd = o.hd ?? prefersHdSeries();
  const base = o.baseUrl.replace(/\/+$/, '') + (hd ? '/hd' : '');
  const clips: ClipConfig[] = CLAUDIA_MASTER_CLIPS.map((name) => ({ name, src: `${base}/${CLAUDIA_MASTER_ALIASES[name] ?? name}.mp4`, preload: PRELOAD[name] }));
  const config = createClaudiaConfig(clips, {
    ...(hd ? { frameWidth: 1080, frameHeight: 1920 } : {}),
    choreography: {
      // entra camminando da dietro un bordo verticale al 9,72% del fotogramma (CLAUDIA_MASTER_INTRO_EDGE)
      intro: 'intro',
      greet: 'welcome',
      idle: 'idle',
      // attesa viva: le due clip di riposo si alternano senza pause, mai la stessa due volte di fila
      life: ['idle', 'idle2'],
      lifeMinMs: 0,
      lifeMaxMs: 250,
      listen: 'listen',
      think: 'think',
      talk: ['explain', 'explain2'],
      uncertain: 'error',
      error: 'error',
      goodbye: 'goodbye',
      signature: undefined,
      uncertainRate: 1,
    },
  });
  return {
    id: 'claudia-master',
    ariaLabel: 'CLAUD-IA, assistente virtuale di Evergreen Life: personaggio animato generato con intelligenza artificiale',
    config,
    cues: CLAUDIA_CUE_RULES,
    posterSrc: o.posterSrc,
  };
}
