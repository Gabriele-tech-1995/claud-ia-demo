/**
 * L'uliveto: la scenografia della seconda proposta. Tutto è disegno vettoriale generato qui (nessuna fotografia):
 * colline, filari, tre ulivi "abitati" dagli specialisti e un primo piano d'erba che nasconde i piedi di Claudia.
 * Le forme sono deterministiche (stesso seme → stesso albero), così la scena è identica a ogni caricamento.
 */
import { memo, type CSSProperties } from 'react';

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const LEAF = ['#6f8f5a', '#86a370', '#a3ba8c', '#c2d1ad', '#5a7a49'];

/** un ulivo: tronco contorto, chioma di foglie lanceolate grigio-verdi, piccole luci che si accendono quando "parla" */
export const OliveTree = memo(function OliveTree({ seed, flip = false }: { seed: number; flip?: boolean }) {
  const r = rng(seed);
  const blobs = Array.from({ length: 11 }, (_, k) => {
    const a = (k / 11) * Math.PI * 2 + r() * 0.7;
    const d = k === 0 ? 0 : 0.35 + r() * 0.6;
    return { x: 150 + Math.cos(a) * 92 * d, y: 118 + Math.sin(a) * 56 * d, R: 42 + r() * 22 };
  });
  const leaves = blobs.flatMap((b) =>
    Array.from({ length: 34 }, () => {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * b.R;
      return { x: b.x + Math.cos(a) * d, y: b.y + Math.sin(a) * d * 0.82, rx: 7.5 + r() * 4, ry: 2.3 + r() * 1.3, rot: -75 + r() * 150, c: LEAF[Math.floor(r() * LEAF.length)], o: 0.72 + r() * 0.28 };
    }),
  );
  const lights = Array.from({ length: 11 }, (_, k) => ({ x: 52 + r() * 196, y: 66 + r() * 104, d: (k * 0.37) % 2.4 }));
  return (
    <svg className="ul-tree-svg" viewBox="0 0 300 340" aria-hidden style={flip ? { transform: 'scaleX(-1)' } : undefined}>
      <ellipse cx="156" cy="333" rx="92" ry="7" fill="#2f4a22" opacity="0.18" />
      <g className="ul-trunk">
        <path d="M126 336 C134 300 118 270 137 235 C146 215 139 199 130 176 L146 170 C150 189 156 200 158 216 C166 195 181 184 198 166 L209 177 C191 196 178 214 174 241 C170 276 183 306 190 336 Z" fill="#7b6b56" />
        <path d="M140 332 C146 296 134 270 149 238 C155 224 153 210 148 192" fill="none" stroke="#5c4f3e" strokeWidth="3" strokeLinecap="round" opacity="0.7" />
        <path d="M168 332 C164 300 160 268 166 240 C170 222 180 208 192 192" fill="none" stroke="#a39178" strokeWidth="2.4" strokeLinecap="round" opacity="0.75" />
        <path d="M150 300 C156 290 152 280 158 268" fill="none" stroke="#5c4f3e" strokeWidth="2" strokeLinecap="round" opacity="0.5" />
        <path d="M136 178 C120 160 108 150 92 140 M150 172 C150 150 146 132 150 112 M202 170 C214 152 226 142 240 132" fill="none" stroke="#7b6b56" strokeWidth="6" strokeLinecap="round" />
      </g>
      <g className="ul-canopy">
        {blobs.map((b, k) => (
          <ellipse key={k} cx={b.x} cy={b.y} rx={b.R} ry={b.R * 0.8} fill="#7f9c69" opacity="0.5" />
        ))}
        {leaves.map((l, k) => (
          <ellipse key={k} cx={l.x} cy={l.y} rx={l.rx} ry={l.ry} fill={l.c} opacity={l.o} transform={`rotate(${l.rot.toFixed(1)} ${l.x.toFixed(1)} ${l.y.toFixed(1)})`} />
        ))}
        <g className="ul-lights">
          {lights.map((l, k) => (
            <circle key={k} cx={l.x} cy={l.y} r="3.2" style={{ animationDelay: `${-l.d}s` } as CSSProperties} />
          ))}
        </g>
      </g>
    </svg>
  );
});

/** colline e filari lontani (dietro a Claudia) */
export const GroveBack = memo(function GroveBack() {
  const r = rng(7);
  const rows = [
    { y: 548, n: 46, s: 5, c: '#b3c69c' },
    { y: 572, n: 38, s: 7, c: '#a6bc8e' },
    { y: 604, n: 30, s: 10, c: '#98b17f' },
    { y: 646, n: 22, s: 14, c: '#89a570' },
  ];
  return (
    <svg className="ul-back" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" aria-hidden>
      <defs>
        <linearGradient id="ul-h1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#dbe5cb" /><stop offset="1" stopColor="#cbd9b8" /></linearGradient>
        <linearGradient id="ul-h2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#c6d6b0" /><stop offset="1" stopColor="#b2c69a" /></linearGradient>
        <linearGradient id="ul-h3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#a9c28f" /><stop offset="1" stopColor="#8fb075" /></linearGradient>
      </defs>
      <path d="M0 470 C210 420 420 452 640 468 S1120 400 1340 428 S1540 452 1600 440 V900 H0Z" fill="#e4ebd8" />
      <path d="M0 520 C250 458 480 476 760 502 S1300 438 1600 492 V900 H0Z" fill="url(#ul-h1)" />
      <path d="M0 574 C300 520 620 556 900 570 S1380 520 1600 556 V900 H0Z" fill="url(#ul-h2)" />
      {rows.slice(0, 2).map((row, i) => (
        <g key={i}>
          {Array.from({ length: row.n }, (_, k) => {
            const x = (k + 0.5 + (r() - 0.5) * 0.5) * (1600 / row.n);
            const y = row.y + Math.sin(x / 190 + i) * 10 + (r() - 0.5) * 5;
            return <ellipse key={k} cx={x} cy={y} rx={row.s * 1.25} ry={row.s} fill={row.c} />;
          })}
        </g>
      ))}
      <path d="M0 650 C260 604 560 634 820 646 S1320 612 1600 644 V900 H0Z" fill="url(#ul-h3)" />
      {rows.slice(2).map((row, i) => (
        <g key={i}>
          {Array.from({ length: row.n }, (_, k) => {
            const x = (k + 0.5 + (r() - 0.5) * 0.6) * (1600 / row.n);
            const y = row.y + Math.sin(x / 230 + i * 2) * 9 + (r() - 0.5) * 6;
            return (
              <g key={k}>
                <rect x={x - 0.8} y={y} width="1.6" height={row.s * 1.1} fill="#6f6250" opacity="0.6" />
                <ellipse cx={x} cy={y} rx={row.s * 1.35} ry={row.s * 0.92} fill={row.c} />
                <ellipse cx={x + row.s * 0.2} cy={y + row.s * 0.3} rx={row.s * 1.1} ry={row.s * 0.6} fill="#7a9963" opacity="0.35" />
              </g>
            );
          })}
        </g>
      ))}
    </svg>
  );
});

/** primo piano: il prato che copre i piedi di Claudia, con fili d'erba e rametti d'olivo */
export const GroveFront = memo(function GroveFront() {
  const r = rng(21);
  const blades = Array.from({ length: 150 }, () => {
    const x = r() * 1600;
    const base = 792 - Math.sin(x / 260) * 12 + r() * 10;
    const h = 14 + r() * 30, lean = (r() - 0.5) * 16;
    return { d: `M${x.toFixed(1)} ${base.toFixed(1)} q${(lean / 2).toFixed(1)} ${(-h / 2).toFixed(1)} ${lean.toFixed(1)} ${(-h).toFixed(1)}`, c: r() > 0.5 ? '#4f7f3a' : '#6a9a50', w: 1.4 + r() * 1.6 };
  });
  return (
    <svg className="ul-front" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" aria-hidden>
      <defs>
        <linearGradient id="ul-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6d9c52" /><stop offset="0.5" stopColor="#467a34" /><stop offset="1" stopColor="#2a5420" /></linearGradient>
      </defs>
      {blades.map((b, k) => (
        <path key={k} d={b.d} stroke={b.c} strokeWidth={b.w} strokeLinecap="round" fill="none" />
      ))}
      <path d="M0 792 C300 760 700 782 1000 790 S1400 768 1600 782 V900 H0Z" fill="url(#ul-g)" />
    </svg>
  );
});

/** foglie d'olivo portate dal vento */
export function Drift() {
  const r = rng(99);
  return (
    <div className="ul-drift" aria-hidden>
      {Array.from({ length: 11 }, (_, k) => (
        <i key={k} style={{ ['--x' as string]: `${(r() * 100).toFixed(1)}%`, ['--y' as string]: `${(8 + r() * 60).toFixed(1)}%`, ['--t' as string]: `${(13 + r() * 12).toFixed(1)}s`, ['--dl' as string]: `${(-r() * 22).toFixed(1)}s`, ['--s' as string]: (0.6 + r() * 0.9).toFixed(2) } as CSSProperties} />
      ))}
    </div>
  );
}
