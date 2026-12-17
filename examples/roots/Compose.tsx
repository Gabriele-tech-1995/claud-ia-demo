/**
 * Le composizioni di Roots: ogni tipo di domanda impagina la risposta in modo diverso.
 * Prodotto = showroom editoriale; ordine = il racconto di un viaggio; percorso dell'incaricato = crescita leggibile.
 * Tutti i dati personali, di ordine e di attività sono FITTIZI e dichiarati come dimostrativi.
 */
import { useState, type ReactNode } from 'react';
import { CAREER, CATALOG, ORDER, PRODUCT, SPECIALISTS, TEAM, fmtDay, fmtDayLong, fmtTime, type Session, type SpeakerId } from '../shared-ui/data';
import type { Turn } from '../shared-ui/useConversation';
import type { Kind } from './answers';

const SITE = 'https://www.evergreenlife.it/';

/** sottotitoli: la battuta in corso, sotto a chi parla */
export function Spoken({ turn, live, name }: { turn: Turn; live: boolean; name: (id: SpeakerId) => string }) {
  if (live && turn.phase === 'thinking')
    return (
      <div className="rt-spoken" aria-live="polite">
        <p className="rt-think">
          <i /> <i /> <i />
        </p>
      </div>
    );
  const k = live ? turn.seg : turn.reply.segments.length - 1;
  const s = turn.reply.segments[k];
  const text = live && turn.phase !== 'done' ? s.text.slice(0, turn.chars) : s.text;
  return (
    <div className="rt-spoken" aria-live="polite">
      <p className={`rt-line${s.by !== 'claudia' ? ' rt-line--sp' : ''}`}>
        <b>
          {name(s.by)}
          {s.by !== 'claudia' && <small>, {SPECIALISTS[s.by].role.toLowerCase()} (personaggio in progettazione)</small>}
        </b>
        <span>{text}</span>
      </p>
    </div>
  );
}

interface Props {
  turn: Turn;
  live: boolean;
  kind: Kind;
  session: Session;
  ask: (q: string) => void;
  bottle: string;
  branch: string;
  photo: string;
}

export function Composition(p: Props) {
  const { turn, live, kind } = p;
  // la pagina si compone appena Claudia ha capito la domanda: mentre lei introduce, il contenuto è già lì
  const visible = !live || turn.phase !== 'thinking';
  if (!visible) return <div className="cp cp-wait" aria-hidden />;
  switch (kind) {
    case 'product':
      return <Product {...p} />;
    case 'catalog':
      return <Lines {...p} />;
    case 'sources':
      return <Sources />;
    case 'order':
      return <Journey {...p} />;
    case 'orderHelp':
      return <OrderHelp {...p} />;
    case 'path':
      return <Path {...p} />;
    case 'science':
      return <Science />;
    default:
      return <Extras {...p} />;
  }
}

const More = ({ children }: { children: ReactNode }) => <div className="cp-more">{children}</div>;
const Demo = ({ children = 'Dati dimostrativi' }: { children?: ReactNode }) => <p className="cp-demo">{children}</p>;

/* ───────────── prodotto: uno showroom editoriale ───────────── */

function Product({ turn, ask }: Props) {
  const usage = turn.reply.intent === 'usage';
  return (
    <article className={`cp cp-product${usage ? ' cp-product--use' : ''}`}>
      <div className="cp-body">
        <h2>{PRODUCT.name}</h2>
        <p className="cp-lede">
          {PRODUCT.line}. {PRODUCT.format}.
        </p>
        <section className="cp-sec cp-sec--ingr">
          <h3>Cosa contiene</h3>
          <ol>
            {PRODUCT.ingredients.map((i) => (
              <li key={i.name} className={i.key ? 'key' : ''}>
                <span>
                  {i.name}
                  {i.note && <small> ({i.note})</small>}
                </span>
              </li>
            ))}
          </ol>
          <p className="cp-note">Dalla scheda pubblica del prodotto, da validare con l’etichetta ufficiale.</p>
        </section>
        <section className="cp-sec cp-sec--use">
          <h3>Come si usa</h3>
          <p>Si legge dall’etichetta ufficiale, che in questa demo non è ancora collegata. Per esigenze personali: medico o farmacista.</p>
        </section>
        <section className="cp-sec">
          <h3>Fonti</h3>
          <ul className="cp-src">
            {PRODUCT.sources.map((s) => (
              <li key={s.title}>
                {s.url ? (
                  <a href={s.url} target="_blank" rel="noreferrer noopener">
                    {s.title}
                  </a>
                ) : (
                  <span>{s.title}</span>
                )}
                <small>{s.kind.replace(' · ', ', ')}</small>
              </li>
            ))}
          </ul>
        </section>
        <More>
          <button onClick={() => ask(usage ? 'Che cosa contiene OLife?' : 'Come si usa OLife?')}>{usage ? 'Gli ingredienti' : 'Come si usa'}</button>
          <button onClick={() => ask('Quali linee di prodotto avete?')}>Le altre linee</button>
        </More>
      </div>
    </article>
  );
}

function Lines({ ask, bottle }: Props) {
  return (
    <article className="cp cp-lines">
      {CATALOG.map((l) => (
        <section key={l.id} className={`cp-linea cp-linea--${l.id}`}>
          {l.id === 'olife' && <img src={bottle} alt="" />}
          <div>
            <p className="cp-lede">{l.kind}</p>
            <h2>{l.name}</h2>
            <p>{l.text}</p>
            {l.id === 'olife' && (
              <More>
                <button onClick={() => ask('Che cosa contiene OLife?')}>Apri la scheda di OLife</button>
              </More>
            )}
          </div>
        </section>
      ))}
      <p className="cp-note">Solo informazioni generali: le schede complete arriveranno dal catalogo ufficiale.</p>
    </article>
  );
}

function Sources() {
  return (
    <article className="cp cp-sources">
      <h2>Le fonti</h2>
      <ol>
        {PRODUCT.sources.map((s) => (
          <li key={s.title}>
            <h3>
              {s.url ? (
                <a href={s.url} target="_blank" rel="noreferrer noopener">
                  {s.title}
                </a>
              ) : (
                s.title
              )}
            </h3>
            <p>{s.detail}</p>
            <small>{s.kind.replace(' · ', ', ')}</small>
          </li>
        ))}
      </ol>
      <p className="cp-note">In questa demo solo la scheda pubblica è collegata; le fonti ufficiali verranno agganciate nella versione reale.</p>
    </article>
  );
}

/* ───────────── ordine: il racconto di un viaggio ───────────── */

function Journey({ session, ask }: Props) {
  const iv = session.profile === 'iv';
  const steps = ORDER.milestones;
  const cur = steps.findIndex((m) => m.current);
  return (
    <article className="cp cp-journey">
      <header>
        <p className="cp-lede">
          Ordine n. {ORDER.id}
          {iv && `, di ${ORDER.customer}`}
        </p>
        <h2>
          In viaggio verso <em>{ORDER.to}</em>
        </h2>
        <p className="cp-eta">
          Arrivo previsto <strong>{fmtDayLong(ORDER.eta)}</strong>, tra le {ORDER.etaWindow.replace(' – ', ' e le ')}.
        </p>
      </header>

      <ol className="cp-road" style={{ ['--done' as string]: cur / (steps.length - 1) }}>
        {steps.map((m, k) => (
          <li key={m.id} className={m.current ? 'now' : m.done ? 'done' : ''}>
            <i aria-hidden />
            <strong>{m.label}</strong>
            <span>{m.place}</span>
            <small>{m.when ? `${fmtDay(m.when)}, ${fmtTime(m.when)}` : k === steps.length - 1 ? `previsto ${fmtDay(ORDER.eta)}` : 'in arrivo'}</small>
          </li>
        ))}
      </ol>

      <dl className="cp-facts">
        <div>
          <dt>Ultimo aggiornamento</dt>
          <dd>
            {ORDER.lastUpdate.text}, {ORDER.lastUpdate.place}
            <small>
              {fmtDay(ORDER.lastUpdate.when)}, {fmtTime(ORDER.lastUpdate.when)}
            </small>
          </dd>
        </div>
        <div>
          <dt>Corriere</dt>
          <dd>
            {ORDER.courier}
            <small>Codice {ORDER.tracking}</small>
          </dd>
        </div>
        <div>
          <dt>Nel pacco</dt>
          <dd>
            {ORDER.items.map((i) => `${i.qty} × ${i.name}`).join(', ')}
            <small>{ORDER.items[0].format}</small>
          </dd>
        </div>
        <div>
          <dt>Da, a</dt>
          <dd>
            {ORDER.from}
            <small>verso {ORDER.to}</small>
          </dd>
        </div>
      </dl>
      <More>
        <button onClick={() => ask('Ho un problema con la consegna')}>Qualcosa non va con la consegna</button>
        <button onClick={() => ask('Vorrei parlare con una persona')}>Parla con l’assistenza</button>
      </More>
      <Demo>Ordine, corriere e date sono dimostrativi.</Demo>
    </article>
  );
}

function OrderHelp(p: Props) {
  return (
    <article className="cp cp-help">
      <h2>Ti affianco una persona</h2>
      <p className="cp-lede">
        Ordine n. {ORDER.id}: {ORDER.items.map((i) => `${i.qty} × ${i.name}`).join(', ')}, in viaggio verso {ORDER.to}.
      </p>
      <p>Resi e rimborsi seguono le condizioni di vendita ufficiali, che in questa demo non sono ancora collegate: per questo la pratica la apre un operatore, con il riepilogo già pronto.</p>
      <Contact iv={p.session.profile === 'iv'} />
      <Demo>Ordine e contatto sono dimostrativi.</Demo>
    </article>
  );
}

/* ───────────── incaricati: il mio percorso Evergreen ───────────── */

function Line({ values, labels, title, unit }: { values: number[]; labels: string[]; title: string; unit: string }) {
  const W = 320, H = 150, L = 8, R = 46, T = 18, Bm = 26;
  const lo = Math.min(...values) * 0.82, hi = Math.max(...values) * 1.04;
  const x = (k: number) => L + (k * (W - L - R)) / (values.length - 1);
  const y = (v: number) => T + (1 - (v - lo) / (hi - lo)) * (H - T - Bm);
  const pts = values.map((v, k) => `${x(k).toFixed(1)},${y(v).toFixed(1)}`);
  const last = values.length - 1;
  const delta = values[last] - values[last - 1];
  return (
    <figure className="cp-chart">
      <figcaption>
        <strong>{title}</strong>
        <span>
          {delta >= 0 ? '+' : ''}
          {delta} rispetto a {labels[last - 1].toLowerCase()} ({delta >= 0 ? '+' : ''}
          {Math.round((delta / values[last - 1]) * 100)}%)
        </span>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${title}: ${values.map((v, k) => `${labels[k]} ${v}`).join(', ')} ${unit}`}>
        <line x1={L} x2={W - R} y1={H - Bm} y2={H - Bm} className="axis" />
        <polygon className="area" points={`${L},${H - Bm} ${pts.join(' ')} ${x(last)},${H - Bm}`} />
        <polyline className="line" points={pts.join(' ')} />
        {values.map((v, k) => (
          <g key={k}>
            <circle cx={x(k)} cy={y(v)} r={k === last ? 4.5 : 2.6} className={k === last ? 'dot now' : 'dot'} />
            <text x={x(k)} y={H - 8} textAnchor={k === 0 ? 'start' : 'middle'} className="tick">
              {labels[k]}
            </text>
            {k !== last && k % 2 === 0 && (
              <text x={x(k)} y={y(v) - 9} textAnchor={k === 0 ? 'start' : 'middle'} className="val">
                {v}
              </text>
            )}
          </g>
        ))}
        <text x={x(last) + 9} y={y(values[last]) + 5} className="val now">
          {values[last]}
        </text>
      </svg>
      <small>{unit}</small>
    </figure>
  );
}

function Path({ turn, session, ask }: Props) {
  const focus = turn.reply.intent; // team | career | marketing
  const now = TEAM.personal[TEAM.personal.length - 1];
  const next = CAREER.levels[CAREER.current + 1];
  const month = new Date().toLocaleDateString('it-IT', { month: 'long' });
  const growth = (
    <section className="cp-sec cp-growth" key="g">
      <h3>L’andamento, sei mesi</h3>
      <div className="cp-charts">
        <Line values={TEAM.personal} labels={TEAM.months} title="Il tuo volume" unit="punti volume dimostrativi" />
        <Line values={TEAM.team} labels={TEAM.months} title="Il volume del team" unit="punti volume dimostrativi" />
      </div>
    </section>
  );
  const team = (
    <section className="cp-sec cp-team" key="t">
      <h3>Il tuo team</h3>
      <dl className="cp-kpi">
        {TEAM.kpi.map((k) => (
          <div key={k.label}>
            <dd>{k.value}</dd>
            <dt>{k.label}</dt>
            <small>{k.delta}</small>
          </div>
        ))}
      </dl>
      <ul className="cp-people">
        {TEAM.members.map((m) => (
          <li key={m.name} className={m.status === 'Da seguire' ? 'care' : ''}>
            <strong>{m.name}</strong>
            <span>{m.status}</span>
            <small>{m.orders === 0 ? 'nessun ordine questo mese' : `${m.orders} ordini questo mese`}</small>
          </li>
        ))}
      </ul>
    </section>
  );
  const career = (
    <section className="cp-sec cp-career" key="c">
      <h3>Verso il {next}</h3>
      <div className="cp-levels" style={{ ['--at' as string]: (CAREER.current + CAREER.progress) / (CAREER.levels.length - 1) }}>
        <i aria-hidden />
        <ol>
          {CAREER.levels.map((l, k) => (
            <li key={l} className={k < CAREER.current ? 'done' : k === CAREER.current ? 'now' : k === CAREER.current + 1 ? 'next' : ''}>
              <span>{k + 1}</span>
            </li>
          ))}
        </ol>
      </div>
      <ul className="cp-goals">
        {CAREER.goals.map((g) => (
          <li key={g.label}>
            <span>
              {g.label}
              <strong>
                {g.now} su {g.target}
                {g.unit ? ` ${g.unit.replace('pv demo', 'punti')}` : ''}
              </strong>
            </span>
            <i style={{ ['--v' as string]: g.now / g.target }} />
            <small>{g.target - g.now > 0 ? `ne mancano ${g.target - g.now}` : 'raggiunto'}</small>
          </li>
        ))}
      </ul>
    </section>
  );
  const plan = (
    <section className="cp-sec cp-plan" key="p">
      <h3>Il piano marketing</h3>
      <p>Il piano si legge dal documento ufficiale approvato, che in questa demo non è collegato: qui non viene riassunto, né vengono stimati compensi. Quello che vedi sono solo i tuoi progressi dimostrativi.</p>
    </section>
  );
  const order = focus === 'team' ? [team, growth, career] : focus === 'career' ? [career, growth, team] : [plan, career, growth];
  return (
    <article className="cp cp-path">
      <header>
        <p className="cp-lede">Il tuo percorso Evergreen, {month}</p>
        <h2>
          <b>{now}</b> punti volume, {CAREER.levels[CAREER.current]}
        </h2>
        <p className="cp-eta">
          Sei al <strong>{Math.round(CAREER.progress * 100)}%</strong> della strada verso il {next}
          {session.name ? `, ${session.name}` : ''}.
        </p>
      </header>
      {order}
      <More>
        {focus !== 'team' && <button onClick={() => ask('Come sta andando il mio team?')}>Il mio team</button>}
        {focus !== 'career' && <button onClick={() => ask('Cosa mi manca per la prossima qualifica?')}>La prossima qualifica</button>}
        {focus !== 'marketing' && <button onClick={() => ask('Come funziona il piano marketing?')}>Il piano marketing</button>}
      </More>
      <Demo>Volumi, livelli, persone e obiettivi sono dimostrativi: non rappresentano il piano ufficiale né promesse di guadagno.</Demo>
    </article>
  );
}

/* ───────────── il comitato scientifico ───────────── */

function Science() {
  return (
    <article className="cp cp-science">
      <h2>Comitato scientifico</h2>
      <p className="cp-lede">Qui preferisco non riassumere a memoria.</p>
      <p>Quando la fonte ufficiale sarà collegata troverai qui componenti, ruoli e ricerche, ciascuno con il proprio documento.</p>
      <ul className="cp-src">
        <li>
          <a href={SITE} target="_blank" rel="noreferrer noopener">
            Il sito ufficiale di Evergreen Life
          </a>
          <small>la fonte da consultare oggi</small>
        </li>
      </ul>
      <Contact />
    </article>
  );
}

/* ───────────── quando basta la parola: contatti e permessi ───────────── */

function Contact({ iv = false }: { iv?: boolean }) {
  const [sent, setSent] = useState(false);
  return (
    <aside className="cp-contact">
      <h3>{iv ? 'Supporto Incaricati' : 'Servizio clienti'}</h3>
      <p>Una persona di Evergreen Life riprende da dove siamo arrivati, con il riepilogo della conversazione.</p>
      <button onClick={() => setSent(true)} disabled={sent}>
        {sent ? 'Richiesta registrata (simulata)' : 'Chiedi di essere ricontattato'}
      </button>
      <small>
        Contatto dimostrativo: nessun dato viene inviato. I recapiti ufficiali sono sul{' '}
        <a href={SITE} target="_blank" rel="noreferrer noopener">
          sito
        </a>
        .
      </small>
    </aside>
  );
}

function Extras({ turn, live, session }: Props) {
  const r = turn.reply;
  const iv = session.profile === 'iv';
  const restricted = r.topic[0] === 'Area riservata';
  const needLogin = r.intent === 'order' && session.profile === 'pubblico';
  const contact = restricted || needLogin || r.uncertain || ['health', 'human', 'earnings'].includes(r.intent);
  const segs = live ? r.segments.slice(0, turn.seg + 1) : r.segments;
  const done = !live || turn.phase === 'done';
  return (
    <article className="cp cp-extras">
      {/* quando basta la parola, la risposta è ciò che dice */}
      <div className="cp-said">
        {segs.map((s, k) => (
          <p key={k}>{live && k === turn.seg && !done ? s.text.slice(0, turn.chars) : s.text}</p>
        ))}
      </div>
      {done && (restricted || needLogin) && (
        <p className="cp-lock">{needLogin ? 'Per vedere un ordine serve accedere con il proprio account: dal menu in alto puoi uscire e rientrare come Cliente.' : 'Quest’area si apre con un profilo da Incaricato alle vendite: in questa demo puoi uscire e rientrare scegliendolo.'}</p>
      )}
      {done && contact && <Contact iv={iv} />}
    </article>
  );
}
