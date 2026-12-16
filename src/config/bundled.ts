/**
 * Clip e immagine di fallback importate come asset: il bundler (Vite, webpack 5, Next.js…) le copia nel build
 * con un nome con hash. Da usare quando si importano i SORGENTI del pacchetto in un progetto con bundler.
 */
import intro from '../assets/clips/intro.mp4';
import greet from '../assets/clips/greet.mp4';
import idle from '../assets/clips/idle.mp4';
import listen from '../assets/clips/listen.mp4';
import think from '../assets/clips/think.mp4';
import talk from '../assets/clips/talk.mp4';
import talk2 from '../assets/clips/talk2.mp4';
import uncertain from '../assets/clips/uncertain.mp4';
import foglia from '../assets/clips/foglia.mp4';
import goodbye from '../assets/clips/goodbye.mp4';
import fallback from '../assets/fallback.webp';
import { claudiaClipsFromUrls, createClaudiaConfig } from './claudia';

export const CLAUDIA_CLIP_URLS = { intro, greet, idle, listen, think, talk, talk2, uncertain, foglia, goodbye };
export const CLAUDIA_FALLBACK_SRC: string = fallback;
export const claudiaBundledConfig = createClaudiaConfig(claudiaClipsFromUrls(CLAUDIA_CLIP_URLS));
