/**
 * L'ambiente di Roots: stessa geometria del mondo «In orbita» (variabili --px, --hy, --R, --k di entrance.css),
 * altra materia. Al posto dello spazio un uliveto nella luce del mattino; al posto del pianeta un grande banco
 * di pietra rotondo, dietro la cui curva sorge Claudia; al posto della foglia di luce un ramo d'olivo vero;
 * al posto delle stelle, foglie e pulviscolo nell'aria. Sul banco, la confezione di OLife.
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
      <div className="rs-veil" aria-hidden />
      <div className="th-person">{children}</div>
      <div className="th-globe" aria-hidden>
        <div className="rs-disc" />
        <div className="rs-top" />
        <div className="rs-edge" />
        <img className="rs-dapple" src={ramo} alt="" />
        <div className="th-shade" />
      </div>
      <div className="rs-bottle" aria-hidden>
        <i />
        <img src={olife} alt="" />
      </div>
      <img className="rs-branch-shadow" src={ramo} alt="" aria-hidden />
      <img className="rs-branch" src={ramo} alt="" aria-hidden />
      <div className="rs-air" aria-hidden>
        {Array.from({ length: 10 }, (_, k) => (
          <i key={k} style={{ ['--n' as string]: k } as CSSProperties} />
        ))}
      </div>
      <div className="th-vignette" aria-hidden />
    </div>
  );
}
