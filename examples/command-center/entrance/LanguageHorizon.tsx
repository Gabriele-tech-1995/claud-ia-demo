/** Le dieci lingue come punti di luce lungo l'orizzonte del pianeta (schermi larghi). */
import type { CSSProperties } from 'react';
import { LANGS, type Lang, type Strings } from './locales';

export function LanguageHorizon({ lang, onPick, t }: { lang: Lang; onPick: (l: Lang) => void; t: Strings }) {
  return (
    <div className="th-langs" role="group" aria-label={t.language}>
      {LANGS.map((l, k) => (
        <button key={l.code} lang={l.code} aria-pressed={l.code === lang} title={l.name} aria-label={l.name} onClick={() => onPick(l.code)} style={{ ['--n' as string]: k } as CSSProperties}>
          <span className="th-langs-dot" />
          <span className="th-langs-code">{l.code}</span>
        </button>
      ))}
    </div>
  );
}
