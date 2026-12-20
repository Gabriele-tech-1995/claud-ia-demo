/**
 * L'ambiente vivo: nuvole lente, stelle che tremolano, foschia dell'alba, rare lucciole e, di giorno, ogni tanto
 * un piccolo stormo lontano. Tutto sta DIETRO Claudia, il banco, i testi e i comandi, e non riceve mai il puntatore.
 * Quanto si vede di ogni cosa lo decidono i token dell'ora (`phases.ts`) e la stagione (`season.ts`), come variabili
 * CSS: qui non c'è nessun colore. I movimenti sono solo trasformazioni e opacità (li fa la scheda grafica),
 * si fermano quando la pagina è nascosta e non partono se la persona ha chiesto meno movimento.
 */
import { memo, useEffect, useMemo, useState, type CSSProperties } from 'react';

/** Parametri dell'ambiente vivo: un solo posto dove regolarli. */
export const AMBIENT = {
  /** stelle che tremolano (quelle fisse, più deboli, sono nella fotografia della notte) */
  stars: 26,
  /** lucciole al massimo in scena */
  flies: 6,
  /** secondi tra uno stormo e il successivo: minimo e massimo, scelti a caso */
  flockEvery: [50, 130] as const,
  /** uccelli per stormo: minimo e massimo */
  flockSize: [3, 7] as const,
  /** secondi per attraversare il cielo */
  flockCross: [38, 56] as const,
};

/** Numeri a caso ma sempre uguali a ogni apertura: la scena non cambia aspetto tra una visita e l'altra. */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const vars = (v: Record<string, string | number>) => v as CSSProperties;

interface Flock {
  id: number;
  top: number;
  toLeft: boolean;
  cross: number;
  birds: Array<{ x: number; y: number; size: number; beat: number; delay: number }>;
}

function newFlock(id: number): Flock {
  const r = Math.random;
  const n = Math.round(AMBIENT.flockSize[0] + r() * (AMBIENT.flockSize[1] - AMBIENT.flockSize[0]));
  return {
    id,
    top: 16 + r() * 40,
    toLeft: r() < 0.5,
    cross: AMBIENT.flockCross[0] + r() * (AMBIENT.flockCross[1] - AMBIENT.flockCross[0]),
    // una formazione larga e disordinata, non una freccia perfetta
    birds: Array.from({ length: n }, (_, k) => ({ x: k * 1.5 + r() * 1.1, y: Math.abs(k - n / 2) * 1.1 + r() * 2.2, size: 0.75 + r() * 0.45, beat: 0.62 + r() * 0.3, delay: -r() })),
  };
}

/** Il cielo vivo: sta dentro la sagoma del cielo, quindi passa dietro monti e ulivi. */
export const AmbientSky = memo(function AmbientSky({ birds }: { birds: number }) {
  const stars = useMemo(() => {
    const r = seeded(41);
    return Array.from({ length: AMBIENT.stars }, () => ({ x: 20 + r() * 78, y: 2 + r() ** 1.4 * 66, size: 1.1 + r() ** 3 * 1.5, period: 2.8 + r() * 5.2, delay: -r() * 8, low: 0.25 + r() * 0.35 }));
  }, []);
  const [flock, setFlock] = useState<Flock | null>(null);
  const day = birds > 0.2;
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let timer = 0;
    let n = 0;
    const launch = () => day && setFlock(newFlock(++n));
    const plan = (first: boolean) => {
      const [a, b] = AMBIENT.flockEvery;
      // più uccelli nella bella stagione e nelle ore piene: l'attesa si accorcia
      const wait = ((first ? 0.3 : 1) * (a + Math.random() * (b - a))) / Math.max(0.3, birds);
      timer = window.setTimeout(() => {
        if (!document.hidden) launch();
        plan(false);
      }, wait * 1000);
    };
    if (day) plan(true);
    window.addEventListener('roots:stormo', launch); // dalla diagnostica
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('roots:stormo', launch);
    };
  }, [day, birds]);
  return (
    <div className="amb-sky" aria-hidden>
      <i className="amb-cloud amb-cloud--a" />
      <i className="amb-cloud amb-cloud--b" />
      <div className="amb-stars">
        {stars.map((s, k) => (
          <i key={k} style={vars({ left: `${s.x}%`, top: `${s.y}%`, '--z': s.size, '--t': `${s.period}s`, '--d': `${s.delay}s`, '--low': s.low })} />
        ))}
      </div>
      {flock && (
        <div key={flock.id} className={`amb-flock${flock.toLeft ? ' amb-flock--left' : ''}`} style={vars({ top: `${flock.top}%`, '--cross': `${flock.cross}s` })} onAnimationEnd={(e) => e.target === e.currentTarget && setFlock(null)}>
          {flock.birds.map((b, k) => (
            <svg key={k} viewBox="0 0 20 8" style={vars({ left: `${b.x}em`, top: `${b.y}em`, '--z': b.size, '--t': `${b.beat}s`, '--d': `${b.delay}s` })}>
              <path d="M1 5 Q5.5 0.5 10 5 Q14.5 0.5 19 5" />
            </svg>
          ))}
        </div>
      )}
    </div>
  );
});

/** Tra gli ulivi: la foschia dell'alba e le lucciole. */
export const AmbientLand = memo(function AmbientLand() {
  const flies = useMemo(() => {
    const r = seeded(97);
    return Array.from({ length: AMBIENT.flies }, (_, k) => ({ x: 6 + r() * 88, y: 50 + r() * 17, path: k % 3, roam: 17 + r() * 16, blink: 5.3 + r() * 6.1, delay: -r() * 30, size: 0.8 + r() * 0.5 }));
  }, []);
  return (
    <div className="amb-land" aria-hidden>
      <i className="amb-fog amb-fog--a" />
      <i className="amb-fog amb-fog--b" />
      <div className="amb-flies">
        {flies.map((f, k) => (
          <i key={k} className={`amb-fly amb-fly--${f.path}`} style={vars({ left: `${f.x}%`, top: `${f.y}%`, '--z': f.size, '--t': `${f.roam}s`, '--b': `${f.blink}s`, '--d': `${f.delay}s` })}>
            <b />
          </i>
        ))}
      </div>
    </div>
  );
});

/** Ferma i movimenti d'ambiente quando la pagina non si vede (scheda in secondo piano, telefono bloccato). */
export function useAmbientPause(root: { current: HTMLElement | null }) {
  useEffect(() => {
    const sync = () => root.current?.setAttribute('data-ambient', document.hidden ? 'fermo' : 'vivo');
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => document.removeEventListener('visibilitychange', sync);
  }, [root]);
}
