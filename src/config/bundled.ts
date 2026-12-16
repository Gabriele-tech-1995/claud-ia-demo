/**
 * Clip e immagine di fallback importate come asset: il bundler (Vite, webpack 5, Next.js…) le copia nel build
 * con un nome con hash. Da usare quando si importano i SORGENTI del pacchetto in un progetto con bundler.
 *
 * Due serie di clip con le stesse animazioni:
 * - standard 720×1280 per fotogramma (smartphone, schermi piccoli, decodifica sicura ovunque);
 * - HD 1080×1920 per fotogramma (schermi ≥ 1024 px: nessun ingrandimento, niente sgranatura).
 * Viene scaricata solo la serie scelta.
 */
import intro from '../assets/clips/intro.mp4';
import greet from '../assets/clips/greet.mp4';
import idle from '../assets/clips/idle.mp4';
import listen from '../assets/clips/listen.mp4';
import think from '../assets/clips/think.mp4';
import talk from '../assets/clips/talk.mp4';
import talk2 from '../assets/clips/talk2.mp4';
import talk3 from '../assets/clips/talk3.mp4';
import talk4 from '../assets/clips/talk4.mp4';
import nod from '../assets/clips/nod.mp4';
import idle2 from '../assets/clips/idle2.mp4';
import uncertain from '../assets/clips/uncertain.mp4';
import foglia from '../assets/clips/foglia.mp4';
import goodbye from '../assets/clips/goodbye.mp4';
import introHd from '../assets/clips/hd/intro.mp4';
import greetHd from '../assets/clips/hd/greet.mp4';
import idleHd from '../assets/clips/hd/idle.mp4';
import listenHd from '../assets/clips/hd/listen.mp4';
import thinkHd from '../assets/clips/hd/think.mp4';
import talkHd from '../assets/clips/hd/talk.mp4';
import talk2Hd from '../assets/clips/hd/talk2.mp4';
import talk3Hd from '../assets/clips/hd/talk3.mp4';
import talk4Hd from '../assets/clips/hd/talk4.mp4';
import nodHd from '../assets/clips/hd/nod.mp4';
import idle2Hd from '../assets/clips/hd/idle2.mp4';
import uncertainHd from '../assets/clips/hd/uncertain.mp4';
import fogliaHd from '../assets/clips/hd/foglia.mp4';
import goodbyeHd from '../assets/clips/hd/goodbye.mp4';
import fallback from '../assets/fallback.webp';
import type { AvatarConfig } from './types';
import { claudiaClipsFromUrls, createClaudiaConfig } from './claudia';

export const CLAUDIA_CLIP_URLS = { intro, greet, idle, idle2, listen, nod, think, talk, talk2, talk3, talk4, uncertain, foglia, goodbye };
export const CLAUDIA_CLIP_URLS_HD = {
  intro: introHd, greet: greetHd, idle: idleHd, listen: listenHd, think: thinkHd,
  talk: talkHd, talk2: talk2Hd, talk3: talk3Hd, talk4: talk4Hd, nod: nodHd, idle2: idle2Hd,
  uncertain: uncertainHd, foglia: fogliaHd, goodbye: goodbyeHd,
};
export const CLAUDIA_FALLBACK_SRC: string = fallback;

/** Media query oltre la quale si usano le clip HD. */
export const CLAUDIA_HD_MEDIA_QUERY = '(min-width: 1024px)';

/** true nel browser su schermi larghi; false lato server o su schermi piccoli. */
export function prefersHdClips(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(CLAUDIA_HD_MEDIA_QUERY).matches;
}

/** Configurazione con le clip incluse: HD (1080×1920) o standard (720×1280). */
export function createClaudiaBundledConfig(hd: boolean = prefersHdClips()): AvatarConfig {
  return hd
    ? createClaudiaConfig(claudiaClipsFromUrls(CLAUDIA_CLIP_URLS_HD), { frameWidth: 1080, frameHeight: 1920 })
    : createClaudiaConfig(claudiaClipsFromUrls(CLAUDIA_CLIP_URLS));
}

/** Configurazione pronta: scelta automatica della serie al caricamento del modulo. */
export const claudiaBundledConfig = createClaudiaBundledConfig();
