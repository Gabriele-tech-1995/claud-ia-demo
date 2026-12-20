/**
 * La regia di Claudia e il calendario dei momenti del paesaggio, legati alla vita del componente:
 * creati una volta, chiusi all'uscita (nessun timer o ascoltatore lasciato indietro).
 */
import { useEffect, useRef, useState } from 'react';
import type { AvatarController } from '../../../src/index';
import { Calendario, emitMomento, type MomentiEnv } from '../atmosphere/moments';
import { Regia } from './Regia';

const media = (q: string) => window.matchMedia?.(q).matches ?? false;
/** la stessa soglia del ramo delle lingue (skin.css): telefono in verticale o in orizzontale (altezza ≤ 500 px) → rametto in alto a destra; computer → ramo a sinistra */
export const ROOTS_PHONE = '(max-aspect-ratio: 3/2), (max-width: 760px), (max-height: 500px)';

/** `env` è letto a ogni momento (cambia con l'ora): uccelli, brezza e stelle permessi adesso */
export function useRegia(avatar: AvatarController, env: MomentiEnv): Regia | null {
  const envRef = useRef(env);
  envRef.current = env;
  const [regia, setRegia] = useState<Regia | null>(null);
  useEffect(() => {
    const r = new Regia(avatar, {
      layout: () => (media(ROOTS_PHONE) ? 'mobile' : 'desktop'),
      reduced: () => media('(prefers-reduced-motion: reduce)'),
      hidden: () => document.hidden,
      ambiente: () => envRef.current,
      onMomento: emitMomento,
    });
    const cal = new Calendario(() => envRef.current);
    cal.start();
    setRegia(r);
    // diagnostica: il registro della regia si legge dalla console (window.__regia.log)
    (window as unknown as { __regia?: Regia }).__regia = r;
    return () => {
      cal.stop();
      r.dispose();
      setRegia((now) => (now === r ? null : now));
    };
  }, [avatar]);
  return regia;
}
