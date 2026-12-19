/**
 * Libreria di componenti controllati che la conversazione compone sullo schermo.
 * Nessun componente è generato a runtime: il "cervello" sceglie solo QUALI mostrare e con quali dati.
 * Stile neutro, tematizzato da variabili CSS (vedi blocks.css): ogni proposta li veste a modo suo.
 */
import { createContext, useContext, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Icon, LeafMark } from './brand';
import type { Block } from './brain';
import { CAREER, CATALOG, LANGUAGES, ORDER, PRODUCT, PROFILE_LABEL, TEAM, fmtTime, relDay, type Profile } from './data';

export interface BlockEnv {
  profile: Profile;
  name: string;
  /** "Accedi" dai permessi: torna alla schermata di accesso */
  onSignIn: () => void;
  /** tema dei componenti, serve anche ai pannelli che si aprono sopra la scena */
  scope: 'light' | 'dark' | 'orbit';
}
const Env = createContext<BlockEnv>({ profile: 'pubblico', name: '', onSignIn: () => {}, scope: 'light' });
export const BlockEnvProvider = Env.Provider;

const d = (i: number) => ({ ['--d' as string]: i }) as CSSProperties;

function Shell({ type, i, label, className = '', children }: { type: string; i: number; label: string; className?: string; children: ReactNode }) {
  return (
    <section className={`blk blk--${type} ${className}`} style={d(i)} aria-label={label}>
      {children}
    </section>
  );
}
const Eyebrow = ({ icon, children }: { icon: Parameters<typeof Icon>[0]['name']; children: ReactNode }) => (
  <span className="eyebrow">
    <Icon name={icon} size={14} /> {children}
  </span>
);

export function RenderBlock({ block, i }: { block: Block; i: number }) {
  const p = (block.props ?? {}) as Record<string, any>;
  switch (block.type) {
    case 'order-track':
      return <Track i={i} />;
    case 'order-summary':
      return <OrderSummary i={i} iv={!!p.iv} />;
    case 'order-eta':
      return <Eta i={i} />;
    case 'order-update':
      return <Update i={i} />;
    case 'contact':
      return <Contact i={i} big={!!p.big} team={p.team} />;
    case 'handoff-summary':
      return <HandoffSummary i={i} trail={p.trail ?? []} profile={p.profile} />;
    case 'product':
      return <Product i={i} initial={p.tab} />;
    case 'sources':
      return <Sources i={i} />;
    case 'catalog':
      return <Catalog i={i} />;
    case 'health':
      return <Health i={i} compact={!!p.compact} />;
    case 'team-kpi':
      return <TeamKpi i={i} />;
    case 'team-chart':
      return <TeamChart i={i} />;
    case 'team-members':
      return <TeamMembers i={i} />;
    case 'career-path':
      return <CareerPath i={i} compact={!!p.compact} />;
    case 'career-goals':
      return <CareerGoals i={i} />;
    case 'official-doc':
      return <OfficialDoc i={i} doc={p.doc} />;
    case 'permission':
      return <Permission i={i} need={p.need} />;
    case 'backoffice':
      return <Backoffice i={i} />;
    case 'languages':
      return <Languages i={i} />;
    case 'about':
      return <About i={i} compact={!!p.compact} />;
  }
}

/* ───────────── ordini ───────────── */

function Track({ i }: { i: number }) {
  const ms = ORDER.milestones;
  const cur = ms.findIndex((m) => m.current);
  return (
    <Shell type="track" i={i} label="Tracking spedizione" className="blk--feature">
      <header className="trk-head">
        <div>
          <span className="eyebrow eyebrow--on-feature">Spedizione · {ORDER.tracking}</span>
          <h3>
            {ORDER.from} <span className="trk-arrow">→</span> {ORDER.to}
          </h3>
        </div>
        <span className="pill pill--live">
          <span className="pulse" /> {ORDER.status}
        </span>
      </header>
      <svg className="trk-route" viewBox="0 0 640 120" preserveAspectRatio="none" aria-hidden>
        <path id={`trk-${i}`} d="M20 92 C 150 10, 250 118, 380 56 S 560 30, 620 40" className="trk-line" />
        <path d="M20 92 C 150 10, 250 118, 380 56 S 560 30, 620 40" className="trk-done" pathLength={1} style={{ ['--p' as string]: ORDER.progress }} />
        <circle r="5" className="trk-dot">
          <animateMotion dur="1.6s" fill="freeze" keyPoints={`0;${ORDER.progress}`} keyTimes="0;1" calcMode="spline" keySplines=".3 0 .2 1">
            <mpath href={`#trk-${i}`} />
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
    </Shell>
  );
}

function OrderSummary({ i, iv }: { i: number; iv: boolean }) {
  return (
    <Shell type="order" i={i} label="Stato ordine">
      <Eyebrow icon="box">Ordine #{ORDER.id}</Eyebrow>
      {iv && <p className="ord-client">Cliente · {ORDER.customer}</p>}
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
    </Shell>
  );
}

function Eta({ i }: { i: number }) {
  const R = 34;
  const C = 2 * Math.PI * R;
  return (
    <Shell type="eta" i={i} label="Consegna stimata">
      <Eyebrow icon="clock">Consegna stimata</Eyebrow>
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
    </Shell>
  );
}

function Update({ i }: { i: number }) {
  const u = ORDER.lastUpdate;
  return (
    <Shell type="update" i={i} label="Ultimo aggiornamento">
      <Eyebrow icon="truck">Ultimo aggiornamento</Eyebrow>
      <p className="big-num">
        {relDay(u.when)}, {fmtTime(u.when)}
      </p>
      <p className="txt">
        {u.text} di <strong>{u.place}</strong>
      </p>
      <p className="fine">{ORDER.courier} · dati dimostrativi</p>
    </Shell>
  );
}

const TEAMS = {
  cliente: { who: 'il servizio clienti', title: 'Servizio clienti Evergreen Life' },
  iv: { who: 'il supporto Incaricati', title: 'Supporto Incaricati di vendita' },
} as const;

function Contact({ i, big, team = 'cliente' }: { i: number; big: boolean; team?: 'cliente' | 'iv' }) {
  const { name } = useContext(Env);
  const [mode, setMode] = useState<'call' | 'mail'>('call');
  const [sent, setSent] = useState(false);
  const t = TEAMS[team] ?? TEAMS.cliente;
  return (
    <Shell type="contact" i={i} label="Contatto con una persona" className={big ? 'blk--contact-big' : ''}>
      <Eyebrow icon="person">Una persona, quando serve</Eyebrow>
      {!sent ? (
        <>
          <p className="ttl">{big ? `Ti metto in contatto con ${t.who}.` : t.title}</p>
          {big ? (
            <>
              <p className="txt muted">Passo il riepilogo di questa conversazione{name ? `, ${name}` : ''}: non dovrai ripetere nulla.</p>
              <div className="seg-mini" role="radiogroup" aria-label="Come preferisci essere ricontattato">
                <button type="button" role="radio" aria-checked={mode === 'call'} className={mode === 'call' ? 'on' : ''} onClick={() => setMode('call')}>
                  Richiamata
                </button>
                <button type="button" role="radio" aria-checked={mode === 'mail'} className={mode === 'mail' ? 'on' : ''} onClick={() => setMode('mail')}>
                  Email
                </button>
              </div>
            </>
          ) : (
            <p className="txt muted">Ti ricontatta una persona, con il riepilogo di quanto detto.</p>
          )}
          <button className="btn btn--line" onClick={() => setSent(true)}>
            {big ? 'Conferma il contatto' : 'Contattami'} <Icon name="arrow" size={16} />
          </button>
        </>
      ) : (
        <div className="ok" role="status">
          <span className="ok-check">
            <Icon name="check" size={18} />
          </span>
          <p>
            <strong>Richiesta registrata.</strong>
            <br />
            Ti ricontatteranno {mode === 'call' ? 'telefonicamente' : 'via email'}. <em>(simulazione)</em>
          </p>
        </div>
      )}
    </Shell>
  );
}

function HandoffSummary({ i, trail, profile }: { i: number; trail: string[]; profile: Profile }) {
  return (
    <Shell type="handoff" i={i} label="Riepilogo per l'operatore">
      <Eyebrow icon="doc">Riepilogo per l’operatore</Eyebrow>
      <ul className="dots">
        {trail.map((t, k) => (
          <li key={k} style={d(k)}>
            {t}
          </li>
        ))}
      </ul>
      <p className="fine">Profilo: {PROFILE_LABEL[profile]} · nessun dato sanitario condiviso</p>
    </Shell>
  );
}

/* ───────────── prodotti ───────────── */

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
      <rect x="47" y="8" width="26" height="22" rx="4" style={{ fill: 'var(--b-cap, #C8A96B)' }} />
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

function SourceRow({ s, k }: { s: (typeof PRODUCT.sources)[number]; k: number }) {
  return (
    <li style={d(k)}>
      <Icon name="doc" size={16} />
      <div>
        <strong>{s.title}</strong>
        <small>{s.detail}</small>
      </div>
      {s.url ? (
        <a className="src-open" href={s.url} target="_blank" rel="noreferrer noopener" aria-label={`Apri la fonte: ${s.title}`}>
          Apri <Icon name="arrow" size={13} />
        </a>
      ) : (
        <span className="tag tag--gold">{s.kind}</span>
      )}
    </li>
  );
}

type Tab = 'ingredienti' | 'uso' | 'fonte';
function Product({ i, initial = 'ingredienti' }: { i: number; initial?: Tab }) {
  const [tab, setTab] = useState<Tab>(initial);
  return (
    <Shell type="product" i={i} label="Scheda prodotto OLife">
      <div className="prd-visual">
        <div className="prd-halo" aria-hidden />
        <Bottle />
        <p className="prd-caption">Illustrazione · foto ufficiale da collegare</p>
      </div>
      <div className="prd-body">
        <Eyebrow icon="leaf">Scheda prodotto</Eyebrow>
        <h3>
          {PRODUCT.name} <em>{PRODUCT.line}</em>
        </h3>
        <p className="prd-format">
          {PRODUCT.format} · EAN {PRODUCT.ean}
        </p>
        <div className="tabs" role="tablist">
          {(
            [
              ['ingredienti', 'Ingredienti'],
              ['uso', 'Modalità d’uso'],
              ['fonte', 'Fonti'],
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
              <p className="fine">
                <Icon name="doc" size={13} /> Come in etichetta · scheda pubblica Open Food Facts · <em>da validare con la scheda ufficiale</em>
              </p>
            </>
          )}
          {tab === 'uso' && (
            <div className="uso">
              <p className="txt">
                Per la modalità d’uso riporto <strong>solo il testo ufficiale</strong> dell’etichetta o della scheda tecnica, senza riformularlo.
              </p>
              <Slot label="Testo ufficiale · da collegare alla scheda Evergreen Life" />
              <p className="fine">
                <Icon name="shield" size={13} /> CLAUD-IA non dà consigli medici: per esigenze personali rimanda al medico o al farmacista.
              </p>
            </div>
          )}
          {tab === 'fonte' && (
            <ul className="srcs">
              {PRODUCT.sources.map((s, k) => (
                <SourceRow key={s.title} s={s} k={k} />
              ))}
            </ul>
          )}
        </div>
      </div>
    </Shell>
  );
}

function Slot({ label }: { label: string }) {
  return (
    <div className="slot" aria-label={label}>
      <span />
      <span />
      <span />
      <em>{label}</em>
    </div>
  );
}

function Sources({ i }: { i: number }) {
  return (
    <Shell type="sources" i={i} label="Fonti">
      <Eyebrow icon="shield">Da dove arrivano le risposte</Eyebrow>
      <p className="lead">Solo contenuti approvati, con la fonte sempre in vista.</p>
      <ul className="srcs">
        {PRODUCT.sources.map((s, k) => (
          <SourceRow key={s.title} s={s} k={k} />
        ))}
      </ul>
    </Shell>
  );
}

function Catalog({ i }: { i: number }) {
  return (
    <Shell type="catalog" i={i} label="Linee di prodotto">
      <Eyebrow icon="leaf">Le linee Evergreen Life</Eyebrow>
      <div className="cat">
        {CATALOG.map((c, k) => (
          <article key={c.id} className={`cat-item cat-item--${c.tone}`} style={d(k)}>
            <div className="cat-visual" aria-hidden>
              {c.id === 'olife' ? <Bottle small /> : <Jar />}
            </div>
            <div>
              <small className="cat-kind">{c.kind}</small>
              <h4>{c.name}</h4>
              <p className="txt muted">{c.text}</p>
            </div>
          </article>
        ))}
      </div>
      <p className="fine">
        <Icon name="doc" size={13} /> Informazioni generali da fonti pubbliche · schede complete dal catalogo ufficiale, da collegare
      </p>
    </Shell>
  );
}

function Jar() {
  return (
    <svg viewBox="0 0 120 120" className="jar" aria-hidden>
      <rect x="26" y="30" width="68" height="16" rx="5" style={{ fill: 'var(--b-cap, #C8A96B)' }} />
      <rect x="20" y="44" width="80" height="58" rx="16" fill="#F7F3EA" stroke="#D9C397" />
      <path d="M48 82c3-12 10-18 24-21-3 12-10 18-24 21Z" fill="#8DA68A" />
    </svg>
  );
}

function Health({ i, compact }: { i: number; compact: boolean }) {
  return (
    <Shell type="health" i={i} label="Salute">
      <Eyebrow icon="shield">Salute e benessere</Eyebrow>
      <p className="ttl">{compact ? 'Per esigenze di salute, medico o farmacista.' : 'Per domande sulla salute, il riferimento è il tuo medico o il farmacista.'}</p>
      {!compact && (
        <p className="txt muted">
          CLAUD-IA non fornisce indicazioni terapeutiche né valuta effetti o interazioni. Può mostrarti etichetta e fonti ufficiali di un prodotto.
        </p>
      )}
    </Shell>
  );
}

/* ───────────── area Incaricati (dati fittizi) ───────────── */

function TeamKpi({ i }: { i: number }) {
  return (
    <Shell type="kpi" i={i} label="Il tuo team in sintesi">
      <div className="kpi">
        {TEAM.kpi.map((k, n) => (
          <div key={k.label} style={d(n)}>
            <small>{k.label}</small>
            <strong>{k.value}</strong>
            <span>{k.delta}</span>
          </div>
        ))}
      </div>
      <p className="fine">Dati dimostrativi · nella versione reale arrivano dal backoffice, filtrati dai permessi del tuo account</p>
    </Shell>
  );
}

function VolumeChart({ big = false }: { big?: boolean }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = big ? 720 : 440;
  const H = big ? 300 : 190;
  const pad = { l: 34, r: 56, t: 16, b: 26 };
  const max = 320;
  const n = TEAM.months.length;
  const bw = (W - pad.l - pad.r) / n;
  const y = (v: number) => pad.t + (H - pad.t - pad.b) * (1 - v / max);
  const x = (k: number) => pad.l + bw * k + bw / 2;
  const line = TEAM.personal.map((v, k) => `${k ? 'L' : 'M'}${x(k)} ${y(v)}`).join(' ');
  const last = n - 1;
  return (
    <div className="chart" onMouseLeave={() => setHover(null)}>
      <div className="legend" aria-hidden>
        <span>
          <i className="sw sw--team" /> Volume team
        </span>
        <span>
          <i className="sw sw--me" /> Volume personale
        </span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Volumi mensili in punti volume dimostrativi: team e personale">
        {[0, 100, 200, 300].map((g) => (
          <g key={g}>
            <line x1={pad.l} x2={W - pad.r} y1={y(g)} y2={y(g)} className="grid" />
            <text x={pad.l - 8} y={y(g) + 4} textAnchor="end" className="axis">
              {g}
            </text>
          </g>
        ))}
        {TEAM.team.map((v, k) => (
          <rect
            key={k}
            x={x(k) - bw * 0.26}
            width={bw * 0.52}
            y={y(v)}
            height={y(0) - y(v)}
            rx={4}
            className={`bar${hover === k ? ' on' : ''}`}
            style={d(k)}
          />
        ))}
        <path d={line} className="ln" />
        {TEAM.personal.map((v, k) => (
          <circle key={k} cx={x(k)} cy={y(v)} r={hover === k ? 5.5 : 4} className="pt" />
        ))}
        <text x={x(last) + bw * 0.3} y={y(TEAM.team[last]) + 4} className="dl">
          {TEAM.team[last]}
        </text>
        <text x={x(last) + 9} y={y(TEAM.personal[last]) + 16} className="dl">
          {TEAM.personal[last]}
        </text>
        {TEAM.months.map((m, k) => (
          <text key={m} x={x(k)} y={H - 6} textAnchor="middle" className="axis">
            {m}
          </text>
        ))}
        {TEAM.months.map((_, k) => (
          <rect key={`h${k}`} x={x(k) - bw / 2} y={pad.t} width={bw} height={H - pad.t - pad.b} fill="transparent" onMouseEnter={() => setHover(k)} onClick={() => setHover(k)} />
        ))}
      </svg>
      {hover !== null && (
        <div className="tip" style={{ left: `${(x(hover) / W) * 100}%` }}>
          <strong>{TEAM.months[hover]}</strong>
          <span>
            <i className="sw sw--team" /> Team {TEAM.team[hover]}
          </span>
          <span>
            <i className="sw sw--me" /> Personale {TEAM.personal[hover]}
          </span>
        </div>
      )}
    </div>
  );
}

function TeamChart({ i }: { i: number }) {
  const { scope } = useContext(Env);
  const [open, setOpen] = useState(false);
  return (
    <Shell type="chart" i={i} label="Andamento dei volumi">
      <div className="blk-head">
        <Eyebrow icon="route">Andamento · {TEAM.period}</Eyebrow>
        <button className="icon-btn" onClick={() => setOpen(true)} aria-label="Espandi il grafico">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden>
            <path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7" />
          </svg>
        </button>
      </div>
      <VolumeChart />
      <p className="fine">Punti volume dimostrativi (pv demo): unità fittizia, nessun valore economico</p>
      {open &&
        createPortal(
          <div className={`blk-scope blk-scope--${scope} blk-overlay`} role="dialog" aria-modal="true" aria-label="Andamento dei volumi, vista estesa" onClick={() => setOpen(false)}>
            <div className="blk-overlay-card" onClick={(e) => e.stopPropagation()}>
              <div className="blk-head">
                <Eyebrow icon="route">Andamento · {TEAM.period}</Eyebrow>
                <button className="icon-btn" onClick={() => setOpen(false)} aria-label="Chiudi">
                  ✕
                </button>
              </div>
              <VolumeChart big />
              <table className="tbl">
                <caption>Valori in punti volume dimostrativi</caption>
                <thead>
                  <tr>
                    <th>Mese</th>
                    {TEAM.months.map((m) => (
                      <th key={m}>{m}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th>Team</th>
                    {TEAM.team.map((v, k) => (
                      <td key={k}>{v}</td>
                    ))}
                  </tr>
                  <tr>
                    <th>Personale</th>
                    {TEAM.personal.map((v, k) => (
                      <td key={k}>{v}</td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>,
          document.body,
        )}
    </Shell>
  );
}

function TeamMembers({ i }: { i: number }) {
  return (
    <Shell type="members" i={i} label="Persone del team">
      <Eyebrow icon="person">Il tuo team</Eyebrow>
      <ul className="mem">
        {TEAM.members.map((m, k) => (
          <li key={m.name} style={d(k)} className={m.status === 'Da seguire' ? 'warn' : ''}>
            <span className="mem-av">{m.name[0]}</span>
            <div>
              <strong>{m.name}</strong>
              <small>dal {m.since}</small>
            </div>
            <span className="mem-st">
              {m.status === 'Da seguire' && <Icon name="clock" size={12} />} {m.status}
            </span>
            <span className="mem-n">{m.orders} ord.</span>
          </li>
        ))}
      </ul>
    </Shell>
  );
}

function CareerPath({ i, compact }: { i: number; compact: boolean }) {
  const cur = CAREER.current;
  return (
    <Shell type="career" i={i} label="Percorso di carriera" className={compact ? '' : 'blk--feature'}>
      <Eyebrow icon="route">Il tuo percorso</Eyebrow>
      {!compact && (
        <h3 className="car-title">
          {CAREER.levels[cur]} <span>→ {CAREER.levels[cur + 1]}</span>
        </h3>
      )}
      <ol className="car">
        {CAREER.levels.map((l, k) => (
          <li key={l} className={k < cur ? 'done' : k === cur ? 'cur' : ''} style={{ ...d(k), ['--p' as string]: k === cur ? CAREER.progress : k < cur ? 1 : 0 }}>
            <span className="car-node">{k + 1}</span>
            {!compact && <small>{l}</small>}
          </li>
        ))}
      </ol>
      <p className="fine">Livelli segnaposto · il piano reale sarà collegato ai documenti ufficiali Evergreen Life</p>
    </Shell>
  );
}

function CareerGoals({ i }: { i: number }) {
  return (
    <Shell type="goals" i={i} label="Prossimi obiettivi">
      <Eyebrow icon="spark">Per il prossimo traguardo</Eyebrow>
      <ul className="goals">
        {CAREER.goals.map((g, k) => (
          <li key={g.label} style={{ ...d(k), ['--p' as string]: g.now / g.target }}>
            <div className="goal-top">
              <strong>{g.label}</strong>
              <span>
                {g.now} / {g.target} {g.unit}
              </span>
            </div>
            <span className="goal-bar" />
          </li>
        ))}
      </ul>
    </Shell>
  );
}

const DOCS = {
  plan: { title: 'Piano marketing ufficiale', kind: 'Documento riservato IV', note: 'Il documento approvato va collegato qui: CLAUD-IA lo cita, non lo riscrive.' },
  conditions: { title: 'Condizioni di vendita e di reso', kind: 'Documento ufficiale', note: 'Il testo approvato va collegato qui: CLAUD-IA lo cita, non lo riassume.' },
} as const;

function OfficialDoc({ i, doc = 'plan' }: { i: number; doc?: keyof typeof DOCS }) {
  const D = DOCS[doc] ?? DOCS.plan;
  return (
    <Shell type="doc" i={i} label={D.title}>
      <Eyebrow icon="doc">{D.kind}</Eyebrow>
      <div className="doc">
        <div className="doc-sheet" aria-hidden>
          <LeafMark size={16} />
          <span />
          <span />
          <span />
          <span />
        </div>
        <div>
          <p className="ttl">{D.title}</p>
          <p className="txt muted">{D.note}</p>
          <button className="btn btn--line" disabled title="Fonte ufficiale da collegare">
            Apri il documento · da collegare
          </button>
        </div>
      </div>
    </Shell>
  );
}

function Permission({ i, need }: { i: number; need: 'login' | 'iv' }) {
  const { onSignIn, profile } = useContext(Env);
  return (
    <Shell type="perm" i={i} label="Accesso richiesto">
      <Eyebrow icon="shield">{need === 'login' ? 'Dati personali protetti' : 'Area riservata'}</Eyebrow>
      <p className="ttl">{need === 'login' ? 'Gli ordini sono visibili solo dopo l’accesso con il tuo account.' : 'Quest’area è riservata agli Incaricati di vendita.'}</p>
      <p className="txt muted">
        {need === 'login'
          ? 'CLAUD-IA non legge dati personali finché non sai chi sei: è il sistema, non l’assistente, a stabilire cosa puoi vedere.'
          : `Il tuo account (${PROFILE_LABEL[profile]}) non ha questo permesso. Nella versione reale i permessi arrivano dal backend aziendale.`}
      </p>
      {need === 'login' && (
        <button className="btn btn--solid" onClick={onSignIn}>
          Accedi <Icon name="arrow" size={16} />
        </button>
      )}
    </Shell>
  );
}

function Backoffice({ i }: { i: number }) {
  return (
    <Shell type="perm" i={i} label="Dati economici">
      <Eyebrow icon="shield">Dati economici</Eyebrow>
      <p className="ttl">Guadagni e provvigioni restano nel backoffice ufficiale.</p>
      <p className="txt muted">CLAUD-IA non mostra, calcola o stima importi: li trovi solo nell’area riservata del backoffice Evergreen Life.</p>
      <button className="btn btn--line" disabled title="Collegamento al backoffice da configurare">
        Vai al backoffice · da collegare
      </button>
    </Shell>
  );
}

function Languages({ i }: { i: number }) {
  return (
    <Shell type="lang" i={i} label="Lingue">
      <Eyebrow icon="globe">Lingue · per tutti i personaggi</Eyebrow>
      <ul className="lng">
        {LANGUAGES.map((l, k) => (
          <li key={l.code} className={l.on ? 'on' : ''} style={d(k)}>
            <span className="lng-code">{l.code}</span>
            {l.name}
            <small>{l.on ? 'Attiva' : 'In arrivo'}</small>
          </li>
        ))}
      </ul>
    </Shell>
  );
}

function About({ i, compact }: { i: number; compact: boolean }) {
  return (
    <Shell type="about" i={i} label="Chi è CLAUD-IA">
      <Eyebrow icon="spark">Trasparenza</Eyebrow>
      <ul className="dots">
        <li>Assistente virtuale basata su intelligenza artificiale</li>
        <li>Aspetto ispirato a Claudia Pesle, generato con IA</li>
        {!compact && <li>Voce sintetica generica, solo se la attivi</li>}
        {!compact && <li>In questa demo il riconoscimento delle richieste è simulato</li>}
        <li>Per tutto ciò che non è verificato, una persona</li>
      </ul>
    </Shell>
  );
}
