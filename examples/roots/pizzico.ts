import { useEffect } from 'react';

/**
 * Su computer il pizzico del trackpad ingrandisce la pagina come una fotografia: a ogni passo il browser deve
 * ridisegnare l'intera scena (sfocature, luce su Claudia) e, finché non ha finito, mostra il fondo chiaro della pagina.
 * Visto il 29/12/2026 sul sito reale: scatti e fondo scoperto pizzicando e rilasciando più volte.
 *
 * Qui il pizzico del trackpad viene ignorato SOLO su computer (puntatore preciso). Restano com'erano:
 *  - lo zoom del browser da tastiera o da menu (Cmd/Ctrl + e −), che ricompone la pagina alla nuova misura;
 *  - il pizzico con le dita su telefoni e tablet (zoom libero, decisione del 26/12/2026).
 * `?pizzico=libero` lo riattiva per le prove.
 */
export function usePizzicoFermoSuComputer() {
  useEffect(() => {
    if (new URLSearchParams(location.search).get('pizzico') === 'libero') return;
    if (!window.matchMedia?.('(hover: hover) and (pointer: fine)').matches) return;
    // Chrome, Edge e Firefox: il pizzico del trackpad arriva come rotella con ctrlKey
    const ruota = (e: WheelEvent) => {
      if (e.ctrlKey) e.preventDefault();
    };
    // Safari su Mac: eventi di gesto propri
    const gesto = (e: Event) => e.preventDefault();
    window.addEventListener('wheel', ruota, { passive: false });
    window.addEventListener('gesturestart', gesto);
    window.addEventListener('gesturechange', gesto);
    return () => {
      window.removeEventListener('wheel', ruota);
      window.removeEventListener('gesturestart', gesto);
      window.removeEventListener('gesturechange', gesto);
    };
  }, []);
}
