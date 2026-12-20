/**
 * L'altezza reale di una dichiarazione in fondo allo schermo (testo IA, nota demo), scritta in una variabile CSS
 * della scena: così la colonna sopra lascia esattamente quello spazio, qualunque sia la lingua (il tedesco va su
 * tre righe, l'italiano su due) e non ci finisce mai sotto un pulsante o un avviso.
 */
import { useLayoutEffect, type RefObject } from 'react';

export function useFootHeight(ref: RefObject<HTMLElement | null>, cssVar: string) {
  useLayoutEffect(() => {
    const el = ref.current;
    const host = el?.closest<HTMLElement>('.th');
    if (!el || !host || typeof ResizeObserver === 'undefined') return;
    const write = () => {
      const h = el.offsetParent === null ? 0 : Math.ceil(el.getBoundingClientRect().height);
      host.style.setProperty(cssVar, `${h}px`);
    };
    write();
    const ro = new ResizeObserver(write);
    ro.observe(el);
    return () => {
      ro.disconnect();
      host.style.removeProperty(cssVar);
    };
  }, [ref, cssVar]);
}
