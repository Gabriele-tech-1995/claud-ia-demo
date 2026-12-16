/**
 * La scelta dell'utente e l'autenticazione dimostrativa.
 * Solo interfaccia: i valori dei campi restano nello stato di questo componente e non vengono inviati né salvati.
 */
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ClaudiaMark } from './Mark';
import type { Strings } from './locales';
import { suggestedContext, type DemoContext } from './session';

export type AuthMode = 'choice' | 'signin' | 'signup';
export interface Credentials {
  email: string;
  context: DemoContext;
  name?: string;
}

const Arrow = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M4 12h15M13 6l6 6-6 6" />
  </svg>
);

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
  onGuest: () => void;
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
  const [error, setError] = useState(false);
  const first = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (mode === 'choice') return;
    setError(false);
    const id = setTimeout(() => first.current?.focus({ preventScroll: true }), 520);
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
    if (!email.trim() || !password || (mode === 'signup' && !name.trim())) return setError(true);
    setPassword(''); // la password non lascia mai questo componente
    onSubmit({ email, context, name: mode === 'signup' ? name : undefined });
  };

  if (mode === 'choice')
    return (
      <div className="th-choice" key="choice">
        <button className="th-opt th-opt--main" onClick={() => onMode('signin')} disabled={busy}>
          <span>
            <strong>{t.signIn}</strong>
            <small>{t.signInHint}</small>
          </span>
          <Arrow />
        </button>
        <button className="th-opt" onClick={onGuest} disabled={busy}>
          <span>
            <strong>{t.guest}</strong>
            <small>{t.guestHint}</small>
          </span>
          {busy ? <ClaudiaMark size={22} working /> : <Arrow />}
        </button>
      </div>
    );

  const signup = mode === 'signup';
  return (
    <form className="th-form" key="form" onSubmit={submit} noValidate aria-label={signup ? t.createTitle : t.signIn}>
      <p className="th-form-title">{signup ? t.createTitle : t.signIn}</p>
      {signup && (
        <label className="th-field" key="name">
          <input ref={first} value={name} onChange={(e) => type(setName)(e.target.value)} placeholder=" " autoComplete="off" disabled={busy} />
          <span>{t.name}</span>
        </label>
      )}
      <label className="th-field">
        <input
          ref={signup ? undefined : first}
          type="email"
          value={email}
          onChange={(e) => {
            type(setEmail)(e.target.value);
            if (!picked) setContext(suggestedContext(e.target.value));
          }}
          placeholder=" "
          autoComplete="off"
          inputMode="email"
          disabled={busy}
        />
        <span>{t.email}</span>
      </label>
      <label className="th-field">
        <input type={showPw ? 'text' : 'password'} value={password} onChange={(e) => type(setPassword)(e.target.value)} placeholder=" " autoComplete="off" disabled={busy} />
        <span>{t.password}</span>
        <button type="button" className="th-eye" onClick={() => setShowPw(!showPw)}>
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

      <p className="th-error" role="alert">
        {error ? t.missing : ''}
      </p>

      <div className="th-form-foot">
        <button type="submit" className="th-go" disabled={busy}>
          {busy ? <ClaudiaMark size={22} working /> : null}
          {t.enter}
        </button>
        <button type="button" className="th-link" onClick={() => onMode('choice')} disabled={busy}>
          {t.back}
        </button>
      </div>
      <button type="button" className="th-link th-switch" onClick={() => onMode(signup ? 'signin' : 'signup')} disabled={busy}>
        {signup ? t.haveAccount : t.create}
      </button>
    </form>
  );
}
