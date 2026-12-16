/**
 * Proposta B — accesso "a invito": un solo campo alla volta, nessun modulo da compilare.
 * Accesso simulato: il profilo deriva dall'account (vedi signIn), non da una scelta in pagina.
 */
import { useRef, useState, type FormEvent } from 'react';
import { CLAUDIA_FALLBACK_SRC } from '../../src/config/bundled';
import { Icon, LeafMark } from '../shared-ui/brand';
import { GUEST, signIn, type Session } from '../shared-ui/data';

const hello = () => {
  const h = new Date().getHours();
  return h < 13 ? 'Buongiorno.' : h < 18 ? 'Buon pomeriggio.' : 'Buonasera.';
};

export function AuraLogin({ onEnter, leaving }: { onEnter: (s: Session) => void; leaving: boolean }) {
  const [step, setStep] = useState<'email' | 'password'>('email');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const pwRef = useRef<HTMLInputElement>(null);
  const who = signIn(email);

  const next = (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (step === 'email') {
      if (!/.+@.+/.test(email)) return;
      setStep('password');
      setTimeout(() => pwRef.current?.focus(), 450);
      return;
    }
    if (!pw) return;
    setBusy(true);
    setTimeout(() => onEnter(who), 900);
  };
  const guest = () => {
    if (busy) return;
    setBusy(true);
    setTimeout(() => onEnter(GUEST), 500);
  };

  return (
    <div className={`al${leaving ? ' al--leave' : ''}`}>
      <div className="au-stars" aria-hidden />
      <header className="al-top">
        <span className="au-mark">
          <LeafMark size={20} /> Evergreen <em>Life</em>
        </span>
        <span className="au-ai">
          <span className="dot" /> Assistente virtuale · IA
        </span>
      </header>

      <main className="al-main">
        <div className="al-cameo" aria-hidden>
          <span className="al-cameo-ring" />
          <span className="al-cameo-ring al-cameo-ring--2" />
          <div className="al-cameo-in">
            <img src={CLAUDIA_FALLBACK_SRC} alt="" />
          </div>
        </div>

        <p className="al-kicker">CLAUD-IA · Aura</p>
        <h1 className="al-title" key={step}>
          {step === 'email' ? hello() : `Piacere${who.name ? `, ${who.name}` : ''}.`}
        </h1>
        <p className="al-sub" key={`s-${step}`}>
          {step === 'email' ? 'Con quale email entri?' : 'Inserisci la password per continuare.'}
        </p>

        <form className="au-login" onSubmit={next} aria-label="Accesso a CLAUD-IA">
          <div className={`al-field${step === 'password' ? ' al-field--pw' : ''}`}>
            {step === 'email' ? (
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nome@esempio.it" aria-label="Email" autoComplete="username" autoFocus />
            ) : (
              <>
                <button type="button" className="al-chip" onClick={() => setStep('email')} aria-label="Cambia email">
                  {email}
                </button>
                <input ref={pwRef} type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Password" aria-label="Password" autoComplete="current-password" />
              </>
            )}
            <button className="au-next" type="submit" aria-label={step === 'email' ? 'Continua' : 'Entra'} disabled={busy}>
              {busy ? <span className="spin" /> : <Icon name="arrow" size={20} />}
            </button>
          </div>
        </form>

        <button className="au-guest" onClick={guest} disabled={busy}>
          oppure entra come ospite
        </button>
      </main>

      <footer className="al-foot">Accesso simulato · nessun dato inviato · ciò che vedrai dipende dall’account · personaggio generato con IA</footer>
    </div>
  );
}
