/**
 * Presenza di uno specialista virtuale. Il personaggio definitivo non è ancora disegnato: qui compare come una
 * presenza luminosa astratta (iniziale, anelli, onda della voce), dichiarata come "personaggio in progettazione".
 */
import type { CSSProperties } from 'react';
import { SPECIALISTS, type SpeakerId } from './data';

export function SpecialistPresence({ who, speaking, className = '' }: { who: SpeakerId; speaking: boolean; className?: string }) {
  if (who === 'claudia') return null;
  const s = SPECIALISTS[who];
  return (
    <div className={`sp ${speaking ? 'sp--talk' : ''} ${className}`} style={{ ['--hue' as string]: s.hue } as CSSProperties} role="status" aria-live="polite">
      <div className="sp-orb" aria-hidden>
        <span className="sp-ring sp-ring--1" />
        <span className="sp-ring sp-ring--2" />
        <span className="sp-ring sp-ring--3" />
        <span className="sp-core">{s.initial}</span>
        <span className="sp-wave">
          {Array.from({ length: 7 }, (_, k) => (
            <i key={k} style={{ ['--k' as string]: k } as CSSProperties} />
          ))}
        </span>
      </div>
      <div className="sp-id">
        <strong>{s.name}</strong>
        <span>{s.role}</span>
        <small>Specialista virtuale IA · personaggio in progettazione</small>
      </div>
    </div>
  );
}

export function speakerName(who: SpeakerId) {
  return who === 'claudia' ? 'CLAUD-IA' : SPECIALISTS[who].name;
}
