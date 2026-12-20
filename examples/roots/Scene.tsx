/**
 * L'ambiente di Roots: usa le stesse quote dell'ingresso approvato (--px, --hy, --k di entrance.css), ma qui
 * non c'è nessun mondo. Una sola fotografia: l'uliveto nella luce del mattino e, in primo piano, un banco di
 * pietra dritto. Claudia sta dietro il banco: la stessa fotografia, ritagliata dal bordo del banco in giù, le
 * passa davanti. Un ramo d'olivo in alto, fronde sfocate in primo piano, foglie e pulviscolo nell'aria e,
 * sul banco, la confezione di OLife.
 * La stessa fotografia cambia luce con l'ora (atmosphere/): due versioni alla volta, una sopra
 * l'altra, sfumano tra loro. I colori di tutto il resto arrivano dalle variabili `--a-…`.
 * Solo scenografia, nessuna logica.
 */
import type { CSSProperties, ReactNode } from 'react';
import uliveto from './assets/uliveto.jpg';
import ramo from './assets/ramo.webp';
import olife from './assets/olife.webp';
import type { Atmosphere } from './atmosphere/phases';
import { PHOTOS } from './atmosphere/photos';
import { AmbientLand, AmbientSky } from './atmosphere/Ambient';

/** La fotografia nella luce dell'ora: il momento in corso e, sopra, quello verso cui si sta andando. */
function Light({ atm, front }: { atm: Atmosphere; front?: boolean }) {
  const still = atm.from === atm.to || atm.mix === 0;
  const layers: Array<[keyof typeof PHOTOS, number]> = still ? [[atm.from, 1]] : [[atm.from, 1], [atm.to, atm.mix]];
  return (
    <div className="rs-atm" aria-hidden>
      {layers.map(([phase, opacity], i) => (
        <img key={phase} className={`rs-photo rs-photo--atm${front ? ' rs-photo--front' : ''}`} src={PHOTOS[phase]} alt="" style={{ opacity, zIndex: i }} />
      ))}
    </div>
  );
}

/** La foto del mattino fa da base mentre arriva quella dell'ora; di sera e di notte no: su rete lenta si
 *  vedrebbe per qualche secondo un uliveto in pieno giorno. Meglio il colore scuro della scena (atmosphere.css). */
const DARK = new Set(['crepuscolo', 'notte']);

export function Scene({ children, atm, birds }: { children: ReactNode; atm: Atmosphere; birds: number }) {
  const base = !(DARK.has(atm.from) && DARK.has(atm.to));
  return (
    <div className="th-env rs-env">
      {base && <img className="rs-photo" src={uliveto} alt="" aria-hidden />}
      <Light atm={atm} />
      {/* l'ambiente vivo: nel cielo (dietro monti e ulivi) e tra gli ulivi, sempre dietro Claudia e il banco */}
      <AmbientSky birds={birds} />
      <AmbientLand />
      <div className="th-dawn" aria-hidden />
      <div className="th-sun" aria-hidden />
      <div className="rs-rays" aria-hidden />
      <div className="rs-depth" aria-hidden />
      {/* dopo l'accesso: una foschia leggera solo dietro le parole, nel colore dell'ora */}
      <div className="rs-mist" aria-hidden />
      <div className="rs-veil" aria-hidden />
      {/* la luce della stagione sul paesaggio (atmosphere.css, data-season): mai su Claudia né sull'interfaccia */}
      <div className="rs-season" aria-hidden />
      {/* le foglie che cadono dal ramo vivente: dietro Claudia e dietro il banco */}
      <div className="rs-fall" aria-hidden />
      <div className="th-person">{children}</div>
      <div className="rs-sink" aria-hidden />
      <div className="th-globe" aria-hidden>
        {base && <img className="rs-photo rs-photo--front" src={uliveto} alt="" />}
        <Light atm={atm} front />
        <div className="rs-bench-light" />
        {/* sul banco: il riflesso satinato di Claudia e, la sera, un lume caldo davanti a lei */}
        <div className="rs-reflect" />
        <div className="rs-pool" />
        <div className="rs-cast" />
        <img className="rs-dapple" src={ramo} alt="" />
        <div className="th-shade" />
        {/* su telefono la pietra continua sotto il banco, nel colore dell'ora */}
        <div className="rs-ground" />
      </div>
      <div className="rs-bottle" aria-hidden>
        <i />
        <img src={olife} alt="" />
        <img className="rs-bottle-mirror" src={olife} alt="" />
      </div>
      <img className="rs-branch-shadow" src={ramo} alt="" aria-hidden />
      <img className="rs-branch" src={ramo} alt="" aria-hidden />
      <div className="rs-air" aria-hidden>
        {Array.from({ length: 10 }, (_, k) => (
          <i key={k} style={{ ['--n' as string]: k } as CSSProperties} />
        ))}
      </div>
      <img className="rs-frond rs-frond--a" src={ramo} alt="" aria-hidden />
      <img className="rs-frond rs-frond--b" src={ramo} alt="" aria-hidden />
      <div className="th-vignette" aria-hidden />
    </div>
  );
}
