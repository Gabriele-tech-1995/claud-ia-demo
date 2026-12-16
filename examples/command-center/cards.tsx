/** Moduli che emergono nello spazio del Command Center. Dati da ./data (fittizi o da validare, vedi note). */
import { useState, type CSSProperties, type ReactNode } from 'react';
import { Icon } from './brand';
import { IV_TEAM, ORDER, PRODUCT, fmtTime, relDay, type Profile } from './data';

const d = (i: number) => ({ ['--d' as string]: i }) as CSSProperties;

function Card({ i, className = '', children, label }: { i: number; className?: string; children: ReactNode; label: string }) {
  return (
    <section className={`card ${className}`} style={d(i)} aria-label={label}>
      {children}
    </section>
  );
}

/* ───────────── ORDINI ───────────── */

export function TrackingCard({ i }: { i: number }) {
  const ms = ORDER.milestones;
  const cur = ms.findIndex((m) => m.current);
  return (
    <Card i={i} className="card--hero trk" label="Tracking spedizione">
      <header className="trk-head">
        <div>
          <span className="eyebrow eyebrow--light">Spedizione · {ORDER.tracking}</span>
          <h3>
            {ORDER.from} <span className="trk-arrow">→</span> {ORDER.to}
          </h3>
        </div>
        <span className="pill pill--live">
          <span className="pulse" /> {ORDER.status}
        </span>
      </header>

      {/* rotta astratta: niente mappe di terzi, solo il percorso */}
      <svg className="trk-route" viewBox="0 0 640 120" preserveAspectRatio="none" aria-hidden>
        <defs>
          <linearGradient id="trkDone" x1="0" x2="1">
            <stop offset="0" stopColor="#D9C397" stopOpacity=".5" />
            <stop offset="1" stopColor="#E8D7AE" />
          </linearGradient>
        </defs>
        <path id="trkPath" d="M20 92 C 150 10, 250 118, 380 56 S 560 30, 620 40" className="trk-line" />
        <path d="M20 92 C 150 10, 250 118, 380 56 S 560 30, 620 40" className="trk-done" stroke="url(#trkDone)" pathLength={1} style={{ ['--p' as string]: ORDER.progress }} />
        <circle r="5" className="trk-dot">
          <animateMotion dur="1.6s" fill="freeze" keyPoints={`0;${ORDER.progress}`} keyTimes="0;1" calcMode="spline" keySplines=".3 0 .2 1">
            <mpath href="#trkPath" />
          </animateMotion>
        </circle>
        <circle cx="20" cy="92" r="4" className="trk-end" />
        <circle cx="620" cy="40" r="4" className="trk-end trk-end--to" />
      </svg>

      <ol className="trk-steps">
        {ms.map((m, k) => (
          <li key={m.id} className={`${m.done ? 'done' : ''}${m.current ? ' cur' : ''}`} style={d(k)}>
            <span className="trk-node" />
            <strong>{m.label}</strong>
            <small>{m.when ? `${relDay(m.when)} · ${fmtTime(m.when)}` : k === cur + 1 ? 'Prossimo' : '—'}</small>
            <small className="trk-place">{m.place}</small>
          </li>
        ))}
      </ol>
    </Card>
  );
}

export function OrderCard({ i, profile }: { i: number; profile: Profile }) {
  return (
    <Card i={i} className="ord" label="Stato ordine">
      <span className="eyebrow">
        <Icon name="box" size={14} /> Ordine #{ORDER.id}
      </span>
      {profile === 'iv' && <p className="ord-client">Cliente · {ORDER.customer}</p>}
      <ul className="ord-items">
        {ORDER.items.map((it) => (
          <li key={it.name}>
            <span className="ord-bottle" aria-hidden />
            <div>
              <strong>{it.name}</strong>
              <small>{it.format}</small>
            </div>
            <span className="ord-qty">× {it.qty}</span>
          </li>
        ))}
      </ul>
      <dl className="ord-meta">
        <div>
          <dt>Ordinato</dt>
          <dd>{relDay(ORDER.placedAt)}</dd>
        </div>
        <div>
          <dt>Pagamento</dt>
          <dd>
            <Icon name="check" size={13} /> {ORDER.payment}
          </dd>
        </div>
      </dl>
    </Card>
  );
}

export function EtaCard({ i }: { i: number }) {
  const R = 34;
  const C = 2 * Math.PI * R;
  return (
    <Card i={i} className="eta" label="Consegna stimata">
      <span className="eyebrow">
        <Icon name="clock" size={14} /> Consegna stimata
      </span>
      <div className="eta-body">
        <svg width="84" height="84" viewBox="0 0 84 84" className="eta-ring" aria-hidden>
          <circle cx="42" cy="42" r={R} className="eta-track" />
          <circle cx="42" cy="42" r={R} className="eta-fill" strokeDasharray={C} style={{ ['--off' as string]: C * (1 - ORDER.progress) }} />
          <text x="42" y="47" textAnchor="middle">
            {Math.round(ORDER.progress * 100)}%
          </text>
        </svg>
        <div>
          <p className="eta-day">{ORDER.eta.toLocaleDateString('it-IT', { weekday: 'long' })}</p>
          <p className="eta-date">{ORDER.eta.toLocaleDateString('it-IT', { day: 'numeric', month: 'long' })}</p>
          <p className="eta-win">{ORDER.etaWindow}</p>
        </div>
      </div>
    </Card>
  );
}

export function UpdateCard({ i }: { i: number }) {
  const u = ORDER.lastUpdate;
  return (
    <Card i={i} className="upd" label="Ultimo aggiornamento">
      <span className="eyebrow">
        <Icon name="truck" size={14} /> Aggiornamento
      </span>
      <p className="upd-when">
        {relDay(u.when)}, {fmtTime(u.when)}
      </p>
      <p className="upd-text">
        {u.text} di <strong>{u.place}</strong>
      </p>
      <p className="upd-by">{ORDER.courier} · dati dimostrativi</p>
    </Card>
  );
}

export function ContactCard({ i, big = false, name }: { i: number; big?: boolean; name: string }) {
  const [mode, setMode] = useState<'call' | 'mail'>('call');
  const [sent, setSent] = useState(false);
  return (
    <Card i={i} className={`cnt${big ? ' cnt--big' : ''}`} label="Contatto con una persona">
      <span className="eyebrow">
        <Icon name="person" size={14} /> Assistenza umana
      </span>
      {!sent ? (
        <>
          <p className="cnt-title">{big ? 'Ti metto in contatto con il servizio clienti.' : 'Preferisci parlare con una persona?'}</p>
          {big && (
            <>
              <p className="cnt-sub">Passo a un operatore il riepilogo di questa conversazione{name ? `, ${name}` : ''}: non dovrai ripetere nulla.</p>
              <div className="cnt-modes" role="radiogroup" aria-label="Come preferisci essere ricontattato">
                <button type="button" role="radio" aria-checked={mode === 'call'} className={mode === 'call' ? 'on' : ''} onClick={() => setMode('call')}>
                  Richiamata
                </button>
                <button type="button" role="radio" aria-checked={mode === 'mail'} className={mode === 'mail' ? 'on' : ''} onClick={() => setMode('mail')}>
                  Email
                </button>
              </div>
            </>
          )}
          <button className="btn btn--ghost" onClick={() => setSent(true)}>
            {big ? 'Contatta l’assistenza' : 'Contattaci'} <Icon name="arrow" size={16} />
          </button>
        </>
      ) : (
        <div className="cnt-ok" role="status">
          <span className="cnt-check">
            <Icon name="check" size={18} />
          </span>
          <p>
            <strong>Richiesta registrata.</strong>
            <br />
            Un operatore ti ricontatterà {mode === 'call' ? 'telefonicamente' : 'via email'}. <em>(simulazione)</em>
          </p>
        </div>
      )}
    </Card>
  );
}

export function ProductTeaser({ i, onOpen }: { i: number; onOpen: () => void }) {
  return (
    <Card i={i} className="tsr" label="Prodotto nell'ordine">
      <div className="tsr-bottle" aria-hidden>
        <Bottle small />
      </div>
      <div className="tsr-text">
        <span className="eyebrow">Nel tuo ordine</span>
        <p>
          <strong>{PRODUCT.name}</strong> · {PRODUCT.line}
        </p>
        <div className="tsr-chips">
          <span>Ingredienti</span>
          <span>Modalità d’uso</span>
          <span>Fonte</span>
        </div>
      </div>
      <button className="btn btn--round" onClick={onOpen} aria-label="Apri la scheda prodotto">
        <Icon name="arrow" size={18} />
      </button>
    </Card>
  );
}

export function LockedCard({ i, onSwitch }: { i: number; onSwitch: () => void }) {
  return (
    <Card i={i} className="lck" label="Accesso richiesto">
      <span className="eyebrow">
        <Icon name="shield" size={14} /> Dati personali protetti
      </span>
      <p className="lck-title">Gli ordini sono visibili solo dopo l’accesso come cliente.</p>
      <p className="lck-sub">CLAUD-IA adatta ciò che mostra al profilo: dal profilo Pubblico non legge dati di ordini o spedizioni.</p>
      <button className="btn btn--dark" onClick={onSwitch}>
        Passa al profilo Cliente <Icon name="arrow" size={16} />
      </button>
    </Card>
  );
}

export function IvCard({ i }: { i: number }) {
  return (
    <Card i={i} className="ivc" label="I tuoi clienti">
      <span className="eyebrow">
        <Icon name="route" size={14} /> I tuoi clienti · questa settimana
      </span>
      <div className="ivc-stats">
        <div>
          <strong>{IV_TEAM.inTransit}</strong>
          <small>ordini in viaggio</small>
        </div>
        <div>
          <strong>{IV_TEAM.deliveredWeek}</strong>
          <small>consegnati</small>
        </div>
        <div>
          <strong>{IV_TEAM.toFollow}</strong>
          <small>da seguire</small>
        </div>
      </div>
    </Card>
  );
}

/* ───────────── PRODOTTO ───────────── */

export function Bottle({ small = false }: { small?: boolean }) {
  return (
    <svg viewBox="0 0 120 240" className={`bottle${small ? ' bottle--s' : ''}`} aria-hidden>
      <defs>
        <linearGradient id="bGlass" x1="0" x2="1">
          <stop offset="0" stopColor="#1B4A32" />
          <stop offset=".45" stopColor="#2F6B47" />
          <stop offset=".7" stopColor="#24573A" />
          <stop offset="1" stopColor="#123423" />
        </linearGradient>
        <linearGradient id="bShine" x1="0" x2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset=".5" stopColor="#fff" stopOpacity=".35" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect x="47" y="8" width="26" height="22" rx="4" fill="#C8A96B" />
      <path d="M50 30h20v18c0 6 18 14 18 34v138a12 12 0 0 1-12 12H44a12 12 0 0 1-12-12V82c0-20 18-28 18-34Z" fill="url(#bGlass)" />
      <rect x="40" y="70" width="8" height="150" rx="4" fill="url(#bShine)" />
      <rect x="38" y="118" width="44" height="64" rx="6" fill="#F7F3EA" />
      <path d="M50 160c3-12 10-20 22-24-2 12-9 20-22 24Z" fill="#2F6B47" />
      <text x="60" y="134" textAnchor="middle" fontSize="11" fontFamily="Cormorant Garamond, serif" fill="#16231B" fontWeight="600">
        OLife
      </text>
      <text x="60" y="176" textAnchor="middle" fontSize="5.5" fontFamily="Inter Variable, sans-serif" fill="#5D6B61" letterSpacing=".8">
        1 L
      </text>
    </svg>
  );
}

type Tab = 'ingredienti' | 'uso' | 'fonte';

export function ProductPanel({ i, initial = 'ingredienti' }: { i: number; initial?: Tab }) {
  const [tab, setTab] = useState<Tab>(initial);
  return (
    <Card i={i} className="prd" label="Scheda prodotto OLife">
      <div className="prd-visual">
        <div className="prd-halo" aria-hidden />
        <Bottle />
        <p className="prd-caption">Illustrazione · non è la confezione reale</p>
      </div>
      <div className="prd-body">
        <span className="eyebrow">
          <Icon name="leaf" size={14} /> Scheda prodotto
        </span>
        <h3>
          {PRODUCT.name} <em>{PRODUCT.line}</em>
        </h3>
        <p className="prd-format">{PRODUCT.format}</p>

        <div className="tabs" role="tablist">
          {(
            [
              ['ingredienti', 'Ingredienti'],
              ['uso', 'Modalità d’uso'],
              ['fonte', 'Fonte ufficiale'],
            ] as [Tab, string][]
          ).map(([id, label]) => (
            <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>
              {label}
            </button>
          ))}
        </div>

        <div className="tab-body" key={tab}>
          {tab === 'ingredienti' && (
            <>
              <ul className="ing">
                {PRODUCT.ingredients.map((g, k) => (
                  <li key={g.name} className={g.key ? 'key' : ''} style={d(k)}>
                    {g.key && <Icon name="leaf" size={13} />}
                    {g.name}
                    {g.note && <small>{g.note}</small>}
                  </li>
                ))}
              </ul>
              <p className="src-line">
                <Icon name="doc" size={13} /> Come riportato in etichetta · scheda pubblica Open Food Facts · <em>da validare con la scheda ufficiale</em>
              </p>
            </>
          )}
          {tab === 'uso' && (
            <div className="uso">
              <p>
                Per la modalità d’uso riporto <strong>solo il testo ufficiale</strong> dell’etichetta o della scheda tecnica, senza riformularlo.
              </p>
              <div className="uso-slot" aria-label="Testo ufficiale da collegare">
                <span />
                <span />
                <span />
                <em>Testo ufficiale · da collegare alla scheda Evergreen Life</em>
              </div>
              <p className="uso-warn">
                <Icon name="shield" size={13} /> CLAUD-IA non dà consigli medici: per esigenze personali rimanda al medico o al farmacista.
              </p>
            </div>
          )}
          {tab === 'fonte' && <SourcesList />}
        </div>
      </div>
    </Card>
  );
}

export function SourcesList() {
  return (
    <ul className="srcs">
      {PRODUCT.sources.map((s, k) => (
        <li key={s.title} style={d(k)}>
          <Icon name="doc" size={16} />
          <div>
            <strong>{s.title}</strong>
            <small>{s.detail}</small>
          </div>
          <span className={`tag${s.kind.startsWith('Ufficiale') ? ' tag--gold' : ''}`}>{s.kind}</span>
        </li>
      ))}
    </ul>
  );
}

export function SourcesCard({ i }: { i: number }) {
  return (
    <Card i={i} className="src" label="Fonti">
      <span className="eyebrow">
        <Icon name="shield" size={14} /> Da dove arrivano le risposte
      </span>
      <p className="src-lead">Rispondo solo a partire da contenuti approvati, e ti dico sempre quale fonte ho usato.</p>
      <SourcesList />
    </Card>
  );
}

export function LanguageCard({ i }: { i: number }) {
  const langs = [
    ['IT', 'Italiano', 'Attivo'],
    ['EN', 'English', 'In arrivo'],
    ['DE', 'Deutsch', 'In arrivo'],
    ['RO', 'Română', 'In arrivo'],
    ['BG', 'Български', 'In arrivo'],
  ];
  return (
    <Card i={i} className="lng" label="Multilingua">
      <span className="eyebrow">
        <Icon name="globe" size={14} /> Multilingua · evoluzione
      </span>
      <ul>
        {langs.map(([c, n, s], k) => (
          <li key={c} className={k === 0 ? 'on' : ''} style={d(k)}>
            <span className="lng-code">{c}</span>
            {n}
            <small>{s}</small>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function CapabilitiesCard({ i, onAsk }: { i: number; onAsk: (q: string) => void }) {
  const items: [string, string, Parameters<typeof Icon>[0]['name']][] = [
    ['Dov’è il mio ordine 45821?', 'Ordini e spedizioni', 'truck'],
    ['Cosa contiene OLife?', 'Prodotti e ingredienti', 'leaf'],
    ['Vorrei parlare con una persona', 'Assistenza umana', 'person'],
  ];
  return (
    <Card i={i} className="cap" label="Cosa posso fare">
      <span className="eyebrow">
        <Icon name="spark" size={14} /> Posso aiutarti con
      </span>
      <div className="cap-list">
        {items.map(([q, l, ic]) => (
          <button key={q} onClick={() => onAsk(q)}>
            <Icon name={ic} size={18} />
            <span>
              <strong>{l}</strong>
              <small>«{q}»</small>
            </span>
          </button>
        ))}
      </div>
    </Card>
  );
}
