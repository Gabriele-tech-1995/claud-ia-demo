/**
 * @evergreen/claudia-avatar — punto d'ingresso pubblico (nessun import di asset: SSR-safe e bundler-agnostico).
 * Le clip incluse si ottengono con `claudiaClipsFromBase('/percorso/clips')` oppure, importando i sorgenti con un
 * bundler, da `@evergreen/claudia-avatar/bundled`.
 */
export { ClaudiaAvatar, type ClaudiaAvatarProps } from './react/ClaudiaAvatar';
export { useAvatarController, useAvatarStatus, useAvatarEvent } from './react/useAvatarController';
export { useAvatarCues, useAvatarLayout, MOBILE_LAYOUT_QUERY } from './react/useAvatarCues';
export { CueDirector, type CueHost, type CueOutcome, type CueLogEntry, type CueDirectorOptions } from './controller/CueDirector';
export { AvatarController } from './controller/AvatarController';
export { StateDirector } from './controller/StateDirector';
export { AVATAR_STATES } from './controller/types';
export type { AvatarState, AvatarEventMap, PlayOptions, PlayOutcome, ControllerOptions } from './controller/types';
export { StackedAlphaPlayer, isWebGLAvailable } from './engine/StackedAlphaPlayer';
export type { EngineClipSource, EngineEvents, EnginePlayOptions } from './engine/types';
export type { AvatarConfig, ClipConfig, Choreography, PreloadPolicy, AvatarLayout, CueClip, CueRule, CueRules, CharacterDefinition } from './config/types';
export {
  CLAUDIA_CLIP_NAMES,
  CLAUDIA_CHOREOGRAPHY,
  CLAUDIA_CUES,
  CLAUDIA_CUE_RULES,
  CLAUDIA_ENTRATA,
  CLAUDIA_SGUARDO,
  claudiaClipsFromBase,
  claudiaClipsFromUrls,
  createClaudiaConfig,
  type ClaudiaClipName,
  type ClaudiaCue,
} from './config/claudia';
