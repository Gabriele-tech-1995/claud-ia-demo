/**
 * Roots offline, lato pagina: registra il Service Worker (solo nella build pubblicata, mai in sviluppo) e offre
 * alla modalità presentazione lo stato della copia locale e «Prepara presentazione offline».
 * Se il browser non ha Service Worker o archiviazione (es. alcune navigazioni private), la demo funziona come
 * sempre, solo online, e lo dice chiaramente invece di promettere un offline che non c'è.
 */

export interface StatoOffline {
  versione: string;
  totale: number;
  presenti: number;
  byteTotali: number;
  byteSalvati: number;
  mancanti: string[];
  archiviazione: boolean;
}
export type Avanzamento =
  | { fase: 'scarico'; fatti: number; totale: number; byte: number; byteTotali: number }
  | { fase: 'verifica' }
  | { fase: 'fine'; stato: StatoOffline; errori: string[] }
  | { fase: 'errore'; errore: string };

const supportato = () => typeof navigator !== 'undefined' && 'serviceWorker' in navigator && window.isSecureContext;

/** perché l'offline non è disponibile qui (null se lo è) */
export function offlineNonDisponibile(): string | null {
  if (!import.meta.env.PROD) return 'in sviluppo il salvataggio offline è spento';
  if (!window.isSecureContext) return 'serve una pagina https (o localhost)';
  if (!('serviceWorker' in navigator)) return 'questo browser non salva siti per l’uso offline';
  return null;
}

let pronta: Promise<ServiceWorker | null> | null = null;

/** Registra il Service Worker dopo il caricamento, senza rubare banda alla prima apertura. */
export function registraOffline() {
  if (!import.meta.env.PROD || !supportato() || pronta) return;
  pronta = new Promise((res) => {
    const go = async () => {
      try {
        // sw.js sta alla radice del sito (una cartella sopra /roots/): copre pagine e file della build
        const reg = await navigator.serviceWorker.register(new URL('../sw.js', window.location.href), { scope: new URL('../', window.location.href).pathname });
        await navigator.serviceWorker.ready;
        const w = reg.active;
        res(w);
        // i file usati prima che il Service Worker controllasse la pagina (prima visita): salvati ora, dalla cache
        // HTTP del browser; le clip no, si salvano la prossima volta che servono (niente doppio download)
        const urls = performance.getEntriesByType('resource').map((e) => e.name);
        urls.push(window.location.href);
        if (w) void chiedi(w, { type: 'usate', urls }, 60000).catch(() => undefined);
      } catch {
        res(null);
      }
    };
    // in presentazione subito (chi presenta vuole tutto salvato); per gli altri un attimo dopo il caricamento
    const q = new URLSearchParams(window.location.search);
    const attesa = q.get('presentazione') === '1' || q.get('palco') === '1' ? 0 : 1500;
    if (document.readyState === 'complete') setTimeout(go, attesa);
    else window.addEventListener('load', () => setTimeout(go, attesa), { once: true });
  });
}

/** si risolve quando il Service Worker controlla la pagina (o subito, se l'offline non c'è; o allo scadere di `ms`) */
export function controllata(ms: number): Promise<void> {
  if (offlineNonDisponibile() || navigator.serviceWorker.controller) return Promise.resolve();
  return new Promise((res) => {
    const fine = () => {
      clearTimeout(t);
      navigator.serviceWorker.removeEventListener('controllerchange', fine);
      res();
    };
    const t = setTimeout(fine, ms);
    navigator.serviceWorker.addEventListener('controllerchange', fine);
  });
}

function chiedi<T>(w: ServiceWorker, msg: unknown, ms: number, onMsg?: (x: T) => boolean): Promise<T> {
  return new Promise((res, rej) => {
    const ch = new MessageChannel();
    const timer = setTimeout(() => rej(new Error('il Service Worker non risponde')), ms);
    ch.port1.onmessage = (e) => {
      if (onMsg && !onMsg(e.data as T)) return;
      clearTimeout(timer);
      res(e.data as T);
    };
    w.postMessage(msg, [ch.port2]);
  });
}

async function lavoratore(): Promise<ServiceWorker | null> {
  if (!supportato()) return null;
  const reg = await navigator.serviceWorker.getRegistration(new URL('../', window.location.href).href);
  return reg?.active ?? (pronta ? await pronta : null);
}

export async function statoOffline(): Promise<StatoOffline | null> {
  const w = await lavoratore();
  if (!w) return null;
  return chiedi<StatoOffline>(w, { type: 'stato' }, 20000);
}

/** Scarica tutto ciò che serve alla demo, verifica ogni file e chiede al browser di non cancellarlo. */
export async function preparaOffline(onProgress: (a: Avanzamento) => void): Promise<Avanzamento> {
  const w = await lavoratore();
  if (!w) {
    const a: Avanzamento = { fase: 'errore', errore: offlineNonDisponibile() ?? 'Service Worker non ancora attivo: ricarica la pagina e riprova' };
    onProgress(a);
    return a;
  }
  try {
    await navigator.storage?.persist?.();
  } catch {
    /* il browser decide da sé */
  }
  // ogni messaggio aggiorna l'avanzamento; la Promise si chiude con la fine (o un errore)
  return chiedi<Avanzamento>(w, { type: 'prepara' }, 15 * 60000, (a) => {
    onProgress(a);
    return a.fase === 'fine' || a.fase === 'errore';
  });
}

/** spazio: quanto usa il sito e quanto il browser gliene concede (stima del browser) */
export async function spazio(): Promise<{ usato: number; quota: number; persistente: boolean } | null> {
  try {
    const e = await navigator.storage?.estimate?.();
    if (!e) return null;
    return { usato: e.usage ?? 0, quota: e.quota ?? 0, persistente: (await navigator.storage.persisted?.()) ?? false };
  } catch {
    return null;
  }
}

/**
 * Per i servizi reali di domani (accesso, intelligenza artificiale): passano SEMPRE dalla rete, non sono mai
 * salvati dal Service Worker (che tocca solo i file della build), e senza rete falliscono subito con un errore
 * riconoscibile, che l'interfaccia può mostrare («serve la connessione»), invece di fingere una risposta.
 */
export class ReteAssente extends Error {
  constructor() {
    super('Connessione assente: questo servizio richiede la rete.');
    this.name = 'ReteAssente';
  }
}
export async function richiestaServizio(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new ReteAssente();
  try {
    return await fetch(input, { ...init, cache: 'no-store' });
  } catch (err) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new ReteAssente();
    throw err;
  }
}
