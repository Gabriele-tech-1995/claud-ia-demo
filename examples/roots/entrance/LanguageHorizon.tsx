/**
 * Le dieci lingue sono una rete sul pianeta: nodi distribuiti lungo un ampio arco della sua superficie, a
 * profondità diverse, collegati da rotte di luce (schermi larghi). Su smartphone diventano una fascia che
 * scorre sulla superficie. Stesso componente, cambia solo lo stile.
 */
import { useEffect, useRef, type CSSProperties } from 'react';
import { LANGS, type Lang, type Strings } from './locales';

/** raggio del pianeta in unità di scena (deve coincidere con --R su schermi larghi) */
const R = 150;
/** per ogni lingua: angolo sull'arco (gradi dal punto più alto) e profondità sotto l'orizzonte (unità) */
const NODES = LANGS.map((l, i) => ({ ...l, a: -18.5 + i * 3.94, d: [3.2, 9.5, 4.6, 12.5, 3.6, 8.6, 13.4, 5.2, 10.2, 3.6][i] }));
const LINKS: [number, number][] = [...NODES.slice(1).map((_, i) => [i, i + 1] as [number, number]), [0, 3], [2, 6], [5, 9], [1, 4]];

const point = (a: number, r: number) => {
  const t = (a * Math.PI) / 180;
  return [r * Math.sin(t), -r * Math.cos(t)];
};
function route([i, j]: [number, number]) {
  const A = NODES[i], B = NODES[j];
  const [x1, y1] = point(A.a, R - A.d);
  const [x2, y2] = point(B.a, R - B.d);
  // la rotta si inarca verso l'orizzonte, come un volo visto dall'orbita
  const [cx, cy] = point((A.a + B.a) / 2, Math.min(R - 0.7, R - Math.min(A.d, B.d) + 2.2 + Math.abs(j - i)));
  return `M${x1.toFixed(2)} ${y1.toFixed(2)}Q${cx.toFixed(2)} ${cy.toFixed(2)} ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

export function LanguageHorizon({ lang, onPick, t }: { lang: Lang; onPick: (l: Lang) => void; t: Strings }) {
  const box = useRef<HTMLDivElement>(null);
  // su smartphone la lingua attiva resta in vista nella fascia
  useEffect(() => {
    const el = box.current;
    const on = el?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (el && on && el.scrollWidth > el.clientWidth) el.scrollTo({ left: on.offsetLeft - el.clientWidth / 2 + on.offsetWidth / 2, behavior: 'smooth' });
  }, [lang]);
  const active = NODES.findIndex((n) => n.code === lang);
  return (
    <div className="th-langs" role="group" aria-label={t.language} ref={box}>
      <svg className="th-net" viewBox={`${-R} ${-R} ${2 * R} ${2 * R}`} aria-hidden>
        {LINKS.map((l, k) => (
          <path key={k} d={route(l)} pathLength={1} className={l.includes(active) ? 'on' : ''} style={{ ['--n' as string]: k } as CSSProperties} />
        ))}
      </svg>
      {NODES.map((l, k) => (
        <button
          key={l.code}
          lang={l.code}
          aria-pressed={l.code === lang}
          aria-label={l.name}
          onClick={() => onPick(l.code)}
          style={{ ['--n' as string]: k, ['--a' as string]: `${l.a}deg`, ['--d' as string]: l.d } as CSSProperties}
        >
          <span className="th-langs-dot" />
          <span className="th-langs-code">{l.code}</span>
          <span className="th-langs-name">{l.name}</span>
        </button>
      ))}
    </div>
  );
}
