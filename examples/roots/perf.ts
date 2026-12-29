import { useEffect, type RefObject } from 'react';

/**
 * Modalità leggera, solo per i dispositivi lenti.
 *
 * Misurato (docs/CONSEGNE.md, prestazioni): il lavoro più pesante della pagina, dopo i fotogrammi del video, è la luce
 * su Claudia (alone e luce di contorno, filtri ricalcolati a ogni fotogramma del video). Sui dispositivi che non
 * reggono, l'alone si toglie e resta la correzione di colore: Claudia resta nella luce dell'ora, la scena scorre.
 * Sugli altri non cambia nulla.
 *
 * Come decide: qualche secondo dopo l'apertura, a pagina visibile, conta i fotogrammi per 2,5 s.
 * Sotto `minFps` passa a leggera (una volta per sessione). La soglia sta sotto i 30 fotogrammi al secondo, il limite
 * degli iPhone in risparmio energetico: quelli restano in qualità piena. `?qualita=leggera` / `?qualita=piena` la forzano per le prove.
 */
export const PERF = { startAfterMs: 5000, sampleMs: 2500, minFps: 25 } as const;
const KEY = 'roots-qualita';

type Mode = 'piena' | 'leggera';

export function useLightMode(root: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const apply = (mode: Mode, fps?: number) => {
      el.setAttribute('data-perf', mode === 'leggera' ? 'leggero' : 'pieno');
      (window as unknown as { __perf?: unknown }).__perf = { mode, fps };
    };
    const forced = new URLSearchParams(location.search).get('qualita');
    if (forced === 'leggera' || forced === 'piena') return apply(forced);
    let saved: string | null = null;
    try {
      saved = sessionStorage.getItem(KEY);
    } catch {
      /* archiviazione non disponibile: si misura */
    }
    if (saved === 'leggera' || saved === 'piena') return apply(saved);

    let raf = 0;
    let timer = 0;
    const measure = () => {
      if (document.hidden) {
        timer = window.setTimeout(measure, PERF.startAfterMs);
        return;
      }
      let n = 0;
      const t0 = performance.now();
      const step = (t: number) => {
        if (document.hidden) {
          timer = window.setTimeout(measure, PERF.startAfterMs);
          return;
        }
        n++;
        if (t - t0 < PERF.sampleMs) raf = requestAnimationFrame(step);
        else {
          const fps = Math.round((n * 1000) / (t - t0));
          const mode: Mode = fps < PERF.minFps ? 'leggera' : 'piena';
          apply(mode, fps);
          try {
            sessionStorage.setItem(KEY, mode);
          } catch {
            /* niente */
          }
        }
      };
      raf = requestAnimationFrame(step);
    };
    timer = window.setTimeout(measure, PERF.startAfterMs);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(raf);
    };
  }, [root]);
}
