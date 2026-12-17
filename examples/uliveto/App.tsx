/**
 * CLAUD-IA — «L'Uliveto» (seconda proposta).
 * Di giorno, sulla terra: Claudia accoglie in un uliveto. Ogni ulivo è la casa di uno specialista virtuale;
 * quando la domanda lo richiede, il suo albero si accende e lui prende la parola.
 * Su telefono la stessa scena diventa una chiamata: Claudia in primo piano, sottotitoli, comandi in basso.
 * Tutto è dimostrativo: accesso simulato (nessuna credenziale salvata o inviata), risposte simulate, dati fittizi.
 */
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ClaudiaAvatar, useAvatarController, useAvatarEvent, type AvatarController } from '../../src/index';
import { CLAUDIA_FALLBACK_SRC, claudiaBundledConfig } from '../../src/config/bundled';
import { greeting } from '../shared-ui/brain';
import { PROFILE_LABEL, SPECIALISTS, type Session, type SpeakerId } from '../shared-ui/data';
import { useConversation, type Turn } from '../shared-ui/useConversation';
import { demoSession, suggestedContext, type DemoContext } from '../command-center/entrance/session';
import { Drift, GroveBack, GroveFront, OliveTree } from './Grove';

const TREES: { id: Exclude<SpeakerId, 'claudia'>; area: string; seed: number; flip?: boolean }[] = [
  { id: 'prodotti', area: 'Prodotti', seed: 11 },
  { id: 'crescita', area: 'Crescita', seed: 42, flip: true },
  { id: 'ordini', area: 'Ordini', seed: 73 },
];
const who = (id: SpeakerId) => (id === 'claudia' ? 'CLAUD-IA' : SPECIALISTS[id].name);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function App() {
  const avatar = useAvatarController(claudiaBundledConfig, { lazyStrategy: 'idle' });
  const [session, setSession] = useState<Session | null>(null);
  const [scene, setScene] = useState<Record<string, string | number>>({});
  const data = Object.fromEntries(Object.entries(scene).map(([k, v]) => [`data-${k}`, String(v)]));
  const speaker = String(scene.speaker ?? 'claudia');

  return (
    <div className="ul" {...data} data-view={session ? 'inside' : 'entrance'} onScroll={(e) => e.currentTarget.scrollTo(0, 0)}>
      <div className="ul-sky" aria-hidden />
      <div className="ul-sun" aria-hidden />
      <GroveBack />
      <div className="ul-mist" aria-hidden />
      {TREES.map((t) => (
        <div key={t.id} className={`ul-tree ul-tree--${t.id}${speaker === t.id ? ' on' : ''}`}>
          <OliveTree seed={t.seed} flip={t.flip} />
          <div className="ul-tag">
            <strong>{t.area}</strong>
            <span>
              {SPECIALISTS[t.id].name}
              <em> · {speaker === t.id ? 'sta parlando' : 'specialista virtuale'}</em>
            </span>
            <i className="ul-wave" aria-hidden><b /><b /><b /><b /><b /></i>
          </div>
        </div>
      ))}
      <div className="ul-figure">
        <ClaudiaAvatar controller={avatar} fallbackSrc={CLAUDIA_FALLBACK_SRC} style={{ width: '100%', height: '100%' }} />
      </div>
      <GroveFront />
      <Drift />
      <div className="ul-veil" aria-hidden />

      <header className="ul-top">
        <div className="ul-brand">
          <span>Evergreen Life</span>
          <strong>
            <Leaf /> CLAUD-IA
          </strong>
        </div>
      </header>

      {session ? (
        <Talk
          key={session.email}
          avatar={avatar}
          session={session}
          setScene={setScene}
          onExit={() => {
            avatar.reset();
            setSession(null);
          }}
        />
      ) : (
        <Welcome avatar={avatar} setScene={setScene} onEnter={setSession} />
      )}
      <p className="ul-foot">Ambiente dimostrativo · risposte simulate · dati fittizi · personaggi e video generati con IA</p>
    </div>
  );
}

function Leaf({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <g transform="rotate(32 16 16)">
        <path d="M16 3.5C22 9.5 22 22.5 16 28.5C10 22.5 10 9.5 16 3.5Z" fill="currentColor" />
        <path d="M16 9v15" stroke="#f3f2e4" strokeWidth="1.3" />
      </g>
    </svg>
  );
}
const Arrow = () => (
  <svg width="22" height="12" viewBox="0 0 26 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M1 6h23M19.5 1.5 24 6l-4.5 4.5" />
  </svg>
);

/* ───────────────────────── ingresso ───────────────────────── */

function Welcome({ avatar, setScene, onEnter }: { avatar: AvatarController; setScene: (s: Record<string, string | number>) => void; onEnter: (s: Session) => void }) {
  const [ready, setReady] = useState(avatar.isLoaded('greet') && avatar.isLoaded('idle'));
  const [open, setOpen] = useState(false); // telefono: prima la copertina, poi i campi
  const [signup, setSignup] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [context, setContext] = useState<DemoContext>('cliente');
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const pw = useRef<HTMLInputElement>(null);

  useAvatarEvent(avatar, 'ready', () => setReady(true));
  useEffect(() => {
    if (ready) return;
    const id = setInterval(() => avatar.isLoaded('greet') && avatar.isLoaded('idle') && setReady(true), 300);
    return () => clearInterval(id);
  }, [avatar, ready]);

  // Claudia arriva e saluta con la mano, a ogni caricamento
  useEffect(() => {
    if (!ready) return;
    let alive = true;
    (async () => {
      await sleep(250);
      if (!alive) return;
      const hello = avatar.setState('GREETING');
      await hello;
      if (alive && avatar.state === 'GREETING') void avatar.setState('IDLE');
    })();
    return () => {
      alive = false;
    };
  }, [ready, avatar]);

  useEffect(() => {
    setScene({ present: ready ? 1 : 0, open: open ? 1 : 0, speaker: 'claudia', busy: busy ? 1 : 0, leaving: 0 });
  }, [setScene, ready, open, busy]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!email.trim() || !password) return setError('Inserisci email e password: in questa demo va bene qualunque valore.');
    setError('');
    setBusy(true);
    (document.activeElement as HTMLElement | null)?.blur?.();
    const s = demoSession(email.trim(), context, signup ? name : undefined);
    setPassword(''); // la password non viene letta, salvata né inviata
    await sleep(450);
    onEnter(s);
  };

  return (
    <main className="ul-sheet ul-welcome">
      <section className="ul-say">
        <p className="ul-eyebrow">Evergreen Life · l’assistente virtuale</p>
        <h1>
          Piacere, sono <em>CLAUD-IA</em>.
        </h1>
        <p className="ul-sub">Ti aspetto nell’uliveto: da qui nasce tutto. Chiedimi quello che vuoi, e se serve ti presento chi ne sa di più.</p>
      </section>

      <button type="button" className="ul-btn ul-start" onClick={() => setOpen(true)}>
        <span>Accedi o registrati</span>
        <i><Arrow /></i>
      </button>

      <form className="ul-form" onSubmit={submit} noValidate aria-label={signup ? 'Crea un account' : 'Accedi'}>
        <p className="ul-form-title">{signup ? 'Crea il tuo account' : 'Accedi al tuo account'}</p>
        {signup && (
          <label className="ul-field">
            <span>Nome</span>
            <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" enterKeyHint="next" />
          </label>
        )}
        <label className="ul-field">
          <span>Email</span>
          <input
            type="email"
            inputMode="email"
            value={email}
            autoCapitalize="none"
            autoCorrect="off"
            autoComplete="off"
            enterKeyHint="next"
            onChange={(e) => {
              setEmail(e.target.value);
              if (!touched) setContext(suggestedContext(e.target.value));
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !password) {
                e.preventDefault();
                pw.current?.focus();
              }
            }}
          />
        </label>
        <label className="ul-field">
          <span>Password</span>
          <input ref={pw} type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="off" enterKeyHint="go" />
        </label>
        <div className="ul-ctx" role="radiogroup" aria-label="Contesto dimostrativo">
          {(['cliente', 'iv'] as const).map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={context === c}
              className={context === c ? 'on' : ''}
              onClick={() => {
                setContext(c);
                setTouched(true);
              }}
            >
              {c === 'cliente' ? 'Cliente' : 'Incaricato alle vendite'}
            </button>
          ))}
        </div>
        {error && <p className="ul-error" role="alert">{error}</p>}
        <button type="submit" className="ul-btn" disabled={busy}>
          <span>{busy ? 'Ti apro il cancello…' : signup ? 'Crea account ed entra' : 'Entra nell’uliveto'}</span>
          <i><Arrow /></i>
        </button>
        <div className="ul-links">
          <button type="button" onClick={() => setSignup(!signup)}>{signup ? 'Ho già un account' : 'Prima volta? Registrati'}</button>
          <button type="button" className="ul-back-link" onClick={() => setOpen(false)}>Indietro</button>
        </div>
        <p className="ul-demo">Demo: non usare credenziali reali. Nulla viene salvato o inviato.</p>
      </form>
      <p className="ul-ai">CLAUD-IA è un assistente virtuale basato su intelligenza artificiale.</p>
    </main>
  );
}

/* ───────────────────────── conversazione ───────────────────────── */

function Talk({ avatar, session, setScene, onExit }: { avatar: AvatarController; session: Session; setScene: (s: Record<string, string | number>) => void; onExit: () => void }) {
  const c = useConversation(avatar, session);
  const [input, setInput] = useState('');
  const [secs, setSecs] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const turn = c.current;
  const busy = c.phase !== 'idle' && c.phase !== 'done';

  useEffect(() => {
    setScene({ present: 1, open: 0, speaker: c.speaker, busy: busy ? 1 : 0, leaving: c.leaving ? 1 : 0 });
  }, [setScene, c.speaker, busy, c.leaving]);
  useEffect(() => {
    const id = setInterval(() => setSecs((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, []);
  // i sottotitoli seguono la voce
  useEffect(() => {
    box.current?.scrollTo({ top: box.current.scrollHeight });
  }, [turn?.chars, turn?.seg, turn?.phase]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    void c.ask(input);
    setInput('');
    if (window.matchMedia?.('(pointer: coarse)').matches) (document.activeElement as HTMLElement | null)?.blur?.();
  };
  const exit = () => void c.exit(onExit);
  const hello = greeting(session.name);
  const clock = `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`;
  const sp = c.speaker !== 'claudia' ? SPECIALISTS[c.speaker] : null;

  return (
    <main className={`ul-sheet ul-talk${c.leaving ? ' leaving' : ''}`} data-turn={turn ? 1 : 0}>
      <div className="ul-status">
        <span className="ul-live"><i /> In chiamata · {clock}</span>
        <span className="ul-badge" title="CLAUD-IA è un assistente virtuale basato su intelligenza artificiale">Assistente virtuale IA</span>
      </div>

      <div className="ul-tools" role="toolbar" aria-label="Controlli">
        <span className="ul-me">
          <b>{(session.name || 'O').charAt(0)}</b>
          <span>
            <strong>{session.name || 'Ospite'}</strong>
            <small>{PROFILE_LABEL[session.profile]}</small>
          </span>
        </span>
        <button className={`ul-tool${c.audio ? ' on' : ''}`} onClick={() => c.setAudio(!c.audio)} aria-pressed={c.audio} title="Voce sintetica generica">
          <Speaker on={c.audio} />
          <span>{c.audio ? 'Voce attiva' : 'Voce'}</span>
        </button>
        <button className="ul-tool" onClick={() => c.restart()} disabled={!c.turns.length} title="Nuova conversazione">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden><path d="M12 5v14M5 12h14" /></svg>
          <span>Nuova</span>
        </button>
        <button className="ul-tool ul-tool--end" onClick={exit} disabled={c.leaving} title="Esci">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 8l-4 4 4 4M6 12h10" /></svg>
          <span>Esci</span>
        </button>
      </div>

      {sp && (
        <div className={`ul-pip${c.phase === 'speaking' ? ' talk' : ''}`} role="status">
          <b>{sp.initial}</b>
          <span>
            <strong>{sp.name}</strong>
            <small>{sp.role}</small>
            <em>Specialista virtuale IA · personaggio in progettazione</em>
          </span>
        </div>
      )}

      <h1 className="ul-hello" aria-label={hello}>
        {c.welcome || hello}
      </h1>
      <form className={`ul-cmd${busy ? ' busy' : ''}`} onSubmit={submit}>
        <Leaf size={20} />
        <input
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            c.typing(e.target.value);
          }}
          placeholder="Scrivi a CLAUD-IA…"
          aria-label="Scrivi la tua richiesta a CLAUD-IA"
          enterKeyHint="send"
          autoComplete="off"
          disabled={c.leaving}
        />
        <button type="submit" aria-label="Invia" disabled={!input.trim() || c.leaving}>
          <Arrow />
        </button>
      </form>

      <div className="ul-answers" ref={box} aria-live="polite">
        {!c.ready && <p className="ul-note">CLAUD-IA sta arrivando…</p>}
        {turn && <Voices turn={turn} />}
      </div>
    </main>
  );
}

function Voices({ turn }: { turn: Turn }) {
  const segs = turn.reply.segments.slice(0, turn.seg + 1);
  const next = turn.reply.segments[turn.seg + 1];
  return (
    <article className="ul-turn" key={turn.id}>
      <p className="ul-q">
        <span>Tu</span> {turn.q}
      </p>
      {turn.phase === 'thinking' ? (
        <p className="ul-note" role="status">
          {turn.reply.uncertain ? 'Cerco un’informazione verificata' : 'Ci penso un attimo'}
          <i className="ul-dots" aria-hidden><b /><b /><b /></i>
        </p>
      ) : (
        segs.map((s, k) => {
          const current = k === turn.seg && turn.phase !== 'done';
          return (
            <p key={k} className={`ul-a${s.by !== 'claudia' ? ' ul-a--sp' : ''}`}>
              <span>{who(s.by)}</span>
              {current ? s.text.slice(0, turn.chars) : s.text}
            </p>
          );
        })
      )}
      {turn.phase === 'handoff' && next && (
        <p className="ul-note" role="status">{next.by !== 'claudia' ? `Ti passo ${who(next.by)}, dal suo ulivo…` : 'CLAUD-IA riprende la parola…'}</p>
      )}
    </article>
  );
}

function Speaker({ on }: { on: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M4 10v4h3l5 4V6L7 10H4Z" />
      {on ? <path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11" /> : <path d="m16 9.5 5 5M21 9.5l-5 5" />}
    </svg>
  );
}
