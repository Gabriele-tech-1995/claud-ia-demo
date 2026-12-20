/**
 * Clip e immagine di riserva importate come asset: il bundler (Vite, webpack 5, Next.js…) le copia nel build
 * con un nome con hash. Da usare quando si importano i SORGENTI del pacchetto in un progetto con bundler.
 *
 * Due serie con le stesse animazioni:
 * - standard 720×1280 per fotogramma (smartphone, schermi piccoli, decodifica sicura ovunque);
 * - HD 1080×1920 per fotogramma (schermi ≥ 1024 px: nessun ingrandimento, niente sgranatura).
 * Viene scaricata solo la serie scelta.
 */
import entrata from '../assets/clips/entrata.mp4';
import riposo from '../assets/clips/riposo.mp4';
import riposo2 from '../assets/clips/riposo2.mp4';
import saluto from '../assets/clips/saluto.mp4';
import ascolto from '../assets/clips/ascolto.mp4';
import spiegazione from '../assets/clips/spiegazione.mp4';
import sorriso from '../assets/clips/sorriso.mp4';
import errore from '../assets/clips/errore.mp4';
import entrataHd from '../assets/clips/hd/entrata.mp4';
import riposoHd from '../assets/clips/hd/riposo.mp4';
import riposo2Hd from '../assets/clips/hd/riposo2.mp4';
import salutoHd from '../assets/clips/hd/saluto.mp4';
import ascoltoHd from '../assets/clips/hd/ascolto.mp4';
import spiegazioneHd from '../assets/clips/hd/spiegazione.mp4';
import sorrisoHd from '../assets/clips/hd/sorriso.mp4';
import erroreHd from '../assets/clips/hd/errore.mp4';
import fallback from '../assets/fallback.webp';
import type { AvatarConfig } from './types';
import { claudiaClipsFromUrls, createClaudiaConfig } from './claudia';

export const CLAUDIA_CLIP_URLS = { entrata, riposo, riposo2, saluto, ascolto, spiegazione, sorriso, errore };
export const CLAUDIA_CLIP_URLS_HD = {
  entrata: entrataHd, riposo: riposoHd, riposo2: riposo2Hd, saluto: salutoHd,
  ascolto: ascoltoHd, spiegazione: spiegazioneHd, sorriso: sorrisoHd, errore: erroreHd,
};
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

/** Configurazione con le clip incluse: HD (1080×1920) o standard (720×1280). */
export function createClaudiaBundledConfig(hd: boolean = prefersHdClips()): AvatarConfig {
  return hd
    ? createClaudiaConfig(claudiaClipsFromUrls(CLAUDIA_CLIP_URLS_HD), { frameWidth: 1080, frameHeight: 1920 })
    : createClaudiaConfig(claudiaClipsFromUrls(CLAUDIA_CLIP_URLS));
}

/** Configurazione pronta: scelta automatica della serie al caricamento del modulo. */
export const claudiaBundledConfig = createClaudiaBundledConfig();
