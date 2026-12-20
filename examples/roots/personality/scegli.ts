/**
 * Quale frase dire, dai soli dati reali del dispositivo: l'ora, se è la prima visita o un ritorno.
 *  - nella stessa sessione la frase resta la stessa (rientrando dopo un'uscita non cambia), a meno che non cambi
 *    la fascia dell'ora;
 *  - tra una visita e l'altra non si ripete: le ultime frasi dette sono escluse finché ce ne sono altre;
 *  - le frasi legate al momento (mattina, ritorno…) hanno la precedenza su quelle valide sempre, ma non sempre:
 *    altrimenti chi torna ogni mattina sentirebbe solo «buona giornata».
 * Nel dispositivo si salvano solo un numero di visite e gli identificativi delle ultime frasi: nessun dato personale.
 */
import { FRASI, type Fascia, type Frase, type Visita } from './frasi';

export interface Memoria {
  get(k: string): string | null;
  set(k: string, v: string): void;
}
const K = { visite: 'claudia-visite', recenti: 'claudia-frasi-recenti', sessione: 'claudia-frase', contata: 'claudia-visita-contata' };
/** quante frasi recenti restano escluse (su 52, con le fasce non si resta mai senza scelta) */
export const RECENTI = 14;
/** probabilità di preferire una frase legata al momento */
export const PREFERENZA_CONTESTO = 0.6;

export function fasciaOf(hour: number, period: 'morning' | 'afternoon' | 'evening'): Fascia {
  if (hour >= 23 || hour < 5) return 'notte';
  return period === 'morning' ? 'mattina' : period === 'afternoon' ? 'pomeriggio' : 'sera';
}

const safe = (m: () => Storage): Memoria => {
  const mem = new Map<string, string>();
  return {
    get: (k) => {
      try {
        return m().getItem(k);
      } catch {
        return mem.get(k) ?? null;
      }
    },
    set: (k, v) => {
      try {
        m().setItem(k, v);
      } catch {
        mem.set(k, v);
      }
    },
  };
};
/** la memoria del browser (in navigazione privata o se bloccata: solo in memoria, nessun errore) */
export const memoriaBrowser = () => ({ locale: safe(() => window.localStorage), sessione: safe(() => window.sessionStorage) });

/** conta la visita una volta per sessione e dice se è la prima */
export function visita(locale: Memoria, sessione: Memoria): Visita {
  const n = Number(locale.get(K.visite)) || 0;
  if (sessione.get(K.contata)) return n <= 1 ? 'prima' : 'ritorno';
  sessione.set(K.contata, '1');
  locale.set(K.visite, String(n + 1));
  return n === 0 ? 'prima' : 'ritorno';
}

export function candidate(fascia: Fascia, v: Visita): Frase[] {
  return FRASI.filter((f) => (!f.quando || f.quando.includes(fascia)) && (!f.visita || f.visita === v));
}

export function scegli(fascia: Fascia, v: Visita, locale: Memoria, sessione: Memoria, random: () => number = Math.random): Frase {
  try {
    const s = JSON.parse(sessione.get(K.sessione) || 'null') as { fascia: Fascia; id: string } | null;
    const kept = s && s.fascia === fascia && FRASI.find((f) => f.id === s.id);
    if (kept) return kept;
  } catch {
    /* memoria illeggibile: si sceglie di nuovo */
  }
  let recenti: string[] = [];
  try {
    recenti = (JSON.parse(locale.get(K.recenti) || '[]') as string[]).filter((x) => typeof x === 'string');
  } catch {
    recenti = [];
  }
  const all = candidate(fascia, v);
  const fresh = all.filter((f) => !recenti.includes(f.id));
  // se le frasi nuove sono finite si riparte dalla meno recente
  const pool = fresh.length ? fresh : [...all].sort((a, b) => recenti.indexOf(a.id) - recenti.indexOf(b.id)).slice(0, 3);
  const contesto = pool.filter((f) => f.quando?.length === 1 || f.visita);
  const from = contesto.length && random() < PREFERENZA_CONTESTO ? contesto : pool;
  const pick = from[Math.min(from.length - 1, Math.floor(random() * from.length))];
  sessione.set(K.sessione, JSON.stringify({ fascia, id: pick.id }));
  locale.set(K.recenti, JSON.stringify([...recenti.filter((x) => x !== pick.id), pick.id].slice(-RECENTI)));
  return pick;
}
