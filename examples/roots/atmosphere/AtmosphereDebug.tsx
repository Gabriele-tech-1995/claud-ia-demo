/** Pannello di prova (?atmosfera=prova): scorre le 24 ore senza toccare l'orologio del dispositivo. */
import type { Clock } from './clock';
import type { Atmosphere } from './phases';

const hhmm = (h: number) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;

export function AtmosphereDebug({ clock, atm }: { clock: Clock; atm: Atmosphere }) {
  return (
    <div className="atm-debug" role="group" aria-label="Prova delle atmosfere">
      <div className="atm-debug-row">
        <strong>{hhmm(clock.hour)}</strong>
        <span>
          {atm.from === atm.to || atm.mix === 0 ? atm.from : `${atm.from} → ${atm.to} ${Math.round(atm.mix * 100)}%`}
        </span>
        <button type="button" onClick={() => clock.simulate(null)} disabled={!clock.simulated}>
          Ora vera
        </button>
      </div>
      <input type="range" min={0} max={23.99} step={1 / 12} value={clock.hour} onChange={(e) => clock.simulate(+e.target.value)} aria-label="Ora simulata" />
      <small>
        alba {hhmm(clock.sun.sunrise)} · tramonto {hhmm(clock.sun.sunset)}
      </small>
    </div>
  );
}
