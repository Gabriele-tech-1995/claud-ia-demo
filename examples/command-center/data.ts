/**
 * Dati della dimostrazione "Command Center".
 *
 * - Ordine, tracking, nomi e codici sono FITTIZI (nessun dato reale di clienti o corrieri).
 * - Gli ingredienti di OLife sono quelli riportati in etichetta secondo la scheda pubblica Open Food Facts
 *   (EAN 8032668660007): vanno validati con la scheda tecnica ufficiale Evergreen Life prima di qualsiasi uso reale.
 * - Modalità d'uso, prezzi, orari e indicazioni salutistiche NON sono inventati: la demo mostra dove andrebbero
 *   collegati i testi ufficiali.
 */

export type Profile = 'pubblico' | 'cliente' | 'iv';

export const PROFILES: { id: Profile; label: string; hint: string }[] = [
  { id: 'pubblico', label: 'Pubblico', hint: 'Visitatore' },
  { id: 'cliente', label: 'Cliente', hint: 'I tuoi ordini' },
  { id: 'iv', label: 'IV', hint: 'Incaricato di vendita' },
];

export interface Session {
  name: string;
  profile: Profile;
}

/** nome di cortesia dall'email/username inserito (es. giulia.rossi@… → Giulia) */
export function nameFromLogin(login: string, profile: Profile): string {
  const raw = login.split('@')[0].split(/[._\-\s]+/)[0] ?? '';
  const clean = raw.replace(/[^a-zA-ZÀ-ÿ]/g, '');
  if (clean.length >= 2) return clean.charAt(0).toUpperCase() + clean.slice(1).toLowerCase();
  return profile === 'iv' ? 'Marco' : profile === 'cliente' ? 'Giulia' : '';
}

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
    { title: 'Etichetta del prodotto', detail: 'Elenco ingredienti come riportato in confezione', kind: 'Ufficiale · da collegare' },
    { title: 'Scheda pubblica Open Food Facts', detail: `EAN ${'8032668660007'} · usata in questa demo`, kind: 'Pubblica · da validare' },
    { title: 'Scheda tecnica Evergreen Life', detail: 'Fonte di riferimento per modalità d’uso e avvertenze', kind: 'Ufficiale · da collegare' },
  ],
};

/** le capacità che orbitano attorno a CLAUD-IA */
export type Capability = 'prodotti' | 'ingredienti' | 'uso' | 'fonti' | 'ordini' | 'spedizioni' | 'assistenza' | 'lingue';
export const CAPABILITIES: { id: Capability; label: string; ask: string }[] = [
  { id: 'prodotti', label: 'Prodotti', ask: 'Parlami di OLife' },
  { id: 'ingredienti', label: 'Ingredienti', ask: 'Cosa contiene OLife?' },
  { id: 'uso', label: 'Modalità d’uso', ask: 'Come si usa OLife?' },
  { id: 'fonti', label: 'Fonti ufficiali', ask: 'Da quali fonti prendi le informazioni?' },
  { id: 'ordini', label: 'Ordini', ask: 'Dov’è il mio ordine 45821?' },
  { id: 'spedizioni', label: 'Spedizioni', ask: 'Quando arriva la spedizione?' },
  { id: 'assistenza', label: 'Assistenza umana', ask: 'Vorrei parlare con una persona' },
  { id: 'lingue', label: 'Multilingua', ask: 'Can you speak English?' },
];

export type Intent = 'order' | 'product' | 'usage' | 'sources' | 'human' | 'language' | 'hello' | 'unknown';

export function detectIntent(q: string): Intent {
  const s = q.toLowerCase();
  if (/(english|inglese|deutsch|español|lingu|language|multiling)/.test(s)) return 'language';
  if (/(persona|operator|umano|umana|parlare con|chiamat|richiam|contatt)/.test(s)) return 'human';
  if (/(ordin|spedi|pacco|tracking|traccia|consegn|arriva|45821|corriere)/.test(s)) return 'order';
  if (/(come si usa|modalit|dose|dosi|assum|quanto prend|quando prend|utilizz)/.test(s)) return 'usage';
  if (/(fonte|fonti|da dove|verific)/.test(s)) return 'sources';
  if (/(olife|ingredient|contien|compos|prodott|olivo|olivum|etichett)/.test(s)) return 'product';
  if (/^(ciao|buongiorno|buonasera|salve|hey|hello)\b/.test(s)) return 'hello';
  return 'unknown';
}

/** quali capacità si illuminano per ogni intento */
export const INTENT_CAPS: Record<Intent, Capability[]> = {
  order: ['ordini', 'spedizioni'],
  product: ['prodotti', 'ingredienti', 'fonti'],
  usage: ['uso', 'fonti'],
  sources: ['fonti'],
  human: ['assistenza'],
  language: ['lingue'],
  hello: [],
  unknown: [],
};

export const SUGGESTIONS: Record<Profile, string[]> = {
  pubblico: ['Cosa contiene OLife?', 'Dov’è il mio ordine 45821?', 'Vorrei parlare con una persona'],
  cliente: ['Dov’è il mio ordine 45821?', 'Cosa contiene OLife?', 'Come si usa OLife?', 'Vorrei parlare con una persona'],
  iv: ['Dov’è l’ordine 45821?', 'Cosa contiene OLife?', 'Da quali fonti prendi le informazioni?', 'Vorrei parlare con una persona'],
};
