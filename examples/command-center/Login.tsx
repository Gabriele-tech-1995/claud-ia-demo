/** Accesso dimostrativo: nessun backend, qualsiasi credenziale apre il Command Center. */
import { useState, type FormEvent } from 'react';
import { CLAUDIA_FALLBACK_SRC } from '../../src/config/bundled';
import { Icon, LeafMark, OliveBranch, Wordmark } from './brand';
import { PROFILES, nameFromLogin, type Profile, type Session } from './data';

export function Login({ onEnter, leaving }: { onEnter: (s: Session) => void; leaving: boolean }) {
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [profile, setProfile] = useState<Profile>('cliente');
  const [busy, setBusy] = useState(false);
  const [showPw, setShowPw] = useState(false);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    // simula la verifica: breve attesa, poi ingresso con qualsiasi credenziale
    setTimeout(() => onEnter({ name: nameFromLogin(login, profile), profile }), 950);
  };

  return (
    <div className={`lg${leaving ? ' lg--leave' : ''}`}>
      <div className="lg-grain" aria-hidden />
      <OliveBranch className="lg-branch" />
      <div className="lg-halo" aria-hidden />

      <header className="lg-top">
        <Wordmark />
        <span className="lg-private">
          <span className="dot" /> Demo privata
        </span>
      </header>

      <section className="lg-visual" aria-hidden>
        <div className="lg-arch">
          <div className="lg-arch-light" />
          <img src={CLAUDIA_FALLBACK_SRC} alt="" className="lg-figure" />
          <div className="lg-arch-floor" />
        </div>
        <div className="lg-orbit">
          <span style={{ ['--a' as string]: '-52deg' }}>Prodotti</span>
          <span style={{ ['--a' as string]: '-26deg' }}>Ingredienti</span>
          <span style={{ ['--a' as string]: '0deg' }}>Ordini</span>
          <span style={{ ['--a' as string]: '26deg' }}>Spedizioni</span>
          <span style={{ ['--a' as string]: '52deg' }}>Assistenza</span>
        </div>
      </section>

      <main className="lg-panel">
        <form className="lg-card" onSubmit={submit} aria-label="Accesso a CLAUD-IA">
          <div className="lg-kicker">
            <LeafMark size={14} /> Command Center
          </div>
          <h1>
            CLAUD<span>-</span>IA
          </h1>
          <p className="lg-intro">
            L’assistente virtuale di Evergreen Life. Prodotti, ordini e assistenza in un unico spazio intelligente.
          </p>

          <label className="fld">
            <input value={login} onChange={(e) => setLogin(e.target.value)} placeholder=" " autoComplete="username" />
            <span>Email o nome utente</span>
          </label>
          <label className="fld">
            <input
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder=" "
              type={showPw ? 'text' : 'password'}
              autoComplete="current-password"
            />
            <span>Password</span>
            <button type="button" className="fld-eye" onClick={() => setShowPw(!showPw)} aria-label={showPw ? 'Nascondi password' : 'Mostra password'}>
              {showPw ? 'Nascondi' : 'Mostra'}
            </button>
          </label>

          <fieldset className="lg-profile">
            <legend>Entra come</legend>
            <div className="seg" role="radiogroup">
              {PROFILES.map((p) => (
                <button
                  type="button"
                  key={p.id}
                  role="radio"
                  aria-checked={profile === p.id}
                  className={profile === p.id ? 'on' : ''}
                  onClick={() => setProfile(p.id)}
                >
                  <strong>{p.label}</strong>
                  <small>{p.hint}</small>
                </button>
              ))}
              <span className="seg-thumb" style={{ ['--i' as string]: PROFILES.findIndex((p) => p.id === profile) }} />
            </div>
          </fieldset>

          <button className={`lg-go${busy ? ' busy' : ''}`} type="submit" disabled={busy}>
            {busy ? (
              <>
                <span className="spin" /> Accesso in corso…
              </>
            ) : (
              <>
                Accedi <Icon name="arrow" size={18} />
              </>
            )}
          </button>

          <p className="lg-note">
            <Icon name="shield" size={14} /> Ambiente dimostrativo: qualsiasi credenziale è accettata, nessun dato viene inviato.
          </p>
        </form>
      </main>

      <footer className="lg-foot">Assistente virtuale basato su IA · personaggio e video generati con intelligenza artificiale</footer>
    </div>
  );
}
