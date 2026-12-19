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

/** true nel browser su schermi larghi (senza risparmio dati); false lato server o su schermi piccoli. */
export function prefersHdClips(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  const nav = navigator as Navigator & { connection?: { saveData?: boolean } };
  if (nav.connection?.saveData) return false;
  return window.matchMedia(CLAUDIA_HD_MEDIA_QUERY).matches;
}

/** Configurazione con le clip incluse: HD (1080×1920) o standard (720×1280). */
export function createClaudiaBundledConfig(hd: boolean = prefersHdClips()): AvatarConfig {
  return hd
    ? createClaudiaConfig(claudiaClipsFromUrls(CLAUDIA_CLIP_URLS_HD), { frameWidth: 1080, frameHeight: 1920 })
    : createClaudiaConfig(claudiaClipsFromUrls(CLAUDIA_CLIP_URLS));
}

/** Configurazione pronta: scelta automatica della serie al caricamento del modulo. */
export const claudiaBundledConfig = createClaudiaBundledConfig();
