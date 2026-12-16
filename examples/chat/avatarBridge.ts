/**
 * Ponte tra la chat (controller conversazionale dell'esempio) e il componente avatar.
 * È l'unico punto di contatto: la chat chiama enterState/speech, il ponte li traduce in comandi del pacchetto.
 * In un'applicazione reale questo file è il modello da seguire per collegare la propria chat/voce.
 */
import type { AvatarController } from '../../src/index';
import type { AvatarRenderer, AvatarState, SpeechFrame } from './core/types';

/** dopo quanti ms senza fotogrammi di parlato si considera finita la frase */
const SILENCE_MS = 380;

export function createAvatarBridge(avatar: AvatarController): AvatarRenderer {
  let silence: ReturnType<typeof setTimeout> | null = null;
  const quiet = (ms: number) => {
    if (silence) clearTimeout(silence);
    silence = setTimeout(() => avatar.setSpeaking(false), ms);
  };
  return {
    enterState(state: AvatarState) {
      if (state === 'SPEAKING' || state === 'GREETING') quiet(SILENCE_MS + 400);
      return avatar.setState(state);
    },
    speech(frame: SpeechFrame) {
      if (frame.viseme !== 'sil' || frame.jaw > 0.05) {
        avatar.setSpeaking(true);
        quiet(SILENCE_MS);
      }
    },
    reset() {
      avatar.reset();
    },
    dispose() {
      if (silence) clearTimeout(silence);
    },
  };
}
