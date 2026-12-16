/**
 * Ambiente grafico della soglia: solo scenografia, nessuna logica.
 * Due grandi anelli — la natura (con le foglie) e l'intelligenza (con le tacche di uno strumento) — si
 * sovrappongono; la loro intersezione è un'apertura a forma di foglia da cui filtra la luce del mondo Evergreen.
 * La geometria è tutta in variabili CSS (--th-o distanza, --th-m apertura), così aprirsi e attraversare
 * la soglia sono la stessa forma che si muove.
 */
import type { CSSProperties, ReactNode } from 'react';

const LEAVES = [148, 161, 174, 187, 200, 213, 247, 259];

function Branch({ className }: { className: string }) {
  return (
    <svg className={className} viewBox="0 0 560 400" aria-hidden>
      <path d="M0 0C160 90 330 180 560 360" fill="none" stroke="currentColor" strokeWidth="5" />
      <g fill="currentColor">
        <path d="M90 50c40-50 110-60 170-40-50 50-110 62-170 40z" />
        <path d="M150 90c-10 60 20 120 70 150 14-60-14-120-70-150z" />
        <path d="M230 130c50-40 120-40 170-10-55 40-118 42-170 10z" />
        <path d="M290 170c-14 58 14 118 62 150 18-60-8-118-62-150z" />
        <path d="M370 220c52-34 118-28 164 6-58 32-118 30-164-6z" />
        <path d="M430 262c-10 56 20 110 66 138 14-56-14-112-66-138z" />
        <path d="M40 20c-36 40-40 100-14 150 40-44 44-104 14-150z" />
      </g>
    </svg>
  );
}

export function Environment({ words, children }: { words: { nature: string; intelligence: string }; children: ReactNode }) {
  return (
    <div className="th-env">
      <div className="th-wall" aria-hidden />

      <div className="th-rings" aria-hidden>
        {/* anello della natura: un ramo che si chiude in cerchio */}
        <svg className="th-ring th-ring--n" viewBox="-100 -100 200 200">
          <circle r="99.7" className="th-ring-line" />
          <g className="th-ring-detail">
            {LEAVES.map((a, k) => (
              <path
                key={a}
                className="th-leaf"
                transform={`rotate(${a}) translate(99.7 0) rotate(${k % 2 ? 62 : 118})`}
                d="M0 0C2.2-1.7 5.6-2 8.4-.9C5.8 1.3 2.6 1.5 0 0Z"
                style={{ ['--i' as string]: k } as CSSProperties}
              />
            ))}
            <path id="th-arc-n" d="M-94 0A94 94 0 0 1 94 0" fill="none" stroke="none" />
            <text className="th-word">
              <textPath href="#th-arc-n" startOffset="27.5%" textAnchor="middle">
                {words.nature}
              </textPath>
            </text>
          </g>
        </svg>
        {/* anello dell'intelligenza: la precisione di uno strumento di misura */}
        <svg className="th-ring th-ring--i" viewBox="-100 -100 200 200">
          <circle r="99.7" className="th-ring-line" />
          <g className="th-ring-detail">
            {/* le tacche stanno solo sull'arco esterno, lontano dalla soglia */}
            <path d="M25.21 -94.08A97.4 97.4 0 0 1 79.79 55.87" className="th-ticks" />
            <path d="M25 -93.31A96.6 96.6 0 0 1 79.13 55.41" className="th-ticks th-ticks--long" />
            <path id="th-arc-i" d="M-94 0A94 94 0 0 1 94 0" fill="none" stroke="none" />
            <text className="th-word">
              <textPath href="#th-arc-i" startOffset="72.5%" textAnchor="middle">
                {words.intelligence}
              </textPath>
            </text>
          </g>
        </svg>
      </div>

      {/* spessore del muro, poi l'interno luminoso */}
      <div className="th-jamb" aria-hidden />
      <div className="th-door" aria-hidden>
        <div className="th-light" />
        <Branch className="th-shade th-shade--1" />
        <Branch className="th-shade th-shade--2" />
        <div className="th-day" />
      </div>

      {/* Claudia sta dietro il piano del muro: la stessa apertura la ritaglia mentre si affaccia */}
      <div className="th-person">
        <div className="th-contact" aria-hidden />
        {children}
      </div>

      <div className="th-floor" aria-hidden>
        <div className="th-spill" />
      </div>
    </div>
  );
}
