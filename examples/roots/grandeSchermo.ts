/**
 * Schermi più grandi di 1920×1080 (monitor 2K/4K, proiettore, ledwall).
 *
 * La scena (titolo, Claudia, ramo, bottiglia) è già misurata sull'altezza dello schermo e cresce da sola; modulo,
 * casella della chat, comandi e note sono invece in pixel e oltre il Full HD restavano piccoli in mezzo a una
 * scena grande. Qui si calcola solo il fattore `--z` (1 fino a 1920×1080, 2 a 3840×2160); le regole che lo usano
 * sono in `grande-schermo.css`, tutte sotto `:root[data-grande]`.
 *
 * Sotto la soglia, e in ogni composizione verticale (smartphone, tablet in piedi), l'attributo non c'è e non
 * cambia nulla: per tornare indietro basta togliere la chiamata in App.tsx.
 */
import { useEffect } from 'react';

const BASE_W = 1920;
const BASE_H = 1080;

/** fattore di scala per una finestra `w`×`h` (px CSS): 1 fino al Full HD e nelle composizioni verticali */
export function fattoreGrandeSchermo(w: number, h: number) {
  if (!(w > 0 && h > 0) || w / h <= 1.5) return 1;
  return Math.max(1, Math.min(w / BASE_W, h / BASE_H));
}

export function useGrandeSchermo() {
  useEffect(() => {
    const el = document.documentElement;
    const write = () => {
      const z = fattoreGrandeSchermo(window.innerWidth, window.innerHeight);
      if (z > 1.001) {
        el.dataset.grande = '1';
        el.style.setProperty('--z', z.toFixed(4));
      } else {
        delete el.dataset.grande;
        el.style.removeProperty('--z');
      }
    };
    write();
    window.addEventListener('resize', write);
    return () => {
      window.removeEventListener('resize', write);
      delete el.dataset.grande;
      el.style.removeProperty('--z');
    };
  }, []);
}
