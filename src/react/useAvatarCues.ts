import { useEffect, useState, useSyncExternalStore } from 'react';
import type { AvatarController } from '../controller/AvatarController';
import { CueDirector } from '../controller/CueDirector';
import type { AvatarLayout, CueRules } from '../config/types';

/** Media query della composizione «mobile» (stessa soglia della pagina che ospita il personaggio). */
export const MOBILE_LAYOUT_QUERY = '(max-width: 820px)';

/** Composizione corrente, aggiornata quando la finestra cambia dimensione. */
export function useAvatarLayout(query: string = MOBILE_LAYOUT_QUERY): AvatarLayout {
  const subscribe = (cb: () => void) => {
    if (typeof window === 'undefined' || !window.matchMedia) return () => undefined;
    const mq = window.matchMedia(query);
    mq.addEventListener?.('change', cb);
    return () => mq.removeEventListener?.('change', cb);
  };
  const get = () => (typeof window !== 'undefined' && window.matchMedia?.(query).matches ? 'mobile' : 'desktop');
  return useSyncExternalStore(subscribe, get, () => 'desktop');
}

/**
 * Collega gli eventi dell'interfaccia al personaggio.
 *   const cues = useAvatarCues(ctl, character.cues);
 *   cues.trigger('confirm');
 * Il director è stabile per la vita del componente; la composizione viene letta a ogni cue.
 */
export function useAvatarCues<C extends string>(ctl: AvatarController, rules: CueRules<C>, layout?: AvatarLayout): CueDirector<C> {
  const auto = useAvatarLayout();
  const current = layout ?? auto;
  const [director] = useState(() => new CueDirector<C>(ctl, rules, { layout: current }));
  useEffect(() => director.setLayout(current), [director, current]);
  useEffect(() => () => director.dispose(), [director]);
  return director;
}
