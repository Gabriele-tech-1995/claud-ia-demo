/**
 * La scelta dell'utente e l'autenticazione dimostrativa.
 * Solo interfaccia: i valori dei campi restano nello stato di questo componente e non vengono inviati né salvati.
 */
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ClaudiaMark } from './Mark';
import type { Strings } from './locales';
import { suggestedContext, type DemoContext } from './session';

export type AuthMode = 'signin' | 'signup';
export interface Credentials {
  email: string;
  context: DemoContext;
  name?: string;
}

const Arrow = () => (
  <svg className="th-arrow" width="26" height="12" viewBox="0 0 26 12" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M1 6h23M19.5 1.5 24 6l-4.5 4.5" />
  </svg>
);

/** controllo minimo del formato dell'indirizzo, solo nel browser */
const EMAIL = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[^\s@.]{2,}$/;

/** lunghezze massime dei campi: oltre, il testo deformerebbe il modulo e il tasto del profilo */
const MAX = { name: 40, email: 120, password: 128 } as const;

export function AuthPanel({
  t,
  mode,
  busy,
  onMode,
  onGuest,
  onSubmit,
  onTyping,
}: {
  t: Strings;
  mode: AuthMode;
  busy: boolean;
  onMode: (m: AuthMode) => void;
  /** l'accesso come ospite non è in schermata: compare solo se richiesto (vedi Entrance) */
  onGuest?: () => void;
  onSubmit: (c: Credentials) => void;
  /** mentre l'utente scrive, Claudia ascolta */
  onTyping: (typing: boolean) => void;
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [context, setContext] = useState<DemoContext>('cliente');
  const [picked, setPicked] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState<false | 'missing' | 'email'>(false);
  // quando compare un errore su uno schermo basso (telefono in orizzontale) l'avviso e il tasto di invio vengono
  // portati dentro la vista: prima restavano sotto il bordo e bisognava scoprire che la colonna scorreva
  const errorRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (!error) return;
    const el = errorRef.current;
    (el?.parentElement?.querySelector<HTMLElement>('.th-go') ?? el)?.scrollIntoView({ block: 'nearest', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, [error]);
  const first = useRef<HTMLInputElement>(null);
  const pw = useRef<HTMLInputElement>(null);

  // al cambio tra accesso e registrazione il fuoco va al primo campo (non all'apertura: su smartphone
  // aprirebbe subito la tastiera)
  const opened = useRef(false);
  useEffect(() => {
    setError(false);
    if (!opened.current) {
      opened.current = true;
      return;
    }
    const id = setTimeout(() => first.current?.focus({ preventScroll: true }), 300);
    return () => clearTimeout(id);
  }, [mode]);

  const type = (set: (v: string) => void) => (v: string) => {
    set(v);
    setError(false);
    onTyping(v.length > 0);
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!email.trim() || !password || (mode === 'signup' && !name.trim())) return setError('missing');
    // solo il formato (nome@dominio.estensione): non si verifica né si invia nulla, è una demo
    if (!EMAIL.test(email.trim())) return setError('email');
    setPassword(''); // la password non lascia mai questo componente
    onSubmit({ email, context, name: mode === 'signup' ? name : undefined });
  };

  const signup = mode === 'signup';
  return (
    <form className="th-form" key="form" onSubmit={submit} noValidate aria-label={signup ? t.createTitle : t.signIn}>
      {signup && <p className="th-form-title">{t.createTitle}</p>}
      {signup && (
        <label className="th-field" key="name">
          <input ref={first} value={name} onChange={(e) => type(setName)(e.target.value)} placeholder=" " autoComplete="off" maxLength={MAX.name} disabled={busy} />
          <span>{t.name}</span>
        </label>
      )}
      <label className="th-field">
        <input
          ref={signup ? undefined : first}
          type="email"
          value={email}
          aria-invalid={error === 'email' || undefined}
          onChange={(e) => {
            type(setEmail)(e.target.value);
            if (!picked) setContext(suggestedContext(e.target.value));
          }}
          placeholder=" "
          autoComplete="off"
          inputMode="email"
          maxLength={MAX.email}
          enterKeyHint="next"
          autoCapitalize="none"
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !password) {
              e.preventDefault();
              pw.current?.focus();
            }
          }}
          disabled={busy}
        />
        <span>{t.email}</span>
      </label>
      <label className="th-field">
        <input ref={pw} enterKeyHint="go" type={showPw ? 'text' : 'password'} value={password} onChange={(e) => type(setPassword)(e.target.value)} placeholder=" " autoComplete="off" maxLength={MAX.password} disabled={busy} />
        <span>{t.password}</span>
        <button type="button" className="th-eye" aria-pressed={showPw} onClick={() => setShowPw(!showPw)}>
          {showPw ? t.hide : t.show}
        </button>
      </label>

      <fieldset className="th-ctx" disabled={busy}>
        <legend>{t.context}</legend>
        <div className="th-ctx-opts">
          {(['cliente', 'iv'] as DemoContext[]).map((c) => (
            <label key={c} className={context === c ? 'on' : ''}>
              <input
                type="radio"
                name="th-ctx"
                checked={context === c}
                onChange={() => {
                  setContext(c);
                  setPicked(true);
                }}
              />
              {c === 'cliente' ? t.client : t.iv}
            </label>
          ))}
        </div>
        <small>{t.contextNote}</small>
      </fieldset>

      <p className="th-error" role="alert" ref={errorRef}>
        {error === 'email' ? t.badEmail : error ? t.missing : ''}
      </p>

      <button type="submit" className="th-go" disabled={busy}>
        <span className="th-go-label">{signup ? t.createTitle : t.signIn}</span>
        <span className="th-go-core">{busy ? <ClaudiaMark size={20} working /> : <Arrow />}</span>
      </button>
      {onGuest && (
        <button type="button" className="th-guest" onClick={onGuest} disabled={busy}>
          <span>{t.guest}</span>
          <Arrow />
        </button>
      )}
      <button type="button" className="th-link th-switch" onClick={() => onMode(signup ? 'signin' : 'signup')} disabled={busy}>
        {signup ? t.haveAccount : t.create}
      </button>
    </form>
  );
}
