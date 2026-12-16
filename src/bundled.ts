/** Ingresso alternativo con clip e fallback importati come asset (per progetti con bundler). */
export * from './index';
export {
  CLAUDIA_CLIP_URLS,
  CLAUDIA_CLIP_URLS_HD,
  CLAUDIA_FALLBACK_SRC,
  CLAUDIA_HD_MEDIA_QUERY,
  claudiaBundledConfig,
  createClaudiaBundledConfig,
  prefersHdClips,
} from './config/bundled';
