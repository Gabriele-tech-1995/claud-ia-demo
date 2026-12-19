/**
 * CLAUD-IA, la conversazione (vista interna di Roots).
 * La scena (uliveto, banco, Claudia) resta dietro, qui c'è solo la conversazione. All'inizio nessun pannello, menu o domanda suggerita: ogni richiesta
 * in linguaggio naturale compone una disposizione diversa di moduli controllati (Generative UI).
 * Riconoscimento delle richieste SIMULATO: vedi chat/brain.ts.
 */
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import type { AvatarController } from '../../../src/index';
import { Icon } from './brand';
import { BlockEnvProvider, RenderBlock } from './blocks';
import { greeting, type Block } from './brain';
import { LANGUAGES, PROFILE_LABEL, type Session } from './data';
import { speakerName } from './Specialist';
import { useConversation, type Turn } from './useConversation';
import { ClaudiaMark } from '../entrance/Mark';

/**
 * In questa versione di presentazione le risposte sono solo a voce e testo: niente moduli o cruscotti.
 * I moduli (ordine, scheda prodotto, team, grafici…) restano pronti: basta portare questo valore a true.
 */
const SHOW_MODULES = false;

const SPAN = { xl: 6, l: 4, m: 3, s: 2 } as const;

/** impagina la composizione in righe da 6 colonne, allargando l'ultimo modulo di ogni riga */
function pack(blocks: (Block & { key: string })[]) {
  const out: { b: Block & { key: string }; span: number }[] = [];
  let row: typeof out = [];
  let used = 0;
  const close = () => {
    if (row.length && used < 6) row[row.length - 1].span += 6 - used;
    out.push(...row);
    row = [];
    used = 0;
  };
  for (const b of blocks) {
    const s = SPAN[b.size];
    if (used + s > 6) close();
    row.push({ b, span: s });
    used += s;
  }
  close();
  return out;
}

export function Chat({
  avatar,
  session,
  setScene,
  onExit,
  modules = SHOW_MODULES,
}: {
  avatar: AvatarController;
  session: Session;
  /** stato della vista → attributi data-* sulla radice del mondo: così la scena reagisce (pensiero, specialista) */
  setScene: (attrs: Record<string, string | number>) => void;
  onExit: () => void;
  /** mostra i moduli accanto alle risposte (Roots sì; il Command Center resta solo voce e testo) */
  modules?: boolean;
}) {
  const c = useConversation(avatar, session);
  const [input, setInput] = useState('');
  const [menu, setMenu] = useState<null | 'account' | 'lang' | 'history'>(null);
  const [viewId, setViewId] = useState<number | null>(null);
  const [calm, setCalm] = useState(false);

  const viewing = viewId !== null ? c.turns.find((t) => t.id === viewId) ?? null : null;
  const shown: Turn | null = viewing ?? c.current;
  const live = !viewing;
  const busy = c.phase !== 'idle' && c.phase !== 'done';
  const specialistOn = live && c.speaker !== 'claudia';

  // la scena reagisce alla conversazione: gli impulsi della foglia accelerano quando Claudia pensa,
  // e lei fa un passo indietro quando parla uno specialista
  useEffect(() => {
    setScene({ crossing: 0, kb: 0, inside: 1, busy: busy ? 1 : 0, speaker: specialistOn ? 'specialist' : 'claudia', leaving: c.leaving ? 1 : 0 });
  }, [setScene, busy, specialistOn, c.leaving]);
  useEffect(() => () => setScene({ busy: 0, speaker: 'claudia', leaving: 0 }), [setScene]);

  // la risposta più recente resta in vista, appena sopra la casella. Con i moduli in vista si ferma
  // all'inizio della risposta: si legge prima quella, poi la scheda che segue.
  // Si sposta solo quando arriva una domanda o una nuova parte della risposta, mai a ogni lettera:
  // così chi scorre col dito non viene riportato indietro e il telefono non ricalcola la pagina di continuo
  const stageRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = stageRef.current;
    if (!el || !live) return;
    const last = modules ? [...el.querySelectorAll('.turn-a')].pop() : undefined;
    el.scrollTop = last ? el.scrollTop + last.getBoundingClientRect().top - el.getBoundingClientRect().top - 14 : el.scrollHeight;
  }, [live, modules, shown?.id, shown?.seg, shown?.phase]);

  // su telefono, mentre si scrive, la casella resta sotto ai messaggi: lo spazio delle risposte si accorcia
  // sopra la tastiera (chat.css, .cc--writing) e la casella non finisce mai sopra la risposta
  const [writing, setWriting] = useState(false);

  // le schede non cambiano mentre Claudia scrive la risposta lettera per lettera: non vanno ridisegnate
  const blocks = shown?.blocks;
  const grid = useMemo(
    () =>
      modules && blocks ? (
        <div className="grid">
          {pack(blocks).map(({ b, span }, k) => (
            <div key={b.key} style={{ gridColumn: `span ${span}` }}>
              <RenderBlock block={b} i={k} />
            </div>
          ))}
        </div>
      ) : null,
    [modules, blocks],
  );

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    setViewId(null);
    setMenu(null);
    void c.ask(input);
    setInput('');
    // su schermi tattili la tastiera si chiude dopo l'invio: si torna a vedere Claudia che risponde
    if (window.matchMedia?.('(pointer: coarse)').matches) (document.activeElement as HTMLElement | null)?.blur?.();
  };
  const exit = () => {
    setMenu(null);
    void c.exit(onExit);
  };
  const env = useMemo(() => ({ profile: session.profile, name: session.name, onSignIn: exit, scope: 'orbit' as const }), [session]); // eslint-disable-line react-hooks/exhaustive-deps

  const hello = greeting(session.name);
  const profileLabel = PROFILE_LABEL[session.profile];

  return (
    <div className={`cc${c.leaving ? ' cc--leave' : ''}${calm ? ' calm' : ''}${writing ? ' cc--writing' : ''}`} data-phase={live ? c.phase : 'done'} data-turn={shown ? '1' : '0'}>
      <div className="cc-tools" role="toolbar" aria-label="Controlli">
          <span className="ai-badge" title="CLAUD-IA è un assistente virtuale basato su intelligenza artificiale">
            <span className="dot" /> <span className="ai-long">Assistente virtuale </span>IA
          </span>
          <button
            className={`tool tool--icon${c.audio ? ' on' : ''}`}
            onClick={() => c.setAudio(!c.audio)}
            aria-pressed={c.audio}
            title={c.audio ? 'Voce sintetica attiva · disattiva' : 'Attiva la voce (sintetica generica)'}
            aria-label="Voce sintetica"
          >
            <Icon name={c.audio ? 'sound' : 'mute'} size={17} />
          </button>
          <button className="tool tool--icon" onClick={() => setMenu(menu === 'history' ? null : 'history')} aria-expanded={menu === 'history'} title="Cronologia" aria-label="Cronologia">
            <Icon name="history" size={17} />
          </button>
          <button
            className="tool tool--icon"
            onClick={() => {
              setViewId(null);
              setMenu(null);
              c.restart();
            }}
            title="Nuova conversazione"
            aria-label="Nuova conversazione"
            disabled={!c.turns.length}
          >
            <Icon name="plus" size={17} />
          </button>
          <div className="pop-wrap pop-wrap--lang">
            <button className="tool" onClick={() => setMenu(menu === 'lang' ? null : 'lang')} aria-expanded={menu === 'lang'} aria-label="Lingua">
              <Icon name="globe" size={16} /> IT
            </button>
            {menu === 'lang' && <LangMenu />}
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
                  <p>Permessi assegnati dall’account (simulato). Nella versione reale li stabilisce il backend.</p>
                </div>
                <p className="pop-title">Impostazioni</p>
                <label className="switch">
                  <span>Riduci animazioni</span>
                  <input type="checkbox" checked={calm} onChange={(e) => setCalm(e.target.checked)} />
                </label>
                <label className="switch">
                  <span>Voce sintetica generica</span>
                  <input type="checkbox" checked={c.audio} onChange={(e) => c.setAudio(e.target.checked)} />
                </label>
                <div className="pop-lang">
                  <span>Lingua</span>
                  <strong>Italiano</strong>
                </div>
                <p className="pop-note">Demo: il riconoscimento delle richieste è simulato con regole fisse e i dati sono fittizi.</p>
                <button role="menuitem" className="pop-exit" onClick={exit}>
                  <Icon name="logout" size={16} /> Esci
                </button>
              </div>
            )}
          </div>
      </div>

      {!c.ready && (
        <div className="cc-loading" role="status">
          <span className="cc-loading-bar" style={{ ['--p' as string]: c.progress }} />
          CLAUD-IA sta arrivando…
        </div>
      )}

      {/* colonna: saluto con il nome, le risposte e, sotto ai messaggi, la casella per scrivere */}
      <div className="cc-main">
        <h1 className="cc-hello" aria-label={hello}>
          {c.welcome || hello}
          {!c.welcomeDone && <span className="caret" />}
        </h1>
        <main className="stage" aria-live="polite" ref={stageRef}>
        {shown && (
          <BlockEnvProvider value={env}>
            <article className="turn" key={shown.id}>
              {viewing && (
                <button className="back" onClick={() => setViewId(null)}>
                  <Icon name="arrow" size={14} style={{ transform: 'rotate(180deg)' }} /> Torna alla conversazione in corso
                </button>
              )}
              <p className="turn-q">
                <span className="turn-who">Tu</span> {shown.q}
              </p>
              <Voices turn={shown} live={live} />
              {grid}
            </article>
          </BlockEnvProvider>
        )}
      </main>
        {/* la casella per scrivere sta sotto ai messaggi */}
        <form className={`cmd${busy ? ' cmd--busy' : ''}`} onSubmit={submit}>
          <div className="cmd-bar">
            <ClaudiaMark size={22} className="cmd-leaf" working={busy} />
            <input
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                c.typing(e.target.value);
              }}
              onFocus={() => setWriting(true)}
              onBlur={() => setWriting(false)}
              placeholder="Scrivi a CLAUD-IA…"
              aria-label="Scrivi la tua richiesta a CLAUD-IA"
              enterKeyHint="send"
              autoComplete="off"
              disabled={c.leaving}
            />
            <button type="submit" className="cmd-send" aria-label="Invia" disabled={!input.trim() || c.leaving}>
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
          {c.turns.length === 0 ? (
            <p className="drawer-empty">Ancora nessuna domanda in questa conversazione.</p>
          ) : (
            <ol>
              {c.turns.map((t) => (
                <li key={t.id}>
                  <button
                    className={shown?.id === t.id ? 'on' : ''}
                    onClick={() => {
                      setViewId(t.id === c.current?.id ? null : t.id);
                      setMenu(null);
                    }}
                  >
                    <strong>{t.q}</strong>
                    <small>{t.reply.topic.join(' · ') || 'Conversazione'}</small>
                  </button>
                </li>
              ))}
            </ol>
          )}
          <p className="drawer-note">La cronologia resta solo in questa finestra.</p>
        </aside>
      )}


      <footer className="cc-foot">Ambiente dimostrativo · riconoscimento simulato · dati fittizi · personaggio e video generati con IA</footer>
    </div>
  );
}

/** chi parla e cosa ha detto: Claudia, lo specialista, poi di nuovo Claudia */
function Voices({ turn, live }: { turn: Turn; live: boolean }) {
  if (live && turn.phase === 'thinking')
    return (
      <div className="thinking" role="status">
        <span className="think-orb" aria-hidden />
        {turn.reply.uncertain ? 'Cerco un’informazione verificata' : 'Sto componendo la risposta'}
        <span className="think-dots" aria-hidden>
          <i />
          <i />
          <i />
        </span>
      </div>
    );
  const segs = live ? turn.reply.segments.slice(0, turn.seg + 1) : turn.reply.segments;
  const next = turn.reply.segments[turn.seg + 1];
  return (
    <div className="voices">
      {segs.map((s, k) => {
        const current = live && k === turn.seg && turn.phase !== 'done';
        const text = current ? s.text.slice(0, turn.chars) : s.text;
        return (
          <p key={k} className={`turn-a${s.by !== 'claudia' ? ' turn-a--sp' : ''}${current ? '' : ' past'}`}>
            <span className={`turn-who turn-who--ai${s.by !== 'claudia' ? ' turn-who--sp' : ''}`}>
              {s.by === 'claudia' ? <ClaudiaMark size={13} /> : <span className="who-dot" />} {speakerName(s.by)}
            </span>
            <span className="turn-text">
              {text}
              {current && turn.phase === 'speaking' && <span className="caret" />}
            </span>
          </p>
        );
      })}
      {live && turn.phase === 'handoff' && next && (
        <p className="handoff-note" role="status">
          {next.by !== 'claudia' ? `${speakerName(next.by)} si unisce alla conversazione…` : 'CLAUD-IA riprende la parola…'}
        </p>
      )}
    </div>
  );
}

function LangMenu() {
  return (
    <div className="pop" role="menu">
      <p className="pop-title">Lingua · vale per tutti i personaggi</p>
      {LANGUAGES.map((l) => (
        <button key={l.code} role="menuitem" className={l.on ? 'on' : ''} disabled={!l.on}>
          {l.name} <small>{l.on ? 'attiva' : 'in arrivo'}</small>
        </button>
      ))}
    </div>
  );
}
