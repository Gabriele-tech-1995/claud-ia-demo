/**
 * Clip e immagine di riserva importate come asset: il bundler (Vite, webpack 5, Next.js…) le copia nel build
 * con un nome con hash. Da usare quando si importano i SORGENTI del pacchetto in un progetto con bundler.
 *
 * Una serie, 720×1280 per fotogramma; dell'entrata ci sono due riprese (telefono e computer) e se ne scarica una.
 */
import entrata from '../assets/clips/entrata.mp4';
import entrataComputer from '../assets/clips/entrata-computer.mp4';
import riposo from '../assets/clips/riposo.mp4';
import riposo2 from '../assets/clips/riposo2.mp4';
import saluto from '../assets/clips/saluto.mp4';
import gesto from '../assets/clips/gesto.mp4';
import ascolto from '../assets/clips/ascolto.mp4';
import spiegazione from '../assets/clips/spiegazione.mp4';
import fallback from '../assets/fallback.webp';
import type { AvatarConfig } from './types';
import { claudiaClipsFromUrls, createClaudiaConfig } from './claudia';

export const CLAUDIA_CLIP_URLS = { entrata, riposo, riposo2, saluto, gesto, ascolto, spiegazione };
/** la stessa serie con l'entrata ripresa in orizzontale (computer: sbuca dal bordo dello schermo e fa più strada) */
export const CLAUDIA_CLIP_URLS_COMPUTER = { ...CLAUDIA_CLIP_URLS, entrata: entrataComputer };
/**
 * Le animazioni del 22-23/12/2026 esistono in una sola definizione (720×1280): la serie HD coincide con la standard
 * finché non si rigenerano a 1080.
 */
export const CLAUDIA_CLIP_URLS_HD = CLAUDIA_CLIP_URLS;
export const CLAUDIA_FALLBACK_SRC: string = fallback;

/** Media query oltre la quale si usano le clip HD. */
export const CLAUDIA_HD_MEDIA_QUERY = '(min-width: 1024px)';

/**
 * Pixel reali dello schermo oltre i quali la figura (alta quasi quanto la finestra) mostrerebbe la serie standard
 * ingrandita: sotto questa soglia la serie da 1280 righe è già più fitta dello schermo e l'HD non aggiunge nulla.
 */
export const CLAUDIA_HD_MIN_DEVICE_PX = 1280;

/**
 * true nel browser su schermi larghi che hanno davvero i pixel per l'HD (senza risparmio dati);
 * false lato server, su schermi piccoli e dove la figura, a schermo, è comunque più bassa di 1280 pixel reali.
 * Misurato: caricare un fotogramma HD costa più del doppio di uno standard ed è il lavoro più pesante della pagina,
 * quindi lo si fa solo quando si vede (per esempio sugli schermi Retina, non su un portatile 1080p).
 */
export function prefersHdClips(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  const nav = navigator as Navigator & { connection?: { saveData?: boolean } };
  if (nav.connection?.saveData) return false;
  if (!window.matchMedia(CLAUDIA_HD_MEDIA_QUERY).matches) return false;
  const figurePx = Math.max(window.innerHeight, window.screen?.availHeight ? Math.min(window.screen.availHeight, window.innerHeight * 1.25) : 0) * (window.devicePixelRatio || 1);
  return figurePx > CLAUDIA_HD_MIN_DEVICE_PX;
}

/**
 * Configurazione con le clip incluse (720×1280). `ripresa` sceglie l'entrata: 'telefono' (verticale) o
 * 'computer' (orizzontale); le tabelle dello spostamento corrispondenti sono in `CLAUDIA_ENTRATA`.
 */
export function createClaudiaBundledConfig(ripresa: 'telefono' | 'computer' = 'telefono'): AvatarConfig {
  return createClaudiaConfig(claudiaClipsFromUrls(ripresa === 'computer' ? CLAUDIA_CLIP_URLS_COMPUTER : CLAUDIA_CLIP_URLS));
}

/** Configurazione pronta: scelta automatica della serie al caricamento del modulo. */
export const claudiaBundledConfig = createClaudiaBundledConfig();
