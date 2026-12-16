import { useEffect, useRef, useState } from 'react';
import { AvatarController } from '../controller/AvatarController';
import type { AvatarConfig } from '../config/types';
import type { AvatarEventMap, AvatarState, ControllerOptions } from '../controller/types';

/**
 * Crea un AvatarController stabile per la vita del componente (la configurazione è letta solo al primo render).
 * Le risorse video/WebGL appartengono al canvas a cui il controller è collegato e vengono rilasciate da
 * <ClaudiaAvatar> allo smontaggio (detach): non serve chiamare dispose().
 */
export function useAvatarController(config: AvatarConfig, options?: ControllerOptions): AvatarController {
  const [ctl] = useState(() => new AvatarController(config, options));
  return ctl;
}

/** Stato semantico corrente e clip in riproduzione, aggiornati dagli eventi del controller. */
export function useAvatarStatus(ctl: AvatarController | null) {
  const [state, setState] = useState<AvatarState>(ctl?.state ?? 'OFFSTAGE');
  const [clip, setClip] = useState<string | null>(ctl?.currentClip ?? null);
  const [ready, setReady] = useState(ctl?.ready ?? false);
  useEffect(() => {
    if (!ctl) return;
    const offs = [
      ctl.on('statechange', (e) => setState(e.state)),
      ctl.on('clipstart', (e) => setClip(e.name)),
      ctl.on('clipend', (e) => setClip((c) => (c === e.name && e.outcome !== 'interrupted' ? null : c))),
      ctl.on('ready', () => setReady(true)),
    ];
    return () => offs.forEach((f) => f());
  }, [ctl]);
  return { state, clip, ready };
}

/** Sottoscrive un evento del controller per la durata del componente. */
export function useAvatarEvent<K extends keyof AvatarEventMap>(
  ctl: AvatarController | null,
  type: K,
  handler: (payload: AvatarEventMap[K]) => void,
) {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => (ctl ? ctl.on(type, (p) => ref.current(p)) : undefined), [ctl, type]);
}
