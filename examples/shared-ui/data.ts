/**
 * Dati condivisi dalle due proposte (Command Center e Aura).
 *
 * - Account, ordini, team e percorso sono FITTIZI: nessun dato reale di clienti, incaricati o corrieri.
 * - La struttura di livelli e i "punti volume" sono SEGNAPOSTO dimostrativi: non riproducono il piano marketing
 *   reale di Evergreen Life, che andrà collegato ai documenti ufficiali.
 * - Gli ingredienti di OLife sono quelli della scheda pubblica Open Food Facts (EAN 8032668660007):
 *   vanno validati con la scheda tecnica ufficiale prima di qualsiasi uso reale.
 * - Modalità d'uso, prezzi, guadagni e indicazioni salutistiche NON sono inventati.
 */

export type Profile = 'pubblico' | 'cliente' | 'iv';

export const PROFILE_LABEL: Record<Profile, string> = { pubblico: 'Pubblico', cliente: 'Cliente', iv: 'Incaricato di vendita' };

export interface Session {
  name: string;
  profile: Profile;
  email: string;
}

/**
 * Account simulati. Nella versione reale è il backend a stabilire chi è l'utente e cosa può vedere:
 * qui l'interfaccia non offre alcun selettore di ruolo, il profilo deriva solo dall'account con cui si entra.
 *  - iv@evergreen.demo (o un indirizzo che inizia per "iv." / contiene "marco") → Incaricato di vendita
 *  - qualsiasi altro indirizzo → Cliente
 *  - "Entra come ospite" → Pubblico
 */
export function signIn(login: string): Session {
  const email = login.trim().toLowerCase();
  const local = email.split('@')[0] ?? '';
  if (/^iv([._\-0-9]|$)/.test(local) || local.includes('marco')) return { name: 'Marco', profile: 'iv', email };
  const raw = local.split(/[._\-\s0-9]+/)[0] ?? '';
  const clean = raw.replace(/[^a-zà-ÿ]/g, '');
  const name = clean.length >= 2 && clean !== 'cliente' && clean !== 'demo' ? clean[0].toUpperCase() + clean.slice(1) : 'Giulia';
  return { name, profile: 'cliente', email: email || 'cliente@evergreen.demo' };
}
export const GUEST: Session = { name: '', profile: 'pubblico', email: '' };

const DAY = 86_400_000;
const today = new Date();
const at = (offsetDays: number, h: number, m: number) => {
  const d = new Date(today.getTime() + offsetDays * DAY);
  d.setHours(h, m, 0, 0);
  return d;
};
export const fmtDay = (d: Date) => d.toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' });
export const fmtDayLong = (d: Date) => d.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
export const fmtTime = (d: Date) => d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
export const relDay = (d: Date) => {
  const diff = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date(today).setHours(0, 0, 0, 0)) / DAY);
  if (diff === 0) return 'Oggi';
  if (diff === -1) return 'Ieri';
  if (diff === 1) return 'Domani';
  return fmtDay(d);
};

export interface Milestone {
  id: string;
  label: string;
  place: string;
  when: Date | null;
  done: boolean;
  current?: boolean;
}

export const ORDER = {
  id: '45821',
  status: 'In viaggio',
  placedAt: at(-3, 18, 24),
  customer: 'Giulia R.',
  items: [{ name: 'OLife', format: 'Flacone 1 L', qty: 2 }],
  payment: 'Confermato',
  courier: 'Corriere espresso',
  tracking: 'EVG-45821-IT',
  from: 'San Giovanni al Natisone',
  fromShort: 'UD',
  to: 'Milano',
  toShort: 'MI',
  eta: at(2, 9, 0),
  etaWindow: '9:00 – 13:00',
  progress: 0.64,
  lastUpdate: { when: at(0, 7, 42), text: 'Arrivato al centro di smistamento', place: 'Bologna' },
  milestones: [
    { id: 'conf', label: 'Confermato', place: 'Online', when: at(-3, 18, 24), done: true },
    { id: 'prep', label: 'Preparato', place: 'Magazzino · UD', when: at(-2, 11, 5), done: true },
    { id: 'part', label: 'Partito', place: 'San Giovanni al Natisone', when: at(-1, 16, 30), done: true },
    { id: 'hub', label: 'Smistamento', place: 'Bologna', when: at(0, 7, 42), done: true, current: true },
    { id: 'cons', label: 'In consegna', place: 'Milano', when: null, done: false },
    { id: 'ok', label: 'Consegnato', place: 'Milano', when: null, done: false },
  ] as Milestone[],
};

/** solo profilo IV: vista d'insieme dei propri clienti (fittizia) */
export const IV_TEAM = { inTransit: 3, deliveredWeek: 7, toFollow: 1 };

export const PRODUCT = {
  name: 'OLife',
  line: 'Infuso di foglie d’olivo',
  format: 'Flacone 1 L',
  ean: '8032668660007',
  ingredients: [
    { name: 'Estratto acquoso di foglie d’olivo', key: true },
    { name: 'Estratto acquoso di fiori di calendula', key: true },
    { name: 'Fruttosio' },
    { name: 'Glicerolo' },
    { name: 'Sorbato di potassio', note: 'conservante' },
    { name: 'Acido citrico' },
    { name: 'Aromi naturali' },
  ] as { name: string; key?: boolean; note?: string }[],
  sources: [
    { title: 'Etichetta del prodotto', detail: 'Elenco ingredienti come riportato in confezione', kind: 'Ufficiale · da collegare', url: '' },
    {
      title: 'Scheda pubblica Open Food Facts',
      detail: 'EAN 8032668660007 · usata in questa demo',
      kind: 'Pubblica · da validare',
      url: 'https://world.openfoodfacts.org/product/8032668660007',
    },
    { title: 'Scheda tecnica Evergreen Life', detail: 'Fonte di riferimento per modalità d’uso e avvertenze', kind: 'Ufficiale · da collegare', url: '' },
  ],
};

/** linee pubbliche: solo informazioni generali verificate (marchio OLIFE, linea cosmetica Mediterranean Secret) */
export const CATALOG = [
  {
    id: 'olife',
    name: 'OLife',
    kind: 'Integratori e infusi',
    text: 'La linea a base di foglie d’olivo: il flacone OLife è l’infuso di foglie d’olivo dell’azienda friulana.',
    tone: 'green',
  },
  {
    id: 'ms',
    name: 'Mediterranean Secret',
    kind: 'Cosmetica',
    text: 'La linea cosmetica di Evergreen Life. Le schede dei singoli prodotti saranno collegate dal catalogo ufficiale.',
    tone: 'cream',
  },
] as const;

/* ───────────── area Incaricati di vendita (tutto fittizio) ───────────── */

export const TEAM = {
  period: 'Ultimi 6 mesi',
  kpi: [
    { label: 'Clienti attivi', value: 18, delta: '+3 rispetto al mese scorso' },
    { label: 'Ordini del mese', value: 27, delta: '+5' },
    { label: 'Persone nel team', value: 6, delta: '1 nuova questo mese' },
  ],
  /** volumi mensili in "punti volume (demo)": unità fittizia, nessun valore economico */
  months: ['Lug', 'Ago', 'Set', 'Ott', 'Nov', 'Dic'],
  personal: [62, 58, 74, 81, 96, 108],
  team: [180, 165, 210, 236, 262, 298],
  members: [
    { name: 'Anna B.', since: '2024', status: 'Attiva', orders: 6 },
    { name: 'Davide C.', since: '2025', status: 'Attivo', orders: 4 },
    { name: 'Elisa M.', since: '2025', status: 'Da seguire', orders: 0 },
    { name: 'Paolo R.', since: '2023', status: 'Attivo', orders: 7 },
    { name: 'Sara T.', since: '2026', status: 'Nuova', orders: 2 },
  ],
};

export const CAREER = {
  levels: ['Livello 1', 'Livello 2', 'Livello 3', 'Livello 4', 'Livello 5', 'Livello 6'],
  current: 2, // indice → "Livello 3"
  progress: 0.68,
  goals: [
    { label: 'Volume personale', now: 108, target: 150, unit: 'pv demo' },
    { label: 'Clienti attivi', now: 18, target: 20, unit: '' },
    { label: 'Percorso formativo', now: 3, target: 4, unit: 'moduli' },
  ],
};

/* ───────────── personaggi ───────────── */

export type SpeakerId = 'claudia' | 'prodotti' | 'ordini' | 'crescita';

export interface Specialist {
  id: Exclude<SpeakerId, 'claudia'>;
  name: string;
  role: string;
  initial: string;
  /** tinta della presenza luminosa */
  hue: string;
}

/**
 * Specialisti virtuali: personaggi in progettazione. Qui hanno solo una "presenza" grafica astratta e una voce
 * sintetica diversa; il loro aspetto definitivo sarà disegnato come quello di Claudia.
 * Tutti parlano tutte le lingue: le lingue sono trasversali, non un personaggio per lingua.
 */
export const SPECIALISTS: Record<Specialist['id'], Specialist> = {
  prodotti: { id: 'prodotti', name: 'Elena', role: 'Specialista prodotti', initial: 'E', hue: '#8DB38A' },
  ordini: { id: 'ordini', name: 'Luca', role: 'Specialista ordini e spedizioni', initial: 'L', hue: '#C9B28A' },
  crescita: { id: 'crescita', name: 'Sofia', role: 'Specialista crescita e marketing', initial: 'S', hue: '#D9C397' },
};

export const LANGUAGES = [
  { code: 'IT', name: 'Italiano', on: true },
  { code: 'EN', name: 'English', on: false },
  { code: 'DE', name: 'Deutsch', on: false },
  { code: 'RO', name: 'Română', on: false },
  { code: 'BG', name: 'Български', on: false },
];
