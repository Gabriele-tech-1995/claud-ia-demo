/**
 * Proposta B — CLAUD-IA Aura (notte, luce dorata, profondità).
 * Claudia al centro, illuminata come su un palco. Le risposte scorrono come sottotitoli; le composizioni
 * affiorano ai suoi lati, sospese nello spazio, e quelle precedenti arretrano in profondità.
 * Quando entra uno specialista, Claudia fa un passo indietro e la sua presenza scende in primo piano.
 * Riconoscimento delle richieste SIMULATO: vedi shared-ui/brain.ts.
 */
import { useMemo, useState, type FormEvent } from 'react';
import { ClaudiaAvatar, type AvatarController } from '../../src/index';
import { CLAUDIA_FALLBACK_SRC } from '../../src/config/bundled';
import { Icon, LeafMark } from '../shared-ui/brand';
import { BlockEnvProvider, RenderBlock } from '../shared-ui/blocks';
import type { BlockSize } from '../shared-ui/brain';
import { LANGUAGES, PROFILE_LABEL, type Session } from '../shared-ui/data';
import { SpecialistPresence, speakerName } from '../shared-ui/Specialist';
import { useConversation, type Turn } from '../shared-ui/useConversation';

const WEIGHT: Record<BlockSize, number> = { xl: 3, l: 2, m: 1.5, s: 1 };

/** distribuisce i moduli tra le due ali, bilanciando il peso visivo */
function wings(blocks: Turn['blocks']) {
  const L: Turn['blocks'] = [];
  const R: Turn['blocks'] = [];
  let wl = 0;
  let wr = 0;
  for (const b of blocks) {
    if (wr <= wl) {
      R.push(b);
      wr += WEIGHT[b.size];
    } else {
      L.push(b);
      wl += WEIGHT[b.size];
    }
  }
  return { L, R };
}

function Constellation({ turn, past = false }: { turn: Turn; past?: boolean }) {
  const { L, R } = wings(turn.blocks);
  return (
    <div className={`au-space${past ? ' au-space--past' : ''}`} aria-hidden={past}>
      <div className="au-wing au-wing--l">
        {L.map((b, k) => (
          <div key={b.key} className={`au-float au-float--${b.size}`}>
            <RenderBlock block={b} i={k * 2 + 1} />
          </div>
        ))}
      </div>
      <div className="au-wing au-wing--r">
        {R.map((b, k) => (
          <div key={b.key} className={`au-float au-float--${b.size}`}>
            <RenderBlock block={b} i={k * 2} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function Aura({ avatar, session, onExit }: { avatar: AvatarController; session: Session; onExit: () => void }) {
  const c = useConversation(avatar, session);
  const [input, setInput] = useState('');
  const [panel, setPanel] = useState<null | 'account' | 'history' | 'lang'>(null);
  const [viewId, setViewId] = useState<number | null>(null);
  const [calm, setCalm] = useState(false);

  const viewing = viewId !== null ? c.turns.find((t) => t.id === viewId) ?? null : null;
  const shown = viewing ?? c.current;
  const live = !viewing;
  const prev = live && c.turns.length > 1 ? c.turns[c.turns.length - 2] : null;
  const specialistOn = live && c.speaker !== 'claudia';
  const busy = c.phase !== 'idle' && c.phase !== 'done';

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    setViewId(null);
    setPanel(null);
    void c.ask(input);
    setInput('');
  };
  const exit = () => {
    setPanel(null);
    void c.exit(onExit);
  };
  const env = useMemo(() => ({ profile: session.profile, name: session.name, onSignIn: exit, scope: 'dark' as const }), [session]); // eslint-disable-line react-hooks/exhaustive-deps

  // sottotitolo: chi parla ora e cosa sta dicendo
  let who = 'CLAUD-IA';
  let line = c.welcome;
  let speakingNow = !c.welcomeDone;
  if (shown) {
    const segIdx = live ? shown.seg : shown.reply.segments.length - 1;
    const seg = shown.reply.segments[segIdx];
    who = speakerName(seg.by);
    line = live && shown.phase !== 'done' ? seg.text.slice(0, shown.chars) : seg.text;
    speakingNow = live && shown.phase === 'speaking';
    if (live && shown.phase === 'thinking') line = '';
    if (live && shown.phase === 'handoff') {
      const nx = shown.reply.segments[shown.seg + 1];
      who = nx ? speakerName(nx.by) : who;
      line = '';
    }
  }

  return (
    <div
      className={`au blk-scope blk-scope--dark${c.leaving ? ' au--leave' : ''}${calm ? ' calm' : ''}`}
      data-phase={live ? c.phase : 'done'}
      data-present={c.present ? '1' : '0'}
      data-speaker={specialistOn ? 'specialist' : 'claudia'}
      data-has={shown && shown.blocks.length ? '1' : '0'}
    >
      <div className="au-stars" aria-hidden />
      <div className="au-beam" aria-hidden />
      <div className="au-halo" aria-hidden />

      <header className="au-top">
        <span className="au-mark">
          <LeafMark size={20} /> Evergreen <em>Life</em>
          <small>CLAUD-IA · Aura</small>
        </span>
        <div className="au-ctrl" role="toolbar" aria-label="Controlli">
          <span className="au-ai" title="CLAUD-IA è un assistente virtuale basato su intelligenza artificiale">
            <span className="dot" /> IA
          </span>
          <button className={`au-btn${c.audio ? ' on' : ''}`} onClick={() => c.setAudio(!c.audio)} aria-pressed={c.audio} aria-label="Voce sintetica" title="Voce sintetica generica">
            <Icon name={c.audio ? 'sound' : 'mute'} size={17} />
          </button>
          <button className="au-btn" onClick={() => setPanel(panel === 'history' ? null : 'history')} aria-label="Cronologia" title="Cronologia">
            <Icon name="history" size={17} />
          </button>
          <button
            className="au-btn"
            onClick={() => {
              setViewId(null);
              setPanel(null);
              c.restart();
            }}
            aria-label="Nuova conversazione"
            title="Nuova conversazione"
            disabled={!c.turns.length}
          >
            <Icon name="plus" size={17} />
          </button>
          <button className="au-btn au-btn--lang" onClick={() => setPanel(panel === 'lang' ? null : 'lang')} aria-label="Lingua" title="Lingua">
            IT
          </button>
          <button className="au-btn au-btn--me" onClick={() => setPanel(panel === 'account' ? null : 'account')} aria-label="Account e impostazioni" title="Account e impostazioni">
            {(session.name || 'O').charAt(0)}
          </button>
        </div>
      </header>

      {/* palco */}
      <div className="au-figure">
        <ClaudiaAvatar controller={avatar} fallbackSrc={CLAUDIA_FALLBACK_SRC} className="au-canvas" />
      </div>
      <div className="au-floor" aria-hidden />
      {!c.ready && (
        <div className="au-loading" role="status">
          <span style={{ ['--p' as string]: c.progress }} />
          CLAUD-IA sta arrivando
        </div>
      )}

      <BlockEnvProvider value={env}>
        <div className="au-depth">
          {prev && prev.blocks.length > 0 && <Constellation key={`t${prev.id}`} turn={prev} past />}
          {shown && <Constellation key={`t${shown.id}`} turn={shown} />}
        </div>
      </BlockEnvProvider>

      {specialistOn && <SpecialistPresence key={c.speaker} who={c.speaker} speaking={c.phase === 'speaking'} className="au-sp" />}

      {/* sottotitoli */}
      <div className="au-sub" aria-live="polite">
        {viewing && (
          <button className="au-back" onClick={() => setViewId(null)}>
            Torna alla conversazione in corso
          </button>
        )}
        {shown && <p className="au-q">Tu · {shown.q}</p>}
        {live && shown?.phase === 'thinking' ? (
          <p className="au-think" role="status">
            <span className="au-think-dot" />
            <span className="au-think-dot" />
            <span className="au-think-dot" />
            <span className="sr">CLAUD-IA sta pensando</span>
          </p>
        ) : (
          <>
            <p className="au-who" key={who}>
              {who}
            </p>
            <p className="au-line">
              {line}
              {speakingNow && <span className="au-caret" />}
            </p>
          </>
        )}
      </div>

      <form className={`au-input${busy ? ' busy' : ''}`} onSubmit={submit}>
        <input
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            c.typing(e.target.value);
          }}
          placeholder="Parla con CLAUD-IA"
          aria-label="Scrivi la tua richiesta a CLAUD-IA"
          disabled={c.leaving}
        />
        <button type="submit" disabled={!input.trim() || c.leaving} aria-label="Invia">
          <Icon name="arrow" size={18} />
        </button>
      </form>
      <footer className="au-foot">Demo · riconoscimento simulato · dati fittizi · personaggi e video generati con IA</footer>

      {panel && (
        <div className="au-panel-veil" onClick={() => setPanel(null)}>
          <aside className={`au-panel au-panel--${panel}`} onClick={(e) => e.stopPropagation()} aria-label={panel === 'history' ? 'Cronologia' : panel === 'lang' ? 'Lingua' : 'Account'}>
            <button className="au-btn au-panel-x" onClick={() => setPanel(null)} aria-label="Chiudi">
              <Icon name="close" size={16} />
            </button>
            {panel === 'history' && (
              <>
                <h2>Il filo della conversazione</h2>
                {c.turns.length === 0 ? (
                  <p className="au-muted">Ancora nessuna domanda.</p>
                ) : (
                  <ol className="au-thread">
                    {c.turns.map((t) => (
                      <li key={t.id}>
                        <button
                          className={shown?.id === t.id ? 'on' : ''}
                          onClick={() => {
                            setViewId(t.id === c.current?.id ? null : t.id);
                            setPanel(null);
                          }}
                        >
                          <strong>{t.q}</strong>
                          <small>{t.reply.topic.join(' · ') || 'Conversazione'}</small>
                        </button>
                      </li>
                    ))}
                  </ol>
                )}
                <p className="au-muted">La cronologia resta solo in questa finestra.</p>
              </>
            )}
            {panel === 'lang' && (
              <>
                <h2>Lingua</h2>
                <p className="au-muted">Una sola scelta per Claudia e per tutti gli specialisti.</p>
                <ul className="au-langs">
                  {LANGUAGES.map((l) => (
                    <li key={l.code} className={l.on ? 'on' : ''}>
                      <span>{l.code}</span> {l.name} <small>{l.on ? 'attiva' : 'in arrivo'}</small>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {panel === 'account' && (
              <>
                <h2>{session.name || 'Ospite'}</h2>
                <p className="au-muted">{session.email || 'Accesso come ospite'}</p>
                <span className="au-role">{PROFILE_LABEL[session.profile]}</span>
                <p className="au-muted au-small">Permessi assegnati dall’account (simulato). Nella versione reale li stabilisce il backend.</p>
                <h3>Impostazioni</h3>
                <label className="au-switch">
                  Riduci animazioni <input type="checkbox" checked={calm} onChange={(e) => setCalm(e.target.checked)} />
                </label>
                <label className="au-switch">
                  Voce sintetica generica <input type="checkbox" checked={c.audio} onChange={(e) => c.setAudio(e.target.checked)} />
                </label>
                <p className="au-muted au-small">Demo: il riconoscimento delle richieste è simulato con regole fisse; ordini, team e percorso sono fittizi.</p>
                <button className="au-exit" onClick={exit}>
                  <Icon name="logout" size={16} /> Esci
                </button>
              </>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
