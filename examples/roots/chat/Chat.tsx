/**
 * CLAUD-IA, la vista dopo l'accesso (Roots).
 * La scena (uliveto, banco, Claudia nel suo riposo) resta dietro; qui ci sono solo il saluto, la casella per scrivere
 * e i comandi in alto.
 *
 * Testi nella lingua scelta all'ingresso (testi.ts); la frase dopo il saluto viene dal repertorio (personality/).
 * LA CHAT NON È ANCORA COLLEGATA. CLAUD-IA risponde solo al saluto («ciao», «hello», «bonjour»…); a ogni altro messaggio compare l'avviso
 * che la chat non è ancora attiva. Nessuna scheda, nessuna reazione di Claudia. La cronologia resta solo in questa finestra. Il collegamento al servizio reale (e la scelta delle animazioni di
 * Claudia in base alla conversazione: CLAUDIA_CUE_RULES / useAvatarCues, vedi docs/CONSEGNE.md §2b) passa da
 * `onSend`.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useAvatarEvent, type AvatarController } from '../../../src/index';
import { Icon } from './brand';
import type { Session } from './data';
import { ClaudiaMark } from '../entrance/Mark';
import { helloAt, type Period } from '../greeting';
import { LANGS, useLocale } from '../entrance/locales';
import { LivingBranch } from '../LivingBranch';
import { CHAT, isHello } from './testi';
import { fasciaOf, memoriaBrowser, scegli, visita } from '../personality/scegli';
import type { Regia } from '../direction/Regia';
import { useFootHeight } from '../footHeight';
// il marchio originale del committente (mai versioni in negativo: regola di Gabriele, 20/12)
import logo from '../assets/marchio/logo.svg';


interface Turn {
  id: number;
  q: string;
  /** CLAUD-IA ha risposto (solo al saluto): il nome con cui rispondere, '' senza nome; null = avviso */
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

/** lunghezza massima di un messaggio: oltre, la bolla coprirebbe la scena e la casella */
const MESSAGE_MAX = 500;
/** il tempo della dissolvenza all'uscita (chat.css, .cc--leave) */
const LEAVE_MS = 900;

export function Chat({
  avatar,
  session,
  hour,
  period,
  setScene,
  onExit,
  onSend,
  regia,
}: {
  avatar: AvatarController;
  session: Session;
  /** l'ora del dispositivo (o simulata) e la sua fascia: saluto e frase d'invito */
  hour: number;
  period: Period;
  /** stato della vista → attributi data-* sulla radice del mondo */
  setScene: (attrs: Record<string, string | number>) => void;
  onExit: () => void;
  /** qui si collegherà la chat reale: riceve il testo inviato */
  onSend?: (text: string) => void;
  /** la regia di Claudia: accesso, ascolto, risposta, avviso (direction/Regia.ts) */
  regia?: Regia | null;
}) {
  const [input, setInput] = useState('');
  const foot = useRef<HTMLElement>(null);
  useFootHeight(foot, '--foot-h');
  const [turns, setTurns] = useState<Turn[]>([]);
  const [viewId, setViewId] = useState<number | null>(null);
  // «nuova chat»: la schermata torna pulita (saluto e casella), i messaggi di prima restano nella cronologia
  const [fresh, setFresh] = useState(false);
  // all'ingresso in chat il fuoco va sul saluto (non sulla casella: su telefono aprirebbe la tastiera): chi usa la
  // tastiera o un lettore di schermo riparte da qui invece che dall'inizio della pagina
  const helloRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const a = document.activeElement;
    if (!a || a === document.body || !a.isConnected) helloRef.current?.focus({ preventScroll: true });
  }, []);
  const [menu, setMenu] = useState<null | 'account' | 'lang' | 'history'>(null);
  // Esc chiude cronologia e menu e riporta il fuoco sul pulsante che li aveva aperti; la cronologia, aperta,
  // porta il fuoco sul suo pulsante di chiusura (chi usa la tastiera ci entra subito)
  const openers = useRef<Partial<Record<'account' | 'lang' | 'history', HTMLButtonElement | null>>>({});
  const drawerClose = useRef<HTMLButtonElement>(null);
  const lastMenu = useRef<typeof menu>(null);
  useEffect(() => {
    if (menu === 'history') drawerClose.current?.focus();
    if (!menu) {
      const was = lastMenu.current;
      lastMenu.current = null;
      const active = document.activeElement;
      // il fuoco torna al pulsante solo se era dentro il pannello appena chiuso (o perso), non se l'utente è altrove
      if (was && (!active || active === document.body || !active.isConnected)) openers.current[was]?.focus();
      return;
    }
    lastMenu.current = menu;
    // menu aperto da tastiera o no: il fuoco entra sulla voce attiva (o sulla prima), e le frecce scorrono le voci
    const items = () => Array.from(document.querySelectorAll<HTMLElement>('.cc .pop [role^="menuitem"]'));
    // solo se il fuoco è sul pulsante che l'ha aperto (tastiera): con il dito o il mouse il fuoco resta dov'era, così su
    // telefono la tastiera non si chiude e la casella della chat non perde il cursore
    const opener = openers.current[menu];
    if (menu !== 'history' && opener && document.activeElement === opener)
      requestAnimationFrame(() => (items().find((el) => el.getAttribute('aria-checked') === 'true') ?? items()[0])?.focus({ preventScroll: true }));
    const onKey = (e: KeyboardEvent) => {
      // Invio tenuto premuto sul pulsante non deve attivare la voce su cui è appena arrivato il fuoco (es. «Esci»)
      if (e.repeat && (e.key === 'Enter' || e.key === ' ') && menu !== 'history') return void e.preventDefault();
      const step: Record<string, number> = { ArrowDown: 1, ArrowUp: -1 };
      if (menu !== 'history' && (e.key in step || e.key === 'Home' || e.key === 'End')) {
        const all = items();
        if (!all.length) return;
        e.preventDefault();
        const at = all.indexOf(document.activeElement as HTMLElement);
        const next = e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : (at + step[e.key] + all.length) % all.length;
        all[next].focus({ preventScroll: true });
        // su schermi bassi il menu scorre: la voce col fuoco resta in vista
        all[next].scrollIntoView({ block: 'nearest' });
        return;
      }
      // Tab esce dal menu: il menu si chiude, così il fuoco non resta su una voce nascosta
      if (e.key === 'Tab' && menu !== 'history') return void setMenu(null);
      if (e.key !== 'Escape') return;
      e.preventDefault();
      const was = menu;
      setMenu(null);
      requestAnimationFrame(() => openers.current[was]?.focus());
    };
    // un clic o un tocco fuori dal pannello aperto lo chiude (i pulsanti che lo aprono fanno già da interruttore)
    const onOutside = (e: PointerEvent) => {
      const el = e.target as Element | null;
      if (el?.closest?.('.pop, .drawer, .pop-wrap, .cc-dock .tool')) return;
      setMenu(null);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onOutside, true);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onOutside, true);
    };
  }, [menu]);
  const [leaving, setLeaving] = useState(false);
  const [writing, setWriting] = useState(false);
  const [ready, setReady] = useState(avatar.isLoaded('riposo2'));
  const [progress, setProgress] = useState(0);
  // la stessa lingua scelta all'ingresso (dal ramo); si può cambiare anche da qui
  const { lang, setLang, t } = useLocale();
  const tx = CHAT[lang];
  const h = helloAt(hour, period, lang);
  // la frase dopo il saluto: dall'ora e dalla visita (prima o ritorno), stabile nella sessione, mai la stessa di seguito
  const fascia = fasciaOf(hour, period);
  const [visit] = useState(() => {
    const m = memoriaBrowser();
    return visita(m.locale, m.sessione);
  });
  const invito = useMemo(() => {
    const m = memoriaBrowser();
    return scegli(fascia, visit, m.locale, m.sessione);
  }, [fascia, visit]);

  useAvatarEvent(avatar, 'progress', (e) => setProgress(e.loaded / Math.max(1, e.total)));
  useAvatarEvent(avatar, 'ready', () => setReady(true));
  useEffect(() => {
    if (ready) return;
    const t = setInterval(() => avatar.isLoaded('riposo2') && setReady(true), 400);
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

  useLayoutEffect(() => {
    setScene({ crossing: 0, kb: 0, inside: 1, leaving: leaving ? 1 : 0 });
  }, [setScene, leaving]);
  useEffect(() => () => setScene({ leaving: 0 }), [setScene]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text) return;
    setMenu(null);
    setViewId(null);
    setFresh(false);
    const hello = isHello(text);
    setTurns((all) => [...all, { id: all.length + 1, q: text, a: hello ? session.name : null }]);
    setInput('');
    onSend?.(text);
    // ogni volta che la chat risponde (la presentazione o l'avviso) Claudia fa il gesto di spiegazione
    // (richiesta di Gabriele, 23/12; prima l'avviso era accompagnato dalle scuse, una volta sola)
    void regia?.risposta();
    // su schermi tattili la tastiera si chiude dopo l'invio
    if (window.matchMedia?.('(pointer: coarse)').matches) (document.activeElement as HTMLElement | null)?.blur?.();
  };
  const newChat = () => {
    setMenu(null);
    setViewId(null);
    setFresh(true);
    setInput('');
  };
  const exit = () => {
    setMenu(null);
    // congedo: mentre la conversazione si ritira, Claudia sorride (se non l'ha appena fatto)
    void regia?.positivo();
    setLeaving(true);
    setTimeout(onExit, LEAVE_MS);
  };

  const last = turns.length ? turns[turns.length - 1] : null;
  const shown = (viewId !== null && turns.find((t) => t.id === viewId)) || (fresh ? null : last);
  const live = !!shown && shown === last;
  const hello = session.name ? `${h.before}, ${session.name}${h.after}` : `${h.before}${h.after}`;
  const profileLabel = session.profile === 'iv' ? t.iv : session.profile === 'cliente' ? t.client : tx.guest;
  const invite = invito.t[lang];

  return (
    <div className={`cc${leaving ? ' cc--leave' : ''}${writing ? ' cc--writing' : ''}`} data-turn={shown ? '1' : '0'}>
      {/* telefono: le lingue come all'ingresso, la foglia con la sigla e il rametto con le dieci foglie (Gabriele, 23/12) */}
      <div className="cc-branch">
        <LivingBranch lang={lang} setLang={setLang} t={t} regia={regia} />
      </div>
      <div className="cc-tools" role="toolbar" aria-label={tx.controls}>
        <span className="ai-badge" title={tx.badgeTitle}>
          <span className="dot" /> <span className="ai-long">{tx.badge} </span>{lang === 'en' ? 'AI' : lang === 'ru' || lang === 'bg' ? 'ИИ' : lang === 'lv' ? 'MI' : lang === 'de' ? 'KI' : 'IA'}
        </span>
        <div className="cc-dock">
        <button ref={(el) => { openers.current.history = el; }} className="tool tool--icon" onClick={() => setMenu(menu === 'history' ? null : 'history')} aria-expanded={menu === 'history'} title={tx.history} aria-label={tx.history}>
          <Icon name="history" size={17} />
          <span className="tool-label">{tx.history}</span>
        </button>
        <button className="tool tool--icon tool--new" onClick={newChat} title={tx.newChat} aria-label={tx.newChat}>
          <Icon name="plus" size={17} />
          <span className="tool-label">{tx.newChat}</span>
        </button>
        <div className="pop-wrap pop-wrap--lang">
          <button ref={(el) => { openers.current.lang = el; }} className="tool" onClick={() => setMenu(menu === 'lang' ? null : 'lang')} aria-expanded={menu === 'lang'} aria-label={tx.language}>
            <Icon name="globe" size={16} /> {lang.toUpperCase()}
          </button>
          {menu === 'lang' && (
            <div className="pop" role="menu" aria-label={tx.language}>
              <p className="pop-title">{tx.language}</p>
              {LANGS.map((l) => (
                <button
                  key={l.code}
                  role="menuitemradio"
                  lang={l.code}
                  aria-checked={l.code === lang}
                  className={l.code === lang ? 'on' : ''}
                  onClick={() => {
                    setLang(l.code);
                    setMenu(null);
                  }}
                >
                  {l.name} {l.code === lang && <small>{CHAT[l.code].active}</small>}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="pop-wrap">
          <button ref={(el) => { openers.current.account = el; }} className="tool tool--profile" onClick={() => setMenu(menu === 'account' ? null : 'account')} aria-expanded={menu === 'account'} aria-label={tx.account}>
            <span className="who">{(session.name || 'O').charAt(0)}</span>
            <span className="who-text">
              <strong>{session.name || tx.guest}</strong>
              <small>{profileLabel}</small>
            </span>
            <span className="tool-label">{session.name || tx.guest}</span>
          </button>
          {menu === 'account' && (
            <div className="pop pop--account" role="menu" aria-label={tx.account}>
              <div className="acc">
                <strong>{session.name || tx.guest}</strong>
                <small>{session.email || tx.guestAccess}</small>
                <span className="acc-role">{profileLabel}</span>
              </div>
              {/* la lingua non sta più qui: su telefono è sul ramo in alto, su computer nella barra (Gabriele, 24/12) */}
              <p className="pop-note">{tx.demoNote}</p>
              <button role="menuitem" className="pop-exit" onClick={exit}>
                <Icon name="logout" size={16} /> {tx.exit}
              </button>
            </div>
          )}
        </div>
        </div>
      </div>

      {!ready && (
        <div className="cc-loading" role="status">
          <span className="cc-loading-bar" style={{ ['--p' as string]: progress }} />
          {tx.loading}
        </div>
      )}

      {/* colonna: saluto, l'ultimo messaggio scritto con l'avviso, e sotto la casella per scrivere */}
      <div className="cc-main">
        <h1 className="cc-hello" aria-label={`${hello} ${invite}`} ref={helloRef} tabIndex={-1}>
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
          <span className="cc-invite" aria-hidden>{invite}</span>
        </h1>
        <p className="cc-sub">{tx.sub}</p>
        <main className="stage" aria-live="polite">
          {shown && (
            <article className="turn" key={shown.id}>
              {!live && (
                <button className="back" onClick={() => setViewId(null)}>
                  <Icon name="arrow" size={14} style={{ transform: 'rotate(180deg)' }} /> {tx.back}
                </button>
              )}
              <p className="turn-q">
                <span className="turn-who">{tx.you}</span> <span className="turn-q-text">{shown.q}</span>
              </p>
              {shown.a !== null ? (
                <p className="turn-a">
                  <span className="turn-text">
                    <span className="turn-badge">
                      <img className="turn-logo" src={logo} alt="CLAUD-IA" width={1797} height={456} />
                    </span>
                    <Reveal text={tx.reply(shown.a)} live={live} />
                  </span>
                </p>
              ) : (
                <p className="cc-soon" role="status">
                  <ClaudiaMark size={15} />
                  {tx.soon}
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
              placeholder={turns.length ? tx.placeholderAgain : tx.placeholder}
              aria-label={tx.inputLabel}
              enterKeyHint="send"
              autoComplete="off"
              maxLength={MESSAGE_MAX}
              disabled={leaving}
            />
            {/* il tocco sul tasto non toglie il fuoco alla casella: la barra non si sposta sotto il dito e l'invio arriva */}
            <button type="submit" className="cmd-send" aria-label={tx.send} disabled={!input.trim() || leaving} onPointerDown={(e) => e.preventDefault()}>
              <Icon name="arrow" size={19} />
            </button>
          </div>
        </form>
      </div>

      {menu === 'history' && (
        <aside className="drawer" aria-label={tx.history}>
          <div className="drawer-head">
            <strong>{tx.history}</strong>
            <button ref={drawerClose} className="tool tool--icon" onClick={() => setMenu(null)} aria-label={tx.closeHistory}>
              <Icon name="close" size={16} />
            </button>
          </div>
          {turns.length === 0 ? (
            <p className="drawer-empty">{tx.historyEmpty}</p>
          ) : (
            <ol>
              {turns.map((t) => (
                <li key={t.id}>
                  <button
                    className={shown?.id === t.id ? 'on' : ''}
                    onClick={() => {
                      setViewId(t === last && !fresh ? null : t.id);
                      setMenu(null);
                    }}
                  >
                    <strong className="drawer-q">{t.q}</strong>
                    <small>{t.a !== null ? tx.replied : tx.notActive}</small>
                  </button>
                </li>
              ))}
            </ol>
          )}
          <p className="drawer-note">{tx.historyNote}</p>
        </aside>
      )}

      <footer className="cc-foot" ref={foot}>
        {tx.foot.map((line) => (
          <span key={line}>{line}</span>
        ))}
      </footer>
    </div>
  );
}
