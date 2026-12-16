/**
 * "L'Incontro" — segno proprietario di CLAUD-IA (originale, non è un logo Evergreen Life).
 * Due cerchi, la natura e l'intelligenza, si sovrappongono: dove si incontrano nasce una foglia.
 * È la stessa geometria della soglia d'ingresso, della transizione e dell'indicatore di elaborazione.
 */
import type { SVGProps } from 'react';

export function ClaudiaMark({ size = 28, working = false, ...p }: { size?: number; working?: boolean } & SVGProps<SVGSVGElement>) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden className={`cm${working ? ' cm--working' : ''}`} {...p}>
      <circle className="cm-a" cx="11.5" cy="16" r="9.5" stroke="currentColor" strokeWidth="1.2" />
      <circle className="cm-b" cx="20.5" cy="16" r="9.5" stroke="currentColor" strokeWidth="1.2" />
      <path className="cm-leaf" d="M16 7.63A9.5 9.5 0 0 1 16 24.37A9.5 9.5 0 0 1 16 7.63Z" fill="currentColor" />
    </svg>
  );
}
