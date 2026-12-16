/**
 * Accesso dimostrativo: nessun backend. Il profilo NON si sceglie: deriva dall'account simulato
 * (vedi signIn in shared-ui/data.ts). Nella versione reale credenziali e permessi li verifica il backend.
 */
import { useState, type FormEvent } from 'react';
import { CLAUDIA_FALLBACK_SRC } from '../../src/config/bundled';
import { Icon, LeafMark, OliveBranch, Wordmark } from '../shared-ui/brand';
import { GUEST, signIn, type Session } from '../shared-ui/data';

export function Login({ onEnter, leaving }: { onEnter: (s: Session) => void; leaving: boolean }) {
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPw, setShowPw] = useState(false);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    // simula la verifica: breve attesa, poi ingresso con qualsiasi credenziale
    setTimeout(() => onEnter(signIn(login)), 950);
  };
  const guest = () => {
    if (busy) return;
    setBusy(true);
    setTimeout(() => onEnter(GUEST), 500);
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
          <span style={{ ['--a' as string]: '-52deg' }}>Ascolta</span>
          <span style={{ ['--a' as string]: '-26deg' }}>Comprende</span>
          <span style={{ ['--a' as string]: '0deg' }}>Compone</span>
          <span style={{ ['--a' as string]: '26deg' }}>Accompagna</span>
          <span style={{ ['--a' as string]: '52deg' }}>Affida</span>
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
            L’assistente virtuale di Evergreen Life. Uno spazio che prende forma da quello che le chiedi.
          </p>

          <label className="fld">
            <input value={login} onChange={(e) => setLogin(e.target.value)} placeholder=" " autoComplete="username" />
            <span>Email</span>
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

          <button type="button" className="lg-guest" onClick={guest} disabled={busy}>
            Entra come ospite
          </button>

          <p className="lg-note">
            <Icon name="shield" size={14} /> Accesso simulato: nessun dato viene inviato. Ciò che vedrai dipende dall’account, non da una scelta in pagina.
          </p>
        </form>
      </main>

      <footer className="lg-foot">Assistente virtuale basato su IA · personaggio e video generati con intelligenza artificiale</footer>
    </div>
  );
}
