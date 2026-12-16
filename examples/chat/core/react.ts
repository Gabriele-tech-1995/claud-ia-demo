import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { AvatarController } from './controller';
import type { AvatarRenderer, SpeechFrame } from './types';

/** Re-render del componente a ogni cambiamento del controller (stato, messaggi, log). */
export function useControllerSnapshot(c: AvatarController) {
  const version = useRef(0);
  const subscribe = useCallback(
    (cb: () => void) =>
      c.subscribe(() => {
        version.current++;
        cb();
      }),
    [c],
  );
  useSyncExternalStore(subscribe, () => version.current);
  return { state: c.state, messages: c.messages, logs: c.logs, settings: c.settings };
}

/** Solo lo stato del personaggio: il componente si aggiorna ai cambi di stato, non a ogni carattere digitato. */
export function useAvatarState(c: AvatarController) {
  const subscribe = useCallback((cb: () => void) => c.subscribe(cb), [c]);
  return useSyncExternalStore(subscribe, () => c.state);
}

/**
 * Crea il renderer imperativo (three.js / canvas / SVG / DOM) su un elemento host e lo collega al controller.
 * `factory` può essere async (caricamento asset). Chiama `onReady` quando il personaggio è pronto per l'intro.
 */
export function useAvatarRenderer<T extends HTMLElement>(
  controller: AvatarController,
  factory: (host: T) => AvatarRenderer | Promise<AvatarRenderer>,
  onReady?: () => void,
) {
  const hostRef = useRef<T>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let disposed = false;
    let renderer: AvatarRenderer | null = null;
    const host = hostRef.current;
    if (!host) return;
    Promise.resolve()
      .then(() => factory(host))
      .then((r) => {
        if (disposed) return r.dispose();
        renderer = r;
        controller.attachRenderer(r);
        onReady?.();
      })
      .catch((e: Error) => {
        controller.log('error', `Renderer: inizializzazione fallita: ${e.message}`);
        setError(e.message);
      });
    return () => {
      disposed = true;
      if (renderer) {
        controller.detachRenderer(renderer);
        renderer.dispose();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [controller]);
  return { hostRef, error };
}

/** Stato dell'input chat con notifica "sta scrivendo" al controller. */
export function useChatInput(controller: AvatarController) {
  const [text, setText] = useState('');
  const onChange = (v: string) => {
    setText(v);
    controller.notifyTyping(v.trim().length > 0);
  };
  const submit = () => {
    const t = text.trim();
    if (!t) return;
    setText('');
    controller.sendUserMessage(t);
  };
  return { text, onChange, submit };
}

/** Ultimo fotogramma di parlato, aggiornato al massimo una volta per frame (per UI, non per il renderer). */
export function useSpeechFrame(c: AvatarController) {
  const [f, setF] = useState<SpeechFrame>(c.lastFrame);
  useEffect(() => {
    const off = c.onSpeechFrame(setF);
    return () => {
      off();
    };
  }, [c]);
  return f;
}
