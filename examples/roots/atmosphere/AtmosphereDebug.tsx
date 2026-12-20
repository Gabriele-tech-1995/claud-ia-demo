/**
 * Diagnostica delle atmosfere (?atmosfera=prova): ore, momenti e stagioni si provano da qui, senza toccare
 * l'orologio del dispositivo. «Giornata» fa scorrere le 24 ore in meno di un minuto, per vedere i passaggi dal vivo.
 */
import { useEffect, useState } from 'react';
import { namedHours, type Clock } from './clock';
import { PHASES, type Atmosphere } from './phases';
import { SEASONS, SEASON_DAY, seasonOf } from './season';
import { emitMomento } from './moments';

const hhmm = (h: number) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;
/** una giornata intera in 48 secondi */
const DAY_MS = 48_000;

export function AtmosphereDebug({ clock, atm, inline = false }: { clock: Clock; atm: Atmosphere; inline?: boolean }) {
  const [playing, setPlaying] = useState(false);
  const { hour, simulate } = clock;
  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => simulate((hour + (24 * 120) / DAY_MS) % 24), 120);
    return () => window.clearInterval(id);
  }, [playing, hour, simulate]);
  const season = seasonOf(clock.date);
  const named = namedHours(clock.sun);
  const now = atm.mix < 0.5 ? atm.from : atm.to;
  return (
    <div className={`atm-debug${inline ? ' atm-debug--inline' : ''}`} role="group" aria-label="Diagnostica delle atmosfere">
      <div className="atm-debug-row">
        <strong>{hhmm(hour)}</strong>
        <span>{atm.from === atm.to || atm.mix === 0 ? atm.from : `${atm.from} → ${atm.to} ${Math.round(atm.mix * 100)}%`}</span>
        <button type="button" aria-pressed={playing} onClick={() => setPlaying((p) => !p)}>
          {playing ? 'Ferma' : 'Giornata'}
        </button>
        <button
          type="button"
          onClick={() => {
            setPlaying(false);
            simulate(null);
            clock.setDate(null);
          }}
          disabled={!clock.simulated && !playing}
        >
          Ora vera
        </button>
      </div>
      <input type="range" min={0} max={23.99} step={1 / 12} value={hour} onChange={(e) => simulate(+e.target.value)} aria-label="Ora simulata" />
      <div className="atm-debug-set">
        {PHASES.map((p) => (
          <button key={p} type="button" aria-pressed={now === p} onClick={() => simulate(named[p])}>
            {p}
          </button>
        ))}
      </div>
      <div className="atm-debug-set">
        {SEASONS.map((s) => (
          <button key={s} type="button" aria-pressed={season === s} onClick={() => clock.setDate(new Date(clock.date.getFullYear(), SEASON_DAY[s][0] - 1, SEASON_DAY[s][1], 12))}>
            {s}
          </button>
        ))}
        <button type="button" onClick={() => emitMomento({ kind: 'stormo', reason: 'presentazione' })}>
          stormo
        </button>
      </div>
      <small>
        {clock.date.toLocaleDateString('it-IT', { day: 'numeric', month: 'long' })} · alba {hhmm(clock.sun.sunrise)} · tramonto {hhmm(clock.sun.sunset)}
      </small>
    </div>
  );
}
