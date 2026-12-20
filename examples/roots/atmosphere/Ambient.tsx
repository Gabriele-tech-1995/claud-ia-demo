/**
 * L'ambiente vivo: nuvole lente, stelle che tremolano, foschia dell'alba, rare lucciole e, di giorno, ogni tanto
 * un piccolo stormo lontano, una folata, col buio una rara stella cadente (i momenti: moments.ts). Tutto sta DIETRO Claudia, il banco, i testi e i comandi, e non riceve mai il puntatore.
 * Quanto si vede di ogni cosa lo decidono i token dell'ora (`phases.ts`) e la stagione (`season.ts`), come variabili
 * CSS: qui non c'è nessun colore. I movimenti sono solo trasformazioni e opacità (li fa la scheda grafica),
 * si fermano quando la pagina è nascosta e non partono se la persona ha chiesto meno movimento.
 */
import { memo, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { onMomento } from './moments';
import type { MomentoEvent } from '../direction/Regia';

/** Parametri dell'ambiente vivo: un solo posto dove regolarli. */
export const AMBIENT = {
  /** stelle che tremolano (quelle fisse, più deboli, sono nella fotografia della notte) */
  stars: 26,
  /** lucciole al massimo in scena */
  flies: 6,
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
  lead: number;
  birds: Array<{ x: number; y: number; size: number; beat: number; delay: number }>;
}

/**
 * Dove guarda Claudia, in frazione della larghezza del cielo: il punto a `k` larghezze della figura dal centro,
 * dalla parte `side`. Il cielo è più largo dello schermo su telefono, quindi si misura sul posto. null se non c'è la figura.
 */
function gazeFraction(sky: HTMLElement | null, side: 'l' | 'r', k: number): number | null {
  const fig = document.querySelector('.th-figure')?.getBoundingClientRect();
  const box = sky?.getBoundingClientRect();
  if (!fig || !box || !box.width || !fig.width) return null;
  // su telefono la figura riempie lo schermo e il ramo vivente occupa l'angolo in alto: si resta più vicini alla testa
  const kk = fig.width > innerWidth * 0.6 ? k * 0.5 : k;
  const x = fig.left + fig.width / 2 + (side === 'r' ? 1 : -1) * kk * fig.width;
  return (Math.min(innerWidth - 24, Math.max(24, x)) - box.left) / box.width;
}

/** ritardo tra l'arrivo del momento nello sguardo e il culmine dello sguardo (Regia: inizio − 0,3 s → culmine) */
const PEAK_AFTER_S = 1.3;

function newFlock(id: number, side?: 'l' | 'r', lead = 0, sky: HTMLElement | null = null): Flock {
  const r = Math.random;
  const cross = AMBIENT.flockCross[0] + r() * (AMBIENT.flockCross[1] - AMBIENT.flockCross[0]);
  if (lead > 0 && side) {
    // al culmine dello sguardo lo stormo è nel cielo dove lei guarda, in qualsiasi formato (ambCross / ambCrossLeft)
    const g = gazeFraction(sky, side, 0.25);
    if (g !== null) lead = Math.min(0.9, Math.max(0, (side === 'r' ? (1.04 - g) / 1.2 : (g + 0.16) / 1.2) - PEAK_AFTER_S / cross));
  }
  const n = Math.round(AMBIENT.flockSize[0] + r() * (AMBIENT.flockSize[1] - AMBIENT.flockSize[0]));
  return {
    id,
    // già in volo (sguardo): una quota libera dalle fronde in primo piano, sopra i monti
    top: lead > 0 ? 34 + r() * 14 : 16 + r() * 40,
    // «side» è la parte del cielo dove deve farsi vedere: lo stormo arriva da lì e la attraversa verso il centro
    toLeft: side ? side === 'r' : r() < 0.5,
    cross,
    // già avviato: compare a metà strada sfumando dalla foschia (vedi .amb-flock--lead), senza scatti
    lead: lead > 0 ? lead * cross : 0,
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
  const [meteor, setMeteor] = useState<{ id: number; x: number; y: number; side: 'l' | 'r' } | null>(null);
  const day = birds > 0.2;
  const skyRef = useRef<HTMLDivElement>(null);
  // i momenti arrivano dal calendario del paesaggio o dalla regia di Claudia (atmosphere/moments.ts)
  useEffect(() => {
    let n = 0;
    return onMomento((m: MomentoEvent) => {
      if (m.kind === 'stormo' && (day || m.reason === 'presentazione')) setFlock(newFlock(++n, m.side, m.lead, skyRef.current));
      if (m.kind === 'stella') {
        // bassa, sopra i monti dalla parte indicata: una scia breve che si spegne prima dell'orizzonte
        // per la regia: accanto alla figura dalla parte dove guarda, così si vede anche su telefono
        const g = m.reason === 'calendario' ? null : gazeFraction(skyRef.current, m.side ?? 'r', 0.18 + Math.random() * 0.2);
        const x = g !== null ? g * 100 : m.side === 'l' ? 28 + Math.random() * 18 : 62 + Math.random() * 22;
        setMeteor({ id: ++n, x, y: 14 + Math.random() * 22, side: m.side ?? 'r' });
      }
    });
  }, [day]);
  return (
    <div className="amb-sky" ref={skyRef} aria-hidden>
      <i className="amb-cloud amb-cloud--a" />
      <i className="amb-cloud amb-cloud--b" />
      <div className="amb-stars">
        {stars.map((s, k) => (
          <i key={k} style={vars({ left: `${s.x}%`, top: `${s.y}%`, '--z': s.size, '--t': `${s.period}s`, '--d': `${s.delay}s`, '--low': s.low })} />
        ))}
      </div>
      {meteor && (
        <i key={meteor.id} className={`amb-meteor amb-meteor--${meteor.side}`} style={vars({ left: `${meteor.x}%`, top: `${meteor.y}%` })} onAnimationEnd={() => setMeteor(null)} />
      )}
      {flock && (
        <div key={flock.id} className={`amb-flock${flock.toLeft ? ' amb-flock--left' : ''}${flock.lead ? ' amb-flock--lead' : ''}`} style={vars({ top: `${flock.top}%`, '--cross': `${flock.cross}s`, '--lead': `${-flock.lead}s` })} onAnimationEnd={(e) => e.target === e.currentTarget && e.animationName.startsWith('ambCross') && setFlock(null)}>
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
  const [gust, setGust] = useState<{ id: number; side: 'l' | 'r'; y: number } | null>(null);
  useEffect(() => {
    let n = 0;
    let t = 0;
    const off = onMomento((m) => {
      if (m.kind !== 'folata') return;
      setGust({ id: ++n, side: m.side ?? 'l', y: 22 + Math.random() * 26 });
      // la raffica passa anche sui rami in primo piano (atmosphere.css, data-folata)
      const root = document.querySelector<HTMLElement>('.th--roots');
      root?.setAttribute('data-folata', '1');
      clearTimeout(t);
      t = window.setTimeout(() => root?.removeAttribute('data-folata'), 3200);
    });
    return () => {
      off();
      clearTimeout(t);
    };
  }, []);
  return (
    <div className="amb-land" aria-hidden>
      {gust && (
        // una foglia sola, portata dalla raffica attraverso l'uliveto: dietro Claudia e dietro il banco
        <i key={gust.id} className={`amb-gust amb-gust--${gust.side}`} style={vars({ top: `${gust.y}%` })} onAnimationEnd={(e) => e.target === e.currentTarget && setGust(null)}>
          <b />
        </i>
      )}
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
