/**
 * CLAUD-IA, la vista dopo l'accesso (Roots).
 * La scena (uliveto, banco, Claudia nel suo riposo) resta dietro; qui ci sono solo il saluto, la casella per scrivere
 * e i comandi in alto.
 *
 * LA CHAT NON È ANCORA COLLEGATA. CLAUD-IA risponde solo al saluto («ciao»); a ogni altro messaggio compare l'avviso
 * che la chat non è ancora attiva. Nessuna scheda, nessuna reazione di Claudia. La cronologia resta solo in questa finestra. Il collegamento al servizio reale (e la scelta delle animazioni di
 * Claudia in base alla conversazione: CLAUDIA_CUE_RULES / useAvatarCues, vedi docs/CONSEGNE.md §2b) passa da
 * `onSend`.
 */
import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { Session as S } from './data';
import { useAvatarEvent, type AvatarController } from '../../../src/index';
import { Icon } from './brand';
import { LANGUAGES, PROFILE_LABEL, type Session } from './data';
import { ClaudiaMark } from '../entrance/Mark';
import type { Hello } from '../greeting';
import type { Regia } from '../direction/Regia';
// versione in negativo del marchio fornito dal committente (stessi tracciati, solo i colori: avorio e verde chiaro)
import logo from '../assets/marchio/logo-negativo.svg';

/** l'unica domanda a cui CLAUD-IA risponde, per ora: il saluto */
const isHello = (q: string) => /^\s*ciao\b/i.test(q);
const helloReply = (s: S) =>
  `Ciao${s.name ? ` ${s.name}` : ''}, sono l’assistente virtuale di Evergreen Life.`;

interface Turn {
  id: number;
  q: string;
  /** la risposta di CLAUD-IA, solo al saluto */
  a: string | null;
}

/** la risposta compare parola per parola, in dissolvenza (rileggendola dalla cronologia è già tutta lì) */
function Reveal({ text, live }: { text: string; live: boolean }) {
  if (!live) return <>{text}</>;
  return (
    <>
      {text.split(/(\s+)/).map((w, i) =>
        /^\s+$/.test(w) ? w : (
          <span key={i} className="word" style={{ animationDelay: `${0.25 + i * 0.022}s` }}>
            {w}
          </span>
        ),
      )}
    </>
  );
}

/** il tempo della dissolvenza all'uscita (chat.css, .cc--leave) */
const LEAVE_MS = 900;

export function Chat({
  avatar,
  session,
  hello: h,
  setScene,
  onExit,
  onSend,
  regia,
}: {
  avatar: AvatarController;
  session: Session;
  /** il saluto dell'ora: la parte prima del nome e la chiusura («Buonasera» + «.») */
  hello: Hello;
  /** stato della vista → attributi data-* sulla radice del mondo */
  setScene: (attrs: Record<string, string | number>) => void;
  onExit: () => void;
  /** qui si collegherà la chat reale: riceve il testo inviato */
  onSend?: (text: string) => void;
  /** la regia di Claudia: accesso, ascolto, risposta, avviso (direction/Regia.ts) */
  regia?: Regia | null;
}) {
  const [input, setInput] = useState('');
  const [turns, setTurns] = useState<Turn[]>([]);
  const [viewId, setViewId] = useState<number | null>(null);
  const [menu, setMenu] = useState<null | 'account' | 'lang' | 'history'>(null);
  const [leaving, setLeaving] = useState(false);
  const [writing, setWriting] = useState(false);
  const [ready, setReady] = useState(avatar.isLoaded('riposo'));
  const [progress, setProgress] = useState(0);

  useAvatarEvent(avatar, 'progress', (e) => setProgress(e.loaded / Math.max(1, e.total)));
  useAvatarEvent(avatar, 'ready', () => setReady(true));
  useEffect(() => {
    if (ready) return;
    const t = setInterval(() => avatar.isLoaded('riposo') && setReady(true), 400);
    return () => clearInterval(t);
  }, [avatar, ready]);

  // all'accesso: Claudia saluta (o sorride, se ha appena salutato all'arrivo) appena il gesto in corso finisce.
  // Senza regia resta nel suo riposo: se si entra mentre sta ancora salutando, finisce il gesto e torna a riposo.
  const welcomed = useRef(false);
  useEffect(() => {
    if (!ready) return;
    if (regia) {
      if (!welcomed.current) (welcomed.current = true), void regia.accesso();
      return;
    }
    if (avatar.state === 'IDLE') return;
    const id = setTimeout(() => avatar.state !== 'IDLE' && void avatar.setState('IDLE'), 2500);
    return () => clearTimeout(id);
  }, [avatar, ready, regia]);
  // l'avviso «chat non ancora attiva» è accompagnato dall'animazione di scuse una sola volta per accesso
  const excused = useRef(false);

  useEffect(() => {
    setScene({ crossing: 0, kb: 0, inside: 1, leaving: leaving ? 1 : 0 });
  }, [setScene, leaving]);
  useEffect(() => () => setScene({ leaving: 0 }), [setScene]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text) return;
    setMenu(null);
    setViewId(null);
    const hello = isHello(text);
    setTurns((all) => [...all, { id: all.length + 1, q: text, a: hello ? helloReply(session) : null }]);
    setInput('');
    onSend?.(text);
    // la risposta di CLAUD-IA (si presenta): gesto di spiegazione. L'avviso: le scuse, una volta sola
    if (hello) void regia?.risposta();
    else if (!excused.current) (excused.current = true), void regia?.errore();
    // su schermi tattili la tastiera si chiude dopo l'invio
    if (window.matchMedia?.('(pointer: coarse)').matches) (document.activeElement as HTMLElement | null)?.blur?.();
  };
  const exit = () => {
    setMenu(null);
    setLeaving(true);
    setTimeout(onExit, LEAVE_MS);
  };

  const last = turns.length ? turns[turns.length - 1] : null;
  const shown = (viewId !== null && turns.find((t) => t.id === viewId)) || last;
  const live = !!shown && shown === last;
  const hello = session.name ? `${h.before}, ${session.name}${h.after}` : `${h.before}${h.after}`;
  const profileLabel = PROFILE_LABEL[session.profile];

  return (
    <div className={`cc${leaving ? ' cc--leave' : ''}${writing ? ' cc--writing' : ''}`} data-turn={shown ? '1' : '0'}>
      <div className="cc-tools" role="toolbar" aria-label="Controlli">
        <span className="ai-badge" title="CLAUD-IA è un assistente virtuale basato su intelligenza artificiale">
          <span className="dot" /> <span className="ai-long">Assistente virtuale </span>IA
        </span>
        <div className="cc-dock">
        <button className="tool tool--icon" onClick={() => setMenu(menu === 'history' ? null : 'history')} aria-expanded={menu === 'history'} title="Cronologia" aria-label="Cronologia">
          <Icon name="history" size={17} />
        </button>
        <div className="pop-wrap pop-wrap--lang">
          <button className="tool" onClick={() => setMenu(menu === 'lang' ? null : 'lang')} aria-expanded={menu === 'lang'} aria-label="Lingua">
            <Icon name="globe" size={16} /> IT
          </button>
          {menu === 'lang' && (
            <div className="pop" role="menu">
              <p className="pop-title">Lingua</p>
              {LANGUAGES.map((l) => (
                <button key={l.code} role="menuitem" className={l.on ? 'on' : ''} disabled={!l.on}>
                  {l.name} <small>{l.on ? 'attiva' : 'in arrivo'}</small>
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="pop-wrap">
          <button className="tool tool--profile" onClick={() => setMenu(menu === 'account' ? null : 'account')} aria-expanded={menu === 'account'} aria-label="Account e impostazioni">
            <span className="who">{(session.name || 'O').charAt(0)}</span>
            <span className="who-text">
              <strong>{session.name || 'Ospite'}</strong>
              <small>{profileLabel}</small>
            </span>
          </button>
          {menu === 'account' && (
            <div className="pop pop--account" role="menu">
              <div className="acc">
                <strong>{session.name || 'Ospite'}</strong>
                <small>{session.email || 'Accesso come ospite'}</small>
                <span className="acc-role">{profileLabel}</span>
              </div>
              <p className="pop-note">Ambiente dimostrativo: accesso simulato, nessun dato viene salvato o inviato.</p>
              <button role="menuitem" className="pop-exit" onClick={exit}>
                <Icon name="logout" size={16} /> Esci
              </button>
            </div>
          )}
        </div>
        </div>
      </div>

      {!ready && (
        <div className="cc-loading" role="status">
          <span className="cc-loading-bar" style={{ ['--p' as string]: progress }} />
          CLAUD-IA sta arrivando…
        </div>
      )}

      {/* colonna: saluto, l'ultimo messaggio scritto con l'avviso, e sotto la casella per scrivere */}
      <div className="cc-main">
        <h1 className="cc-hello" aria-label={`${hello} Chiedimi quello che vuoi.`}>
          {session.name ? (
            <>
              {h.before},{' '}
              {/* il nome si scrive come a mano, da sinistra a destra, poi un tratto lo sottolinea */}
              <span className="cc-name-wrap" aria-hidden>
                <span className="cc-name">{session.name}</span>
                <svg className="cc-name-swash" viewBox="0 0 120 14" preserveAspectRatio="none" aria-hidden>
                  <path d="M2 9.5C22 4.5 46 3 70 5.5S108 10 118 3.5" pathLength={1} />
                </svg>
              </span>
              <span aria-hidden>{h.after}</span>
            </>
          ) : (
            hello
          )}
          <br />
          Chiedimi quello che vuoi.
        </h1>
        <p className="cc-sub">Scrivimi qui sotto, sono qui per aiutarti.</p>
        <main className="stage" aria-live="polite">
          {shown && (
            <article className="turn" key={shown.id}>
              {!live && (
                <button className="back" onClick={() => setViewId(null)}>
                  <Icon name="arrow" size={14} style={{ transform: 'rotate(180deg)' }} /> Torna all’ultimo messaggio
                </button>
              )}
              <p className="turn-q">
                <span className="turn-who">Tu</span> {shown.q}
              </p>
              {shown.a ? (
                <p className="turn-a">
                  <span className="turn-text">
                    <span className="turn-badge">
                      <img className="turn-logo" src={logo} alt="CLAUD-IA" width={1797} height={456} />
                    </span>
                    <Reveal text={shown.a} live={live} />
                  </span>
                </p>
              ) : (
                <p className="cc-soon" role="status">
                  <ClaudiaMark size={15} />
                  La chat non è ancora attiva: in questa anteprima CLAUD-IA risponde solo al saluto.
                </p>
              )}
            </article>
          )}
        </main>
        <form className="cmd" onSubmit={submit}>
          <div className="cmd-bar">
            <ClaudiaMark size={22} className="cmd-leaf" />
            <input
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                if (e.target.value) regia?.scrittura();
              }}
              onFocus={() => setWriting(true)}
              onBlur={() => setWriting(false)}
              placeholder="Scrivi a CLAUD-IA…"
              aria-label="Scrivi la tua richiesta a CLAUD-IA"
              enterKeyHint="send"
              autoComplete="off"
              disabled={leaving}
            />
            <button type="submit" className="cmd-send" aria-label="Invia" disabled={!input.trim() || leaving}>
              <Icon name="arrow" size={19} />
            </button>
          </div>
        </form>
      </div>

      {menu === 'history' && (
        <aside className="drawer" aria-label="Cronologia della conversazione">
          <div className="drawer-head">
            <strong>Cronologia</strong>
            <button className="tool tool--icon" onClick={() => setMenu(null)} aria-label="Chiudi la cronologia">
              <Icon name="close" size={16} />
            </button>
          </div>
          {turns.length === 0 ? (
            <p className="drawer-empty">Ancora nessun messaggio in questa conversazione.</p>
          ) : (
            <ol>
              {turns.map((t) => (
                <li key={t.id}>
                  <button
                    className={shown?.id === t.id ? 'on' : ''}
                    onClick={() => {
                      setViewId(t === last ? null : t.id);
                      setMenu(null);
                    }}
                  >
                    <strong>{t.q}</strong>
                    <small>{t.a ? 'Risposta di CLAUD-IA' : 'Chat non ancora attiva'}</small>
                  </button>
                </li>
              ))}
            </ol>
          )}
          <p className="drawer-note">La cronologia resta solo in questa finestra.</p>
        </aside>
      )}

      <footer className="cc-foot">
        <span>CLAUD-IA è un’assistente virtuale basata su intelligenza artificiale.</span>
        <span>Personaggio generato con IA.</span>
        <span>Anteprima dimostrativa: la chat non è ancora attiva.</span>
      </footer>
    </div>
  );
}
