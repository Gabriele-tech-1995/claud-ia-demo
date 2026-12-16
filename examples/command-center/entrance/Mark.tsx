/**
 * Segno proprietario di CLAUD-IA (originale, non è un logo Evergreen Life): una foglia d'olivo le cui nervature
 * sono una piccola rete di nodi. La natura che si fa intelligenza: è la stessa foglia di luce della scena.
 */
import type { SVGProps } from 'react';

export function ClaudiaMark({ size = 28, working = false, ...p }: { size?: number; working?: boolean } & SVGProps<SVGSVGElement>) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden className={`cm${working ? ' cm--working' : ''}`} {...p}>
      <g transform="rotate(32 16 16)">
        <path d="M16 2.5C22.6 9 22.6 23 16 29.5C9.4 23 9.4 9 16 2.5Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M16 9v16M16 21l-3.4-3.6M16 15.5l3.6-3.6" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" />
        <circle className="cm-n cm-n1" cx="16" cy="9" r="1.9" fill="currentColor" />
        <circle className="cm-n cm-n2" cx="19.6" cy="11.9" r="1.6" fill="currentColor" />
        <circle className="cm-n cm-n3" cx="12.6" cy="17.4" r="1.6" fill="currentColor" />
      </g>
    </svg>
  );
}
