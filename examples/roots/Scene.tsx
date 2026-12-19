/**
 * L'ambiente di Roots: usa le stesse quote dell'ingresso approvato (--px, --hy, --k di entrance.css), ma qui
 * non c'è nessun mondo. Una sola fotografia: l'uliveto nella luce del mattino e, in primo piano, un banco di
 * pietra dritto. Claudia sta dietro il banco: la stessa fotografia, ritagliata dal bordo del banco in giù, le
 * passa davanti. Un ramo d'olivo in alto, fronde sfocate in primo piano, foglie e pulviscolo nell'aria e,
 * sul banco, la confezione di OLife.
 * Solo scenografia, nessuna logica.
 */
import type { CSSProperties, ReactNode } from 'react';
import uliveto from './assets/uliveto.jpg';
import ramo from './assets/ramo.webp';
import olife from './assets/olife.webp';

export function Scene({ children }: { children: ReactNode }) {
  return (
    <div className="th-env rs-env">
      <img className="rs-photo" src={uliveto} alt="" aria-hidden />
      <div className="th-dawn" aria-hidden />
      <div className="th-sun" aria-hidden />
      <div className="rs-rays" aria-hidden />
      <div className="rs-depth" aria-hidden />
      {/* la luce dell'ora (solo dopo l'accesso): cielo e aria cambiano tra mattina, pomeriggio e sera */}
      <div className="rs-sky" aria-hidden />
      <div className="rs-veil" aria-hidden />
      {/* le foglie che cadono dal ramo vivente: dietro Claudia e dietro il banco */}
      <div className="rs-fall" aria-hidden />
      <div className="th-person">{children}</div>
      <div className="th-globe" aria-hidden>
        <img className="rs-photo rs-photo--front" src={uliveto} alt="" />
        <div className="rs-bench-light" />
        {/* sul banco: il riflesso satinato di Claudia e la luce dell'ora sulla pietra */}
        <div className="rs-reflect" />
        <div className="rs-sky rs-sky--bench" />
        <div className="rs-cast" />
        <img className="rs-dapple" src={ramo} alt="" />
        <div className="th-shade" />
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
