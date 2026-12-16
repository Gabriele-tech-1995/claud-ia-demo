/**
 * CLAUD-IA — Command Center.
 * Spazio immersivo senza sidebar: il personaggio a sinistra, l'orbita delle capacità, il palcoscenico delle risposte
 * a destra e la barra comandi in basso. Conversazione SIMULATA (nessun modello linguistico, nessun backend).
 */
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { ClaudiaAvatar, useAvatarEvent, type AvatarController } from '../../src/index';
import { CLAUDIA_FALLBACK_SRC } from '../../src/config/bundled';
import { Icon, LeafMark, OliveBranch, Wordmark } from './brand';
import {
  CapabilitiesCard,
  ContactCard,
  EtaCard,
  IvCard,
  LanguageCard,
  LockedCard,
  OrderCard,
  ProductPanel,
  ProductTeaser,
  SourcesCard,
  TrackingCard,
  UpdateCard,
} from './cards';
import {
  CAPABILITIES,
  INTENT_CAPS,
  ORDER,
  PROFILES,
  SUGGESTIONS,
  detectIntent,
  fmtDayLong,
  type Capability,
  type Intent,
  type Profile,
  type Session,
} from './data';

interface Turn {
  id: number;
  q: string;
  intent: Intent;
  reply: string;
  phase: 'thinking' | 'speaking' | 'done';
  /** per le richieste sul prodotto: quale scheda aprire */
  tab?: 'ingredienti' | 'uso' | 'fonte';
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const greetingWord = () => {
  const h = new Date().getHours();
  return h < 13 ? 'Buongiorno' : h < 18 ? 'Buon pomeriggio' : 'Buonasera';
};

function replyFor(intent: Intent, profile: Profile, name: string): string {
  const hub = ORDER.lastUpdate.place;
  const eta = fmtDayLong(ORDER.eta);
  switch (intent) {
    case 'order':
      if (profile === 'pubblico')
        return 'Lo stato di un ordine è un dato personale: posso mostrartelo solo dopo l’accesso come cliente.';
      if (profile === 'iv')
        return `L’ordine ${ORDER.id} di ${ORDER.customer} è in viaggio: è partito da ${ORDER.from} e ora è al centro di smistamento di ${hub}. Arriva ${eta}, tra le 9 e le 13.`;
      return `Il tuo ordine ${ORDER.id} è in viaggio: è partito da ${ORDER.from} e ora è al centro di smistamento di ${hub}. Arriva ${eta}, tra le 9 e le 13.`;
    case 'product':
      return 'OLife è l’infuso di foglie d’olivo di Evergreen Life. Ecco gli ingredienti come riportati in etichetta, con la fonte da cui li ho presi.';
    case 'usage':
      return 'Per la modalità d’uso riporto solo il testo ufficiale dell’etichetta: in questa demo la scheda non è ancora collegata, quindi non improvviso.';
    case 'sources':
      return 'Rispondo solo partendo da contenuti approvati e ti indico sempre la fonte. Ecco quelle collegate a OLife.';
    case 'human':
      return `Certo${name ? `, ${name}` : ''}. Ti metto in contatto con una persona del servizio clienti e le passo il riepilogo di quello che ci siamo detti.`;
    case 'language':
      return 'Per ora parlo italiano. Inglese, tedesco, rumeno e bulgaro sono previsti nelle prossime versioni: l’interfaccia è già pronta per accoglierli.';
    case 'hello':
      return `Ciao${name ? ` ${name}` : ''}! Posso seguirti su ordini, spedizioni e prodotti. Da dove partiamo?`;
    default:
      return 'Su questo non ho una fonte ufficiale, quindi preferisco non rispondere. Posso aiutarti con ordini, prodotti o metterti in contatto con una persona.';
  }
}

const CRUMB: Record<Intent, string[]> = {
  order: ['Ordini', `#${ORDER.id}`, 'Tracking'],
  product: ['Prodotti', 'OLife', 'Ingredienti'],
  usage: ['Prodotti', 'OLife', 'Modalità d’uso'],
  sources: ['Fonti ufficiali'],
  human: ['Assistenza', 'Operatore'],
  language: ['Impostazioni', 'Lingua'],
  hello: ['Benvenuto'],
  unknown: ['Fuori ambito'],
};

export function CommandCenter({
  avatar,
  session,
  onProfile,
  onExit,
}: {
  avatar: AvatarController;
  session: Session;
  onProfile: (p: Profile) => void;
  onExit: () => void;
}) {
  const { name, profile } = session;
  const [ready, setReady] = useState(avatar.isLoaded('greet') && avatar.isLoaded('idle'));
  const [progress, setProgress] = useState(0);
  const [present, setPresent] = useState(false); // il personaggio è "materializzato"
  const [welcome, setWelcome] = useState('');
  const [turn, setTurn] = useState<Turn | null>(null);
  const [shown, setShown] = useState(0); // caratteri della risposta già "detti"
  const [trail, setTrail] = useState<string[]>([]);
  const [input, setInput] = useState('');
  const [menu, setMenu] = useState<null | 'profile' | 'lang'>(null);
  const [leaving, setLeaving] = useState(false);
  const turnId = useRef(0);
  const busy = turn !== null && turn.phase !== 'done';
  const inputRef = useRef<HTMLInputElement>(null);

  useAvatarEvent(avatar, 'progress', (e) => setProgress(e.loaded / Math.max(1, e.total)));
  useAvatarEvent(avatar, 'ready', () => setReady(true));
  // rientro dopo un'uscita: le clip sono già in memoria e 'ready' potrebbe non ripetersi
  useEffect(() => {
    if (ready) return;
    const t = setInterval(() => {
      if (avatar.isLoaded('greet') && avatar.isLoaded('idle')) setReady(true);
    }, 400);
    return () => clearInterval(t);
  }, [avatar, ready]);

  // ingresso: il personaggio si materializza e saluta, il testo di benvenuto "viene detto" con lei
  useEffect(() => {
    if (!ready) return;
    let alive = true;
    const text = `${greetingWord()}${name ? `, ${name}` : ''}.`;
    (async () => {
      await sleep(250);
      if (!alive) return;
      setPresent(true);
      avatar.setSpeaking(false);
      const greet = avatar.setState('GREETING');
      for (let k = 1; k <= text.length && alive; k++) {
        setWelcome(text.slice(0, k));
        await sleep(55);
      }
      await greet;
      if (alive && avatar.state === 'GREETING') void avatar.setState('IDLE');
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  // la risposta compare a voce di testo mentre lei parla
  useEffect(() => {
    if (!turn || turn.phase !== 'speaking') return;
    if (shown >= turn.reply.length) {
      avatar.setSpeaking(false);
      void avatar.setState('IDLE');
      setTurn((t) => (t && t.id === turn.id ? { ...t, phase: 'done' } : t));
      return;
    }
    const ch = turn.reply[shown];
    const t = setTimeout(() => setShown((s) => s + 1), /[.,:;!?]/.test(ch) ? 110 : 17);
    return () => clearTimeout(t);
  }, [turn, shown, avatar]);

  const ask = useCallback(
    async (raw: string) => {
      const q = raw.trim();
      if (!q || leaving) return;
      const intent = detectIntent(q);
      const id = ++turnId.current;
      const tab = intent === 'usage' ? 'uso' : intent === 'sources' ? 'fonte' : 'ingredienti';
      setInput('');
      setMenu(null);
      setShown(0);
      setTrail((tr) => [...tr, q].slice(-6));
      setTurn({ id, q, intent, reply: replyFor(intent, profile, name), phase: 'thinking', tab });
      avatar.setSpeaking(false);
      if (intent === 'unknown') {
        void avatar.setState('UNCERTAIN');
        await sleep(2300);
      } else {
        void avatar.setState('THINKING');
        await sleep(1700);
      }
      if (turnId.current !== id) return;
      void avatar.setState('SPEAKING');
      avatar.setSpeaking(true);
      setTurn((t) => (t && t.id === id ? { ...t, phase: 'speaking' } : t));
    },
    [avatar, profile, name, leaving],
  );

  // mentre l'utente scrive, lei ascolta
  const onType = (v: string) => {
    setInput(v);
    if (busy || !present) return;
    if (v && avatar.state === 'IDLE') void avatar.setState('LISTENING');
    if (!v && avatar.state === 'LISTENING') void avatar.setState('IDLE');
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void ask(input);
  };

  const exit = async () => {
    setLeaving(true);
    setMenu(null);
    turnId.current++;
    avatar.setSpeaking(false);
    await Promise.race([avatar.setState('GOODBYE'), sleep(3400)]);
    onExit();
  };

  const switchProfile = (p: Profile) => {
    setMenu(null);
    if (p === profile) return;
    onProfile(p);
    setTurn(null);
    setTrail([]);
  };

  const active: Capability[] = turn ? INTENT_CAPS[turn.intent] : [];
  const phase = turn?.phase ?? 'idle';
  const speaking = turn && turn.phase !== 'thinking';
  const crumbs = turn ? CRUMB[turn.intent] : ['Panoramica'];
  const profileLabel = PROFILES.find((p) => p.id === profile)!.label;

  return (
    <div className={`cc${leaving ? ' cc--leave' : ''}`} data-phase={phase} data-turn={turn ? '1' : '0'} data-present={present ? '1' : '0'}>
      <div className="cc-grain" aria-hidden />
      <div className="cc-light" aria-hidden />
      <OliveBranch className="cc-branch" />

      {/* ── barra superiore: niente menu laterale, solo contesto ── */}
      <header className="cc-top">
        <Wordmark sub="CLAUD-IA · Command Center" />
        <nav className="crumbs" aria-label="Contesto della conversazione">
          <span>Command Center</span>
          {crumbs.map((c, k) => (
            <span key={`${turn?.id ?? 0}-${k}`} className="crumb" style={{ ['--d' as string]: k }}>
              {c}
            </span>
          ))}
        </nav>
        <div className="cc-tools">
          <span className="ai-badge" title="CLAUD-IA è un assistente virtuale basato su intelligenza artificiale">
            <span className="dot" /> <span className="ai-long">Assistente virtuale · </span>IA
          </span>
          <div className="pop-wrap">
            <button className="tool" onClick={() => setMenu(menu === 'lang' ? null : 'lang')} aria-expanded={menu === 'lang'}>
              <Icon name="globe" size={16} /> IT
            </button>
            {menu === 'lang' && (
              <div className="pop" role="menu">
                <button className="on" role="menuitem" onClick={() => setMenu(null)}>
                  Italiano <small>attivo</small>
                </button>
                {['English', 'Deutsch', 'Română', 'Български'].map((l) => (
                  <button key={l} role="menuitem" onClick={() => void ask(`Can you speak ${l}?`)}>
                    {l} <small>in arrivo</small>
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="pop-wrap">
            <button className="tool tool--profile" onClick={() => setMenu(menu === 'profile' ? null : 'profile')} aria-expanded={menu === 'profile'}>
              <span className="who">{(name || profileLabel).charAt(0)}</span>
              <span className="who-text">
                <strong>{name || 'Ospite'}</strong>
                <small>{profileLabel}</small>
              </span>
            </button>
            {menu === 'profile' && (
              <div className="pop" role="menu">
                <p className="pop-title">Cambia profilo demo</p>
                {PROFILES.map((p) => (
                  <button key={p.id} role="menuitem" className={p.id === profile ? 'on' : ''} onClick={() => switchProfile(p.id)}>
                    {p.label} <small>{p.hint}</small>
                  </button>
                ))}
              </div>
            )}
          </div>
          <button className="tool tool--icon" onClick={() => void exit()} title="Esci" aria-label="Esci">
            <Icon name="logout" size={17} />
          </button>
        </div>
      </header>

      {/* ── orbita delle capacità attorno al personaggio ── */}
      <div className="orbit" aria-label="Cosa sa fare CLAUD-IA">
        <span className="ring ring--1" aria-hidden />
        <span className="ring ring--2" aria-hidden />
        <span className="ring ring--3" aria-hidden />
        <span className="sweep" aria-hidden />
        {CAPABILITIES.map((c, k) => {
          const a = -66 + (132 / (CAPABILITIES.length - 1)) * k;
          return (
            <button
              key={c.id}
              className={`node${active.includes(c.id) ? ' on' : ''}`}
              style={{ ['--a' as string]: `${a}deg`, ['--k' as string]: k }}
              onClick={() => void ask(c.ask)}
              disabled={leaving}
              title={`Chiedi: «${c.ask}»`}
            >
              <span className="node-dot" />
              <span className="node-label">{c.label}</span>
            </button>
          );
        })}
      </div>

      {/* ── il personaggio ── */}
      <div className="cc-figure">
        <div className="cc-floor" aria-hidden />
        <ClaudiaAvatar controller={avatar} fallbackSrc={CLAUDIA_FALLBACK_SRC} className="cc-canvas" />
      </div>
      {!ready && (
        <div className="cc-loading" role="status">
          <span className="cc-loading-bar" style={{ ['--p' as string]: progress }} />
          CLAUD-IA sta arrivando…
        </div>
      )}

      {/* ── palcoscenico delle risposte ── */}
      <main className="stage" aria-live="polite">
        {!turn && (
          <div className="welcome">
            <p className="kicker">
              <LeafMark size={14} /> Il tuo spazio Evergreen Life
            </p>
            <h1 aria-label={welcome}>
              {welcome || ' '}
              <span className="caret" />
            </h1>
            <p className={`welcome-lead${present ? ' in' : ''}`}>
              Sono <strong>CLAUD-IA</strong>, l’assistente virtuale di Evergreen Life. Seguo i tuoi ordini, ti racconto i prodotti con le loro fonti
              e, quando serve, ti passo a una persona.
            </p>
            <div className={`welcome-tiles${present ? ' in' : ''}`}>
              <button className="wt wt--dark" onClick={() => void ask(SUGGESTIONS[profile][0].includes('ordine') ? SUGGESTIONS[profile][0] : 'Dov’è il mio ordine 45821?')}>
                <span className="wt-top">
                  <Icon name="truck" size={18} />
                  {profile !== 'pubblico' && (
                    <span className="pill pill--live">
                      <span className="pulse" /> In viaggio
                    </span>
                  )}
                </span>
                <strong>{profile === 'pubblico' ? 'Segui un ordine' : `Ordine #${ORDER.id}`}</strong>
                <small>{profile === 'pubblico' ? 'Accesso cliente richiesto' : `Arriva ${fmtDayLong(ORDER.eta)}`}</small>
              </button>
              <button className="wt" onClick={() => void ask('Cosa contiene OLife?')}>
                <span className="wt-top">
                  <Icon name="leaf" size={18} />
                </span>
                <strong>OLife</strong>
                <small>Ingredienti, uso e fonti</small>
              </button>
              <button className="wt wt--line" onClick={() => void ask('Vorrei parlare con una persona')}>
                <span className="wt-top">
                  <Icon name="person" size={18} />
                </span>
                <strong>Una persona</strong>
                <small>Servizio clienti</small>
              </button>
            </div>
          </div>
        )}

        {turn && (
          <article className="turn" key={turn.id}>
            <p className="turn-q">
              <span className="turn-who">Tu</span> {turn.q}
            </p>

            {turn.phase === 'thinking' ? (
              <div className="thinking" role="status">
                <span className="think-orb" aria-hidden />
                <span>
                  {turn.intent === 'unknown' ? 'Cerco una fonte affidabile' : 'Consulto'}
                  {active.length > 0 && (
                    <>
                      {' '}
                      <strong>{active.map((a) => CAPABILITIES.find((c) => c.id === a)!.label).join(' · ')}</strong>
                    </>
                  )}
                </span>
                <span className="think-dots" aria-hidden>
                  <i />
                  <i />
                  <i />
                </span>
              </div>
            ) : (
              <p className="turn-a">
                <span className="turn-who turn-who--ai">
                  <LeafMark size={12} /> CLAUD-IA
                </span>
                <span className="turn-text">
                  {turn.reply.slice(0, shown)}
                  {turn.phase === 'speaking' && <span className="caret" />}
                </span>
              </p>
            )}

            {speaking && <Modules turn={turn} profile={profile} name={name} trail={trail} onAsk={ask} onProfile={switchProfile} />}
          </article>
        )}
      </main>

      {/* ── barra comandi ── */}
      <form className={`cmd${busy ? ' cmd--busy' : ''}`} onSubmit={submit}>
        <div className="cmd-sugg" aria-label="Domande suggerite">
          {SUGGESTIONS[profile].map((s) => (
            <button type="button" key={s} onClick={() => void ask(s)} disabled={leaving}>
              {s}
            </button>
          ))}
        </div>
        <div className="cmd-bar">
          <LeafMark size={20} className="cmd-leaf" />
          <input
            ref={inputRef}
            value={input}
            onChange={(e) => onType(e.target.value)}
            placeholder="Chiedi a CLAUD-IA…  es. «Dov’è il mio ordine 45821?»"
            aria-label="Scrivi la tua domanda a CLAUD-IA"
            disabled={leaving}
          />
          <button type="button" className="cmd-mic" title="Comando vocale: in arrivo" aria-label="Comando vocale (in arrivo)" disabled>
            <Icon name="mic" size={18} />
          </button>
          <button type="submit" className="cmd-send" aria-label="Invia" disabled={!input.trim() || leaving}>
            <Icon name="arrow" size={18} />
          </button>
        </div>
      </form>

      <footer className="cc-foot">Ambiente dimostrativo · risposte simulate · dati di ordini fittizi · personaggio e video generati con IA</footer>
    </div>
  );
}

function Modules({
  turn,
  profile,
  name,
  trail,
  onAsk,
  onProfile,
}: {
  turn: Turn;
  profile: Profile;
  name: string;
  trail: string[];
  onAsk: (q: string) => void;
  onProfile: (p: Profile) => void;
}) {
  const g = (span: number) => ({ gridColumn: `span ${span}` });
  switch (turn.intent) {
    case 'order':
      if (profile === 'pubblico')
        return (
          <div className="grid">
            <div style={g(4)}>
              <LockedCard i={0} onSwitch={() => onProfile('cliente')} />
            </div>
            <div style={g(2)}>
              <ContactCard i={1} name={name} />
            </div>
          </div>
        );
      return (
        <div className="grid">
          <div style={g(6)}>
            <TrackingCard i={0} />
          </div>
          <div style={g(2)}>
            <OrderCard i={1} profile={profile} />
          </div>
          <div style={g(2)}>
            <EtaCard i={2} />
          </div>
          <div style={g(2)}>{profile === 'iv' ? <IvCard i={3} /> : <UpdateCard i={3} />}</div>
          <div style={g(4)}>
            <ProductTeaser i={4} onOpen={() => onAsk('Cosa contiene OLife?')} />
          </div>
          <div style={g(2)}>
            <ContactCard i={5} name={name} />
          </div>
        </div>
      );
    case 'product':
    case 'usage':
      return (
        <div className="grid">
          <div style={g(6)}>
            <ProductPanel i={0} initial={turn.tab} />
          </div>
        </div>
      );
    case 'sources':
      return (
        <div className="grid">
          <div style={g(4)}>
            <SourcesCard i={0} />
          </div>
          <div style={g(2)}>
            <ContactCard i={1} name={name} />
          </div>
        </div>
      );
    case 'human':
      return (
        <div className="grid">
          <div style={g(3)}>
            <ContactCard i={0} big name={name} />
          </div>
          <div style={g(3)}>
            <section className="card hnd" style={{ ['--d' as string]: 1 }} aria-label="Riepilogo per l'operatore">
              <span className="eyebrow">
                <Icon name="doc" size={14} /> Riepilogo per l’operatore
              </span>
              <ul>
                {trail.map((t, k) => (
                  <li key={k}>{t}</li>
                ))}
              </ul>
              <p className="hnd-note">Profilo: {PROFILES.find((p) => p.id === profile)!.label} · nessun dato sanitario condiviso</p>
            </section>
          </div>
        </div>
      );
    case 'language':
      return (
        <div className="grid">
          <div style={g(3)}>
            <LanguageCard i={0} />
          </div>
          <div style={g(3)}>
            <CapabilitiesCard i={1} onAsk={onAsk} />
          </div>
        </div>
      );
    default:
      return (
        <div className="grid">
          <div style={g(4)}>
            <CapabilitiesCard i={0} onAsk={onAsk} />
          </div>
          <div style={g(2)}>
            <ContactCard i={1} name={name} />
          </div>
        </div>
      );
  }
}
