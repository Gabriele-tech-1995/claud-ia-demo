/**
 * CLAUD-IA, la vista dopo l'accesso (Roots).
 * La scena (uliveto, banco, Claudia nel suo riposo) resta dietro; qui ci sono solo il saluto, la casella per scrivere
 * e i comandi in alto.
 *
 * LA CHAT NON È ANCORA COLLEGATA. Il messaggio scritto compare come «Tu» con un avviso: nessuna risposta simulata,
 * nessuna scheda, nessuna reazione di Claudia. Il collegamento al servizio reale (e la scelta delle animazioni di
 * Claudia in base alla conversazione: CLAUDIA_CUE_RULES / useAvatarCues, vedi docs/CONSEGNE.md §2b) passa da
 * `onSend`.
 */
import { useEffect, useState, type FormEvent } from 'react';
import { useAvatarEvent, type AvatarController } from '../../../src/index';
import { Icon } from './brand';
import { LANGUAGES, PROFILE_LABEL, type Session } from './data';
import { ClaudiaMark } from '../entrance/Mark';
import { GREETINGS, usePeriod } from '../greeting';

/** il tempo della dissolvenza all'uscita (chat.css, .cc--leave) */
const LEAVE_MS = 900;

export function Chat({
  avatar,
  session,
  setScene,
  onExit,
  onSend,
}: {
  avatar: AvatarController;
  session: Session;
  /** stato della vista → attributi data-* sulla radice del mondo */
  setScene: (attrs: Record<string, string | number>) => void;
  onExit: () => void;
  /** qui si collegherà la chat reale: riceve il testo inviato */
  onSend?: (text: string) => void;
}) {
  const [input, setInput] = useState('');
  const [sent, setSent] = useState<string | null>(null);
  const [menu, setMenu] = useState<null | 'account' | 'lang'>(null);
  const [leaving, setLeaving] = useState(false);
  const [writing, setWriting] = useState(false);
  const [ready, setReady] = useState(avatar.isLoaded('riposo'));
  const [progress, setProgress] = useState(0);
  const period = usePeriod();

  useAvatarEvent(avatar, 'progress', (e) => setProgress(e.loaded / Math.max(1, e.total)));
  useAvatarEvent(avatar, 'ready', () => setReady(true));
  useEffect(() => {
    if (ready) return;
    const t = setInterval(() => avatar.isLoaded('riposo') && setReady(true), 400);
    return () => clearInterval(t);
  }, [avatar, ready]);

  // Claudia resta nel suo riposo (con i piccoli movimenti di vita): se si entra mentre sta ancora salutando,
  // finisce il gesto e torna a riposo
  useEffect(() => {
    if (!ready || avatar.state === 'IDLE') return;
    const id = setTimeout(() => avatar.state !== 'IDLE' && void avatar.setState('IDLE'), 2500);
    return () => clearTimeout(id);
  }, [avatar, ready]);

  useEffect(() => {
    setScene({ crossing: 0, kb: 0, inside: 1, leaving: leaving ? 1 : 0 });
  }, [setScene, leaving]);
  useEffect(() => () => setScene({ leaving: 0 }), [setScene]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text) return;
    setMenu(null);
    setSent(text);
    setInput('');
    onSend?.(text);
    // su schermi tattili la tastiera si chiude dopo l'invio
    if (window.matchMedia?.('(pointer: coarse)').matches) (document.activeElement as HTMLElement | null)?.blur?.();
  };
  const exit = () => {
    setMenu(null);
    setLeaving(true);
    setTimeout(onExit, LEAVE_MS);
  };

  const g = GREETINGS.it[period];
  const hello = session.name ? `${g} ${session.name}.` : `${g.replace(/,$/, '')}.`;
  const profileLabel = PROFILE_LABEL[session.profile];

  return (
    <div className={`cc${leaving ? ' cc--leave' : ''}${writing ? ' cc--writing' : ''}`} data-turn={sent ? '1' : '0'}>
      <div className="cc-tools" role="toolbar" aria-label="Controlli">
        <span className="ai-badge" title="CLAUD-IA è un assistente virtuale basato su intelligenza artificiale">
          <span className="dot" /> <span className="ai-long">Assistente virtuale </span>IA
        </span>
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

      {!ready && (
        <div className="cc-loading" role="status">
          <span className="cc-loading-bar" style={{ ['--p' as string]: progress }} />
          CLAUD-IA sta arrivando…
        </div>
      )}

      {/* colonna: saluto, l'ultimo messaggio scritto con l'avviso, e sotto la casella per scrivere */}
      <div className="cc-main">
        <h1 className="cc-hello" aria-label={`${hello} Chiedimi quello che vuoi.`}>
          {hello}
          <br />
          Chiedimi quello che vuoi.
        </h1>
        <main className="stage" aria-live="polite">
          {sent && (
            <article className="turn" key={sent}>
              <p className="turn-q">
                <span className="turn-who">Tu</span> {sent}
              </p>
              <p className="cc-soon" role="status">
                <ClaudiaMark size={15} />
                La chat non è ancora attiva: in questa anteprima CLAUD-IA non risponde.
              </p>
            </article>
          )}
        </main>
        <form className="cmd" onSubmit={submit}>
          <div className="cmd-bar">
            <ClaudiaMark size={22} className="cmd-leaf" />
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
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

      <footer className="cc-foot">
        <span>CLAUD-IA è un’assistente virtuale basata su intelligenza artificiale.</span>
        <span>Personaggio generato con IA.</span>
        <span>Anteprima dimostrativa: la chat non è ancora attiva.</span>
      </footer>
    </div>
  );
}
