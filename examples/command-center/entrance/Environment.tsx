/**
 * Ambiente grafico dell'ingresso: solo scenografia, nessuna logica.
 * Lo spazio, l'alba vista dall'orbita e il pianeta Evergreen (Cosmos); alle spalle di Claudia una grande foglia
 * d'olivo di luce, radicata dietro il pianeta: una struttura nello spazio le cui nervature si diramano come una
 * rete di nodi. Claudia sta DIETRO la curvatura del pianeta, che ne nasconde in modo naturale la parte bassa.
 * Posizioni e dimensioni derivano dalle variabili CSS di entrance.css (--k, --px, --hy, --R).
 */
import { useMemo, type CSSProperties, type ReactNode } from 'react';
import { useCosmos } from './Cosmos';

/** metà larghezza della foglia alla quota y (foglia lanceolata, come quella dell'olivo) */
const half = (y: number) => 158 * Math.pow(Math.sin((Math.PI * (y - 20)) / 960), 0.75);

interface Vein {
  d: string;
  twig: string;
  nodes: [number, number, number][];
}
function veins(): Vein[] {
  const out: Vein[] = [];
  for (let y = 880; y > 130; y -= 58) {
    for (const s of [-1, 1]) {
      const ex = 200 + s * half(y - 70) * 0.93;
      const ey = y - 78;
      const mx = 200 + s * half(y) * 0.52;
      const my = y - 34;
      out.push({
        d: `M200 ${y}Q${200 + s * half(y) * 0.5} ${y - 18} ${ex} ${ey}`,
        twig: `M${mx} ${my}L${mx + s * 26} ${my + 30}`,
        nodes: [
          [ex, ey, 2.7],
          [mx, my, 1.8],
          [mx + s * 26, my + 30, 1.3],
        ],
      });
    }
  }
  return out;
}

function LeafOfLight() {
  const v = useMemo(veins, []);
  const i = (k: number) => ({ ['--i' as string]: k }) as CSSProperties;
  return (
    <svg className="th-leaf" viewBox="0 0 400 1000" aria-hidden>
      <defs>
        <linearGradient id="th-membrane" x1="0" y1="1" x2="0.25" y2="0">
          <stop offset="0" stopColor="#d6ffb8" stopOpacity="0.34" />
          <stop offset="0.45" stopColor="#bdf59a" stopOpacity="0.13" />
          <stop offset="1" stopColor="#bdf59a" stopOpacity="0.03" />
        </linearGradient>
      </defs>
      <path className="th-leaf-body" d="M200 20C362 250 374 700 200 980C26 700 38 250 200 20Z" />
      <path className="th-vein th-vein--edge" pathLength={1} d="M200 980C26 700 38 250 200 20" style={i(2)} />
      <path className="th-vein th-vein--edge" pathLength={1} d="M200 980C374 700 362 250 200 20" style={i(2)} />
      <path className="th-vein th-vein--rib" pathLength={1} d="M200 980V20" style={i(0)} />
      {v.map((x, k) => (
        <g key={k} style={i(3 + Math.floor(k / 2))}>
          <path className="th-vein" pathLength={1} d={x.d} />
          <path className="th-vein th-vein--twig" pathLength={1} d={x.twig} />
          {x.nodes.map(([cx, cy, r], n) => (
            <circle key={n} className="th-node" cx={cx} cy={cy} r={r} />
          ))}
        </g>
      ))}
      {/* impulsi di luce che risalgono la foglia: la linfa come informazione */}
      <path className="th-pulse" pathLength={1} d="M200 980V20" />
      {[3, 8, 13, 18].map((k) => (
        <path key={k} className="th-pulse th-pulse--side" pathLength={1} d={v[k].d} style={i(k)} />
      ))}
    </svg>
  );
}

export function Environment({ children }: { children: ReactNode }) {
  const cosmos = useCosmos();
  return (
    <div className="th-env">
      <div className="th-sky" aria-hidden />
      {cosmos.stars}
      <div className="th-dawn" aria-hidden />
      <div className="th-sun" aria-hidden />
      {/* alone statico della foglia: la luce diffusa attorno alla rete */}
      <svg className="th-leaf th-leaf--glow" viewBox="0 0 400 1000" aria-hidden>
        <path className="th-leaf-body" d="M200 20C362 250 374 700 200 980C26 700 38 250 200 20Z" />
      </svg>
      <LeafOfLight />
      {/* Claudia: ritagliata dalla sagoma del pianeta, quindi sta dietro la sua curvatura */}
      <div className="th-person">{children}</div>
      <div className="th-globe" aria-hidden>
        <div className="th-atmo" />
        {cosmos.planet}
        <div className="th-limb" />
        <div className="th-shade" />
      </div>
      {/* la luce del giorno: si allarga quando si entra, fino a diventare lo sfondo del Command Center */}
      <div className="th-day" aria-hidden />
      {cosmos.probe}
    </div>
  );
}
