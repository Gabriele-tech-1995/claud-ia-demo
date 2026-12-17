/**
 * CLAUD-IA Roots — «Tutto nasce da una foglia» (seconda proposta).
 * Un'unica fotografia (uliveto, banco in pietra) vive in una "finestra" che cambia forma: grande all'ingresso,
 * arco accanto al testo all'interno, piccolo ritratto quando la pagina si ricompone intorno a una risposta.
 * Claudia sta dietro il banco: la stessa fotografia, ritagliata dal bordo del banco in giù, le passa davanti.
 * Tutto è dimostrativo: accesso simulato (nessuna credenziale salvata o inviata), risposte simulate, dati fittizi.
 */
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ClaudiaAvatar, useAvatarController, useAvatarEvent, type AvatarController } from '../../src/index';
import { CLAUDIA_FALLBACK_SRC, claudiaBundledConfig } from '../../src/config/bundled';
import { LANGS, useLocale, type Lang } from '../command-center/entrance/locales';
import { demoSession, guestSession, suggestedContext, type DemoContext } from '../command-center/entrance/session';
import { PROFILE_LABEL, SPECIALISTS, type Session, type SpeakerId } from '../shared-ui/data';
import { useConversation, type Turn } from '../shared-ui/useConversation';
import { isRich, kindOf, rootsRespond } from './answers';
import { Composition, Spoken } from './Compose';
import { rich, TEXT, type Strings } from './strings';
import uliveto from './assets/uliveto.jpg';
import ramo from './assets/ramo.webp';
import olife from './assets/olife.webp';

type Attrs = Record<string, string | number>;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const calm = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const speakerName = (id: SpeakerId) => (id === 'claudia' ? 'CLAUD-IA' : SPECIALISTS[id].name);

export function App() {
  const avatar = useAvatarController(claudiaBundledConfig, { lazyStrategy: 'idle' });
  const { lang, setLang } = useLocale();
  const t = TEXT[lang];
  const [session, setSession] = useState<Session | null>(null);
  const [attrs, setAttrs] = useState<Attrs>({});
  const [intro, setIntro] = useState(!calm());
  const setScene = useCallback((next: Attrs) => setAttrs((now) => ({ ...now, ...next })), []);

  // sequenza d'apertura: breve, e si può saltare con un tocco o un tasto
  useEffect(() => {
    if (!intro) return;
    const end = () => setIntro(false);
    const id = setTimeout(end, 2600);
    window.addEventListener('pointerdown', end, { once: true });
    window.addEventListener('keydown', end, { once: true });
    return () => {
      clearTimeout(id);
      window.removeEventListener('pointerdown', end);
      window.removeEventListener('keydown', end);
    };
  }, [intro]);

  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (calm()) return;
    let raf = 0;
    const move = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        root.current?.style.setProperty('--mx', ((e.clientX / window.innerWidth) * 2 - 1).toFixed(3));
        root.current?.style.setProperty('--my', ((e.clientY / window.innerHeight) * 2 - 1).toFixed(3));
      });
    };
    window.addEventListener('pointermove', move);
    return () => {
      window.removeEventListener('pointermove', move);
      cancelAnimationFrame(raf);
    };
  }, []);

  const data = Object.fromEntries(Object.entries(attrs).map(([k, v]) => [`data-${k}`, String(v)]));
  return (
    <div ref={root} className="rt" {...data} data-view={session ? 'inside' : 'entrance'} data-intro={intro ? 1 : 0} onScroll={(e) => e.currentTarget.scrollTo(0, 0)}>
      <div className="rt-wall" aria-hidden />
      <img className="rt-branch-shadow" src={ramo} alt="" aria-hidden />

      <div className="rt-window" aria-hidden>
        <div className="rt-stage">
          <img className="rt-photo rt-photo--back" src={uliveto} alt="" />
          <div className="rt-rays" />
          <div className="rt-glow" />
          <div className="rt-medal" key={String(attrs.speaker)}>
            <b>{attrs.speaker && attrs.speaker !== 'claudia' ? SPECIALISTS[attrs.speaker as Exclude<SpeakerId, 'claudia'>].initial : ''}</b>
          </div>
          <div className="rt-figure">
            <ClaudiaAvatar controller={avatar} fallbackSrc={CLAUDIA_FALLBACK_SRC} style={{ width: '100%', height: '100%' }} />
          </div>
          <img className="rt-photo rt-photo--front" src={uliveto} alt="" />
          <div className="rt-cast" />
          <div className="rt-bottle">
            <i />
            <img src={olife} alt="" />
          </div>
          <div className="rt-hero">
            <i />
            <img src={olife} alt="" />
          </div>
          <div className="rt-sun" />
        </div>
        <div className="rt-air">
          {Array.from({ length: 9 }, (_, k) => (
            <i key={k} style={{ ['--k' as string]: k }} />
          ))}
        </div>
        <div className="rt-haze" />
      </div>
      <img className="rt-branch" src={ramo} alt="" aria-hidden />
      <div className="rt-flash" aria-hidden />

      <header className="rt-mast">
        <span className="rt-mast-co">Evergreen Life</span>
        <span className="rt-mast-ia">
          <Leaf /> <span>CLAUD-IA</span>
        </span>
      </header>

      {session ? (
        <Inside
          key={session.email || 'guest'}
          avatar={avatar}
          session={session}
          setScene={setScene}
          t={t}
          lang={lang}
          setLang={setLang}
          onExit={() => {
            avatar.reset();
            setSession(null);
          }}
        />
      ) : (
        <Login avatar={avatar} setScene={setScene} t={t} lang={lang} setLang={setLang} onEnter={setSession} />
      )}
      {intro && (
        <button className="rt-skip" onClick={() => setIntro(false)}>
          {t.skip}
        </button>
      )}
    </div>
  );
}

export function Leaf({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <path d="M5.5 27C6 15 13 6.5 27 5c-.6 13-8 20.500-21.500 22Z" fill="currentColor" />
      <path d="M7 25.500C12 19 17.500 13 24.500 8" stroke="#f3ecdd" strokeWidth="1.3" strokeLinecap="round" fill="none" />
    </svg>
  );
}
const Arrow = () => (
  <svg width="20" height="12" viewBox="0 0 26 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M1 6h23M19.5 1.5 24 6l-4.5 4.5" />
  </svg>
);
function Title({ text }: { text: string }) {
  return (
    <>
      {rich(text).map((p, i) => (typeof p === 'string' ? <span key={i}>{p}</span> : <em key={i}>{p.em}</em>))}
    </>
  );
}

/** le dieci lingue lungo una nervatura: sempre tutte visibili, anche su telefono */
export function LangVein({ lang, setLang, label }: { lang: Lang; setLang: (l: Lang) => void; label: string }) {
  return (
    <nav className="rt-langs" aria-label={label}>
      {LANGS.map((l) => (
        <button key={l.code} lang={l.code} className={l.code === lang ? 'on' : ''} aria-pressed={l.code === lang} title={l.name} onClick={() => setLang(l.code)}>
          {l.code.toUpperCase()}
        </button>
      ))}
    </nav>
  );
}

/* ───────────────────────── l'incontro: accesso ───────────────────────── */

function Login({ avatar, setScene, t, lang, setLang, onEnter }: { avatar: AvatarController; setScene: (a: Attrs) => void; t: Strings; lang: Lang; setLang: (l: Lang) => void; onEnter: (s: Session) => void }) {
  const [ready, setReady] = useState(avatar.isLoaded('greet') && avatar.isLoaded('idle'));
  const [open, setOpen] = useState(false); // telefono: prima la copertina, poi i campi
  const [signup, setSignup] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [see, setSee] = useState(false);
  const [context, setContext] = useState<DemoContext>('cliente');
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const pw = useRef<HTMLInputElement>(null);

  useAvatarEvent(avatar, 'ready', () => setReady(true));
  useEffect(() => {
    if (ready) return;
    const id = setInterval(() => avatar.isLoaded('greet') && avatar.isLoaded('idle') && setReady(true), 300);
    return () => clearInterval(id);
  }, [avatar, ready]);

  // Claudia emerge da dietro il banco e saluta: è sempre il suo primo gesto
  useEffect(() => {
    if (!ready) return;
    let alive = true;
    (async () => {
      await sleep(calm() ? 0 : 700);
      if (!alive) return;
      setScene({ present: 1 });
      await sleep(calm() ? 0 : 350);
      if (!alive) return;
      await avatar.setState('GREETING');
      if (alive && avatar.state === 'GREETING') void avatar.setState('IDLE');
    })();
    return () => {
      alive = false;
    };
  }, [ready, avatar, setScene]);

  useEffect(() => {
    setScene({ open: open ? 1 : 0, mode: 'rest', speaker: 'claudia', leaving: 0, passing: busy ? 1 : 0 });
  }, [setScene, open, busy]);

  const go = async (s: Session) => {
    if (busy) return;
    setBusy(true);
    (document.activeElement as HTMLElement | null)?.blur?.();
    setPassword(''); // la password non viene letta, salvata né inviata
    await sleep(calm() ? 0 : 520);
    onEnter(s);
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return setError(true);
    setError(false);
    void go(demoSession(email.trim(), context, signup ? name : undefined));
  };

  return (
    <main className="rt-login">
      <LangVein lang={lang} setLang={setLang} label={t.language} />
      <section className="rt-say">
        <p className="rt-eyebrow">{t.eyebrow}</p>
        <h1>
          <Title text={t.title} />
        </h1>
        <p className="rt-sub">{t.sub}</p>
      </section>

      <div className="rt-cover">
        <button type="button" className="rt-btn" onClick={() => setOpen(true)}>
          {t.start} <Arrow />
        </button>
        <button type="button" className="rt-btn rt-btn--ghost" onClick={() => void go(guestSession())}>
          {t.guest}
        </button>
      </div>

      <form className="rt-form" onSubmit={submit} noValidate>
        {signup && (
          <label className="rt-field">
            <span>{t.name}</span>
            <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" enterKeyHint="next" />
          </label>
        )}
        <label className="rt-field">
          <span>{t.email}</span>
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
        <label className="rt-field rt-field--pw">
          <span>{t.password}</span>
          <input ref={pw} type={see ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="off" autoCapitalize="none" enterKeyHint="go" />
          <button type="button" className="rt-see" onClick={() => setSee(!see)} aria-pressed={see}>
            {see ? t.hide : t.show}
          </button>
        </label>
        <div className="rt-ctx" role="radiogroup">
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
              {c === 'cliente' ? t.client : t.iv}
            </button>
          ))}
        </div>
        {error && (
          <p className="rt-error" role="alert">
            {t.missing}
          </p>
        )}
        <button type="submit" className="rt-btn" disabled={busy}>
          {signup ? t.createEnter : t.enter} <Arrow />
        </button>
        <button type="button" className="rt-btn rt-btn--ghost rt-guest" onClick={() => void go(guestSession())} disabled={busy}>
          {t.guest}
        </button>
        <p className="rt-switch">
          {signup ? t.have : t.first}{' '}
          <button type="button" onClick={() => setSignup(!signup)}>
            {signup ? t.enter : t.create}
          </button>
          <button type="button" className="rt-backlink" onClick={() => setOpen(false)}>
            {t.back}
          </button>
        </p>
        <p className="rt-demo">{t.demo}</p>
      </form>
      <p className="rt-ai">{t.ai}</p>
    </main>
  );
}

/* ───────────────────────── l'interno: la domanda crea la pagina ───────────────────────── */

function Inside({ avatar, session, setScene, t, lang, setLang, onExit }: { avatar: AvatarController; session: Session; setScene: (a: Attrs) => void; t: Strings; lang: Lang; setLang: (l: Lang) => void; onExit: () => void }) {
  const c = useConversation(avatar, session, rootsRespond);
  const [input, setInput] = useState('');
  const [menu, setMenu] = useState<null | 'lang' | 'history' | 'account'>(null);
  const [viewId, setViewId] = useState<number | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const [up, setUp] = useState(false); // telefono: il foglio della risposta è aperto a tutta altezza

  const viewing = viewId !== null ? c.turns.find((x) => x.id === viewId) ?? null : null;
  const shown: Turn | null = viewing ?? c.current;
  const live = !viewing;
  const busy = c.phase !== 'idle' && c.phase !== 'done';
  const kind = shown ? kindOf(shown.reply, session.profile) : null;
  // la pagina si ricompone quando la risposta ha qualcosa da mostrare, non solo da dire
  const mode = !shown ? 'rest' : kind && isRich(kind) ? 'answer' : 'talk';
  const speaker: SpeakerId = live ? c.speaker : 'claudia';

  useEffect(() => {
    setScene({ present: 1, open: 0, passing: 0, mode, speaker, kind: kind ?? '', phase: live ? c.phase : 'done', up: up ? 1 : 0, busy: busy ? 1 : 0, leaving: c.leaving ? 1 : 0 });
  }, [setScene, mode, speaker, kind, live, c.phase, up, busy, c.leaving]);

  // ogni nuova risposta si legge dall'inizio
  const flow = useRef<HTMLDivElement>(null);
  useEffect(() => {
    flow.current?.scrollTo(0, 0);
  }, [shown?.id]);

  const ask = (q: string) => {
    if (!q.trim()) return;
    setViewId(null);
    setMenu(null);
    setUp(false);
    void c.ask(q);
    setInput('');
    if (window.matchMedia?.('(pointer: coarse)').matches) (document.activeElement as HTMLElement | null)?.blur?.();
  };
  const h = new Date().getHours();
  const hello = `${t.greet[h < 13 ? 0 : h < 18 ? 1 : 2]}${session.name ? `, ${session.name}` : ''}.`;
  const sp = speaker !== 'claudia' ? SPECIALISTS[speaker] : null;
  const state = !shown || !live ? '' : shown.phase === 'thinking' ? (shown.reply.uncertain ? 'cerca un’informazione verificata…' : 'sta componendo la pagina…') : shown.phase === 'handoff' ? 'passa la parola…' : shown.phase === 'speaking' ? 'sta parlando' : '';

  return (
    <main className={`rt-inside${c.leaving ? ' leaving' : ''}`} data-kind={kind ?? ''}>
      <div className="rt-tools" role="toolbar">
        <button className={`rt-tool${menu === 'lang' ? ' on' : ''}`} onClick={() => setMenu(menu === 'lang' ? null : 'lang')} aria-expanded={menu === 'lang'} aria-label={t.language}>
          {lang.toUpperCase()}
        </button>
        <button className={`rt-tool${menu === 'history' ? ' on' : ''}`} onClick={() => setMenu(menu === 'history' ? null : 'history')} aria-expanded={menu === 'history'}>
          <Ico d="M12 7v5l3 2M4.500 12a7.500 7.500 0 1 0 2.300-5.400M4 5v3.500h3.500" />
          <span>{t.history}</span>
        </button>
        <button
          className="rt-tool"
          disabled={!c.turns.length}
          onClick={() => {
            setViewId(null);
            setMenu(null);
            c.restart();
          }}
        >
          <Ico d="M12 5v14M5 12h14" />
          <span>{t.fresh}</span>
        </button>
        <button className={`rt-tool rt-tool--me${menu === 'account' ? ' on' : ''}`} onClick={() => setMenu(menu === 'account' ? null : 'account')} aria-expanded={menu === 'account'} aria-label="Account">
          <b>{(session.name || t.guestName).charAt(0)}</b>
        </button>
      </div>

      {menu === 'lang' && (
        <div className="rt-pop rt-pop--lang">
          <LangVein lang={lang} setLang={setLang} label={t.language} />
          {lang !== 'it' && <p>{t.itOnly}</p>}
        </div>
      )}
      {menu === 'account' && (
        <div className="rt-pop rt-pop--me">
          <strong>{session.name || t.guestName}</strong>
          <span>{session.email || 'Accesso come ospite'}</span>
          <em>{PROFILE_LABEL[session.profile]} · profilo dimostrativo</em>
          <label>
            <input type="checkbox" checked={c.audio} onChange={(e) => c.setAudio(e.target.checked)} /> {t.voice} (generica, non è la voce di Claudia)
          </label>
          <button
            className="rt-out"
            onClick={() => {
              setMenu(null);
              void c.exit(onExit);
            }}
          >
            {t.logout}
          </button>
        </div>
      )}
      {menu === 'history' && (
        <aside className="rt-pop rt-pop--history" aria-label={t.history}>
          <h2>{t.history}</h2>
          {c.turns.length === 0 ? (
            <p>{t.noHistory}</p>
          ) : (
            <ol>
              {c.turns.map((x) => (
                <li key={x.id}>
                  <button
                    className={shown?.id === x.id ? 'on' : ''}
                    onClick={() => {
                      setViewId(x.id === c.current?.id ? null : x.id);
                      setMenu(null);
                    }}
                  >
                    {x.q}
                    <small>{x.reply.topic.join(', ') || 'Conversazione'}</small>
                  </button>
                </li>
              ))}
            </ol>
          )}
          <p className="rt-pop-note">La cronologia resta solo in questa finestra.</p>
        </aside>
      )}

      {/* chi sta parlando: Claudia, oppure lo specialista che lei ha presentato */}
      <div className="rt-voice" role="status">
        <span className="rt-who">
          <strong>{sp ? sp.name : 'CLAUD-IA'}</strong>
          <small>{sp ? sp.role : 'Assistente virtuale IA'}</small>
          {sp && <small>Personaggio in progettazione</small>}
          {state && <em>{state}</em>}
        </span>
      </div>

      <h1 className="rt-hello">
        {hello} <span>{t.ask}</span>
      </h1>

      <form
        className={`rt-ask${busy ? ' busy' : ''}`}
        onSubmit={(e) => {
          e.preventDefault();
          ask(input);
        }}
      >
        <input
          ref={field}
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            c.typing(e.target.value);
          }}
          placeholder={t.placeholder}
          aria-label={t.placeholder}
          enterKeyHint="send"
          autoComplete="off"
          disabled={c.leaving}
        />
        <button type="submit" aria-label={t.send} disabled={!input.trim() || c.leaving}>
          <Arrow />
        </button>
      </form>
      <p className="rt-hint">{lang === 'it' ? t.hint : `${t.hint} ${t.itOnly}`}</p>

      <div className="rt-flow" ref={flow}>
        {shown && (
          <button className="rt-grip" onClick={() => setUp(!up)} aria-expanded={up} aria-label={up ? 'Riduci la risposta' : 'Apri la risposta a tutta altezza'}>
            <i />
          </button>
        )}
        {shown && (
          <>
            {viewing && (
              <button className="rt-return" onClick={() => setViewId(null)}>
                ← Torna alla conversazione in corso
              </button>
            )}
            <Composition turn={shown} live={live} kind={kind!} session={session} ask={ask} bottle={olife} branch={ramo} photo={uliveto} />
          </>
        )}
        <p className="rt-foot">Ambiente dimostrativo: risposte simulate, dati fittizi. Personaggi e scenografia generati con IA; la confezione OLife è una fotografia del prodotto.</p>
      </div>
      {shown && <Spoken turn={shown} live={live} name={speakerName} />}
      {!c.ready && <p className="rt-loading">CLAUD-IA sta arrivando…</p>}
    </main>
  );
}

function Ico({ d }: { d: string }): ReactNode {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}
