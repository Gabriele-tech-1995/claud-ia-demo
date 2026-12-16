/**
 * Le dieci lingue fanno parte del mondo: su schermi larghi sono satelliti in orbita bassa lungo l'orizzonte,
 * su smartphone una fascia che scorre sulla superficie del pianeta. Stesso componente, cambia solo lo stile.
 */
import { useEffect, useRef } from 'react';
import type { CSSProperties } from 'react';
import { LANGS, type Lang, type Strings } from './locales';

export function LanguageHorizon({ lang, onPick, t }: { lang: Lang; onPick: (l: Lang) => void; t: Strings }) {
  const box = useRef<HTMLDivElement>(null);
  // su smartphone la lingua attiva resta in vista nella fascia
  useEffect(() => {
    const el = box.current;
    const on = el?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (el && on && el.scrollWidth > el.clientWidth) el.scrollTo({ left: on.offsetLeft - el.clientWidth / 2 + on.offsetWidth / 2, behavior: 'smooth' });
  }, [lang]);
  return (
    <div className="th-langs" role="group" aria-label={t.language} ref={box}>
      {LANGS.map((l, k) => (
        <button key={l.code} lang={l.code} aria-pressed={l.code === lang} aria-label={l.name} onClick={() => onPick(l.code)} style={{ ['--n' as string]: k } as CSSProperties}>
          <span className="th-langs-dot" />
          <span className="th-langs-code">{l.code}</span>
          <span className="th-langs-name">{l.name}</span>
        </button>
      ))}
    </div>
  );
}
