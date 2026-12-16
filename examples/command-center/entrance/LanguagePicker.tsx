/** Selettore lingua: dieci lingue con il loro nome nativo, nessuna bandiera. */
import { useEffect, useRef, useState } from 'react';
import { LANGS, type Lang, type Strings } from './locales';

export function LanguagePicker({ lang, onPick, t }: { lang: Lang; onPick: (l: Lang) => void; t: Strings }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const current = LANGS.find((l) => l.code === lang)!;

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  return (
    <div className="th-lang" ref={box}>
      <button className="th-lang-btn" onClick={() => setOpen(!open)} aria-expanded={open} aria-haspopup="true" aria-label={`${t.language}: ${current.name}`}>
        <span className="th-lang-code">{current.code}</span>
        {current.name}
        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden>
          <path d="M2 3.5 5 6.5 8 3.5" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      </button>
      {open && (
        <div className="th-lang-menu" role="group" aria-label={t.language}>
          <ul>
            {LANGS.map((l) => (
              <li key={l.code}>
                <button
                  lang={l.code}
                  aria-pressed={l.code === lang}
                  onClick={() => {
                    onPick(l.code);
                    setOpen(false);
                  }}
                >
                  <span className="th-lang-code">{l.code}</span>
                  {l.name}
                </button>
              </li>
            ))}
          </ul>
          <p>{t.langNote}</p>
        </div>
      )}
    </div>
  );
}
