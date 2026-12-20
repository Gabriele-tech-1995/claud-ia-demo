/**
 * Service Worker di Roots (generato in build da tools/offline-vite.ts, servito come ./sw.js alla radice del sito).
 *
 * Strategie:
 *  - pagine HTML: prima la rete (aggiornamenti subito), con un tempo massimo; senza rete la copia salvata;
 *  - file della build (codice, stili, caratteri, immagini, loghi): prima la cache, altrimenti la rete e si salvano;
 *  - clip video: dalla cache, anche a pezzi (Range → 206); la prima volta si scaricano UNA volta sola, mentre il
 *    video le riceve si salvano per intero; un download interrotto non lascia copie a metà;
 *  - tutto il resto (altri siti, futuri servizi reali di accesso e intelligenza artificiale): mai toccato, mai salvato.
 * Si salva solo ciò che si usa davvero, tranne quando chi presenta chiede «Prepara presentazione offline».
 */
import { cacheDaEliminare, daCapo, intervallo, nomeCache, voceDi, type Manifesto, type Voce } from './regole';

declare const __MANIFESTO__: Manifesto;
const M = __MANIFESTO__;
const CACHE = nomeCache(M.versione);
const META = 'roots-meta'; // (fuori dal prefisso delle versioni: non va mai eliminata con loro)
const NET_PAGE_MS = 3500;

interface ExtendableEvent extends Event {
  waitUntil(p: Promise<unknown>): void;
}
interface FetchEvent extends ExtendableEvent {
  request: Request;
  respondWith(r: Response | Promise<Response>): void;
}
interface MessageEv extends ExtendableEvent {
  data: { type?: string } | null;
  ports: MessagePort[];
}
interface SWScope {
  registration: { scope: string };
  skipWaiting(): Promise<void>;
  clients: { claim(): Promise<void> };
  addEventListener(t: 'install' | 'activate', f: (e: ExtendableEvent) => void): void;
  addEventListener(t: 'fetch', f: (e: FetchEvent) => void): void;
  addEventListener(t: 'message', f: (e: MessageEv) => void): void;
}
const sw = self as unknown as SWScope;
const base = () => sw.registration.scope;
const abs = (v: Voce) => new URL(v.u, base()).href;
const chiave = (v: Voce) => new Request(abs(v));

// ── installazione: solo l'ossatura (pagine, codice, stili). Clip, paesaggi e caratteri arrivano quando servono. ──
sw.addEventListener('install', (e) => {
  e.waitUntil(
    (async () => {
      try {
        const c = await caches.open(CACHE);
        await Promise.all(M.voci.filter((v) => v.t === 'pagina' || v.t === 'codice').map((v) => salva(c, v, false).catch(() => undefined)));
      } catch {
        /* archiviazione non disponibile (es. navigazione privata): la pagina funziona lo stesso, solo online */
      }
      await sw.skipWaiting();
    })(),
  );
});

// ── attivazione: i file già scaricati che la nuova versione usa ancora passano nella nuova cache (niente nuovi
// download); restano la versione attuale e la precedente (per una pagina ancora aperta), le altre si eliminano ──
sw.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      try {
        const meta = await caches.open(META);
        const prima = await meta.match('attuale').then((r) => (r ? r.text() : null));
        const nuova = await caches.open(CACHE);
        if (prima && prima !== M.versione) {
          const vecchia = await caches.open(nomeCache(prima));
          for (const v of M.voci) {
            if (await nuova.match(chiave(v))) continue;
            const r = await vecchia.match(chiave(v));
            if (r && (await integra(r.clone(), v))) await nuova.put(chiave(v), r);
          }
        }
        if (prima !== M.versione) await meta.put('attuale', new Response(M.versione));
        if (prima && prima !== M.versione) await meta.put('precedente', new Response(prima));
        const prec = prima !== M.versione ? prima : await meta.match('precedente').then((r) => (r ? r.text() : null));
        for (const n of cacheDaEliminare(await caches.keys(), M.versione, prec)) await caches.delete(n);
      } catch {
        /* senza archiviazione si lavora solo in rete */
      }
      await sw.clients.claim();
    })(),
  );
});

/** la copia salvata è completa? (dimensione esatta del manifesto: niente file a metà) */
async function integra(r: Response, v: Voce) {
  if (!r.ok) return false;
  const len = Number(r.headers.get('content-length'));
  if (len && len === v.b) return true;
  return (await r.blob()).size === v.b;
}

/** scarica e salva una voce (verificata); `ricarica` evita la cache HTTP del browser */
async function salva(c: Cache, v: Voce, ricarica: boolean, segnale?: AbortSignal) {
  const r = await fetch(abs(v), { cache: ricarica ? 'reload' : 'default', credentials: 'same-origin', signal: segnale });
  if (r.status !== 200) throw new Error(`${v.u}: risposta ${r.status}`);
  const blob = await r.blob();
  if (v.t !== 'pagina' && blob.size !== v.b) throw new Error(`${v.u}: incompleto (${blob.size}/${v.b} byte)`);
  const h = new Headers({ 'Content-Type': r.headers.get('content-type') || blob.type || 'application/octet-stream', 'Content-Length': String(blob.size) });
  await c.put(chiave(v), new Response(blob, { status: 200, headers: h }));
  return blob.size;
}

async function inCache(v: Voce) {
  try {
    return (await caches.match(chiave(v), { ignoreSearch: true })) ?? null;
  } catch {
    return null;
  }
}

// ── richieste ──
sw.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const v = voceDi(req.url, base(), M);
  if (!v) return; // non è un file della demo: rete, senza salvare nulla
  if (v.t === 'pagina') return e.respondWith(pagina(req, v));
  if (v.t === 'video') return e.respondWith(video(req, v));
  e.respondWith(file(req, v));
});

async function pagina(req: Request, v: Voce): Promise<Response> {
  const salvata = inCache(v);
  try {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), NET_PAGE_MS);
    const r = await fetch(req, { signal: ctl.signal });
    clearTimeout(timer);
    if (r.status === 200) {
      const copia = r.clone();
      void caches.open(CACHE).then((c) => c.put(chiave(v), copia)).catch(() => undefined);
    }
    return r;
  } catch {
    // senza rete (o troppo lenta): la copia salvata, se c'è
    const s = await salvata;
    if (s) return s;
    return new Response(PAGINA_OFFLINE, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  }
}

async function file(req: Request, v: Voce): Promise<Response> {
  const s = await inCache(v);
  if (s) return s;
  const r = await fetch(req);
  if (r.status === 200 && r.type === 'basic') {
    const copia = r.clone();
    void (async () => {
      try {
        const blob = await copia.blob();
        if (blob.size !== v.b) return; // arrivato a metà: non si salva
        const c = await caches.open(CACHE);
        await c.put(chiave(v), new Response(blob, { headers: { 'Content-Type': copia.headers.get('content-type') || blob.type, 'Content-Length': String(blob.size) } }));
      } catch {
        /* spazio esaurito o archiviazione assente: si continua dalla rete */
      }
    })();
  }
  return r;
}

/** download di clip in corso: chi chiede un pezzo della stessa clip aspetta quello, senza scaricarla due volte */
const inCorso = new Map<string, Promise<boolean>>();

async function video(req: Request, v: Voce): Promise<Response> {
  const range = req.headers.get('range');
  const s = await inCache(v);
  if (s) return ritaglia(s, range, v);
  const attesa = inCorso.get(v.u);
  if (attesa) {
    if (await attesa) {
      const s2 = await inCache(v);
      if (s2) return ritaglia(s2, range, v);
    }
    return fetch(req);
  }
  if (!daCapo(range)) {
    // un pezzo in mezzo (o la sonda «bytes=0-1» di Safari): si scarica la clip intera una volta, poi si ritaglia
    const fatto = scaricaIntera(v);
    if (await fatto) {
      const s3 = await inCache(v);
      if (s3) return ritaglia(s3, range, v);
    }
    return fetch(req);
  }
  // dall'inizio: un solo download, che va al video mentre arriva e intanto si salva
  const ctl = new AbortController();
  req.signal?.addEventListener?.('abort', () => ctl.abort()); // il video rinuncia (es. rete lenta): si ferma anche il salvataggio
  let r: Response;
  try {
    r = await fetch(abs(v), { signal: ctl.signal, credentials: 'same-origin' });
  } catch {
    return Response.error();
  }
  if (r.status !== 200 || !r.body) return r;
  const [alVideo, allaCache] = r.body.tee();
  const h = new Headers({ 'Content-Type': r.headers.get('content-type') || 'video/mp4' });
  const len = r.headers.get('content-length');
  if (len) h.set('Content-Length', len);
  const fatto = (async () => {
    try {
      const c = await caches.open(CACHE);
      await c.put(chiave(v), new Response(allaCache, { status: 200, headers: h }));
      const ok = await integra((await c.match(chiave(v)))!, v);
      if (!ok) await c.delete(chiave(v));
      return ok;
    } catch {
      return false;
    } finally {
      inCorso.delete(v.u);
    }
  })();
  inCorso.set(v.u, fatto);
  return new Response(alVideo, { status: 200, headers: h });
}

function scaricaIntera(v: Voce) {
  const p = (async () => {
    try {
      await salva(await caches.open(CACHE), v, false);
      return true;
    } catch {
      return false;
    } finally {
      inCorso.delete(v.u);
    }
  })();
  inCorso.set(v.u, p);
  return p;
}

/** risposta a una richiesta (anche parziale) da una clip salvata per intero */
async function ritaglia(s: Response, range: string | null, v: Voce): Promise<Response> {
  const blob = await s.blob();
  const type = s.headers.get('content-type') || 'video/mp4';
  const r = intervallo(range, blob.size);
  if (r === 'tutto') return new Response(blob, { status: 200, headers: { 'Content-Type': type, 'Content-Length': String(blob.size), 'Accept-Ranges': 'bytes' } });
  if (r === 'fuori') return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${blob.size}` } });
  void v;
  return new Response(blob.slice(r.start, r.end + 1), {
    status: 206,
    headers: { 'Content-Type': type, 'Content-Length': String(r.end - r.start + 1), 'Content-Range': `bytes ${r.start}-${r.end}/${blob.size}`, 'Accept-Ranges': 'bytes' },
  });
}

// ── messaggi dalla pagina ──
sw.addEventListener('message', (e) => {
  const port = e.ports[0];
  const tipo = e.data?.type;
  const rispondi = (x: unknown) => port?.postMessage(x);
  if (tipo === 'stato') e.waitUntil(stato().then(rispondi));
  else if (tipo === 'usate') e.waitUntil(usate((e.data as { urls?: string[] }).urls ?? []).then(() => rispondi({ ok: true })));
  else if (tipo === 'prepara') e.waitUntil(prepara(rispondi));
});

interface Stato {
  versione: string;
  totale: number;
  presenti: number;
  byteTotali: number;
  byteSalvati: number;
  mancanti: string[];
  archiviazione: boolean;
}

async function stato(): Promise<Stato> {
  const out: Stato = { versione: M.versione, totale: M.voci.length, presenti: 0, byteTotali: 0, byteSalvati: 0, mancanti: [], archiviazione: true };
  let c: Cache;
  try {
    c = await caches.open(CACHE);
  } catch {
    return { ...out, archiviazione: false, mancanti: M.voci.map((v) => v.u) };
  }
  for (const v of M.voci) {
    out.byteTotali += v.b;
    const r = await c.match(chiave(v));
    if (r && (await integra(r, v))) {
      out.presenti++;
      out.byteSalvati += v.b;
    } else out.mancanti.push(v.u);
  }
  return out;
}

/** i file che la pagina ha già usato prima che il Service Worker la controllasse (prima visita) */
async function usate(urls: string[]) {
  let c: Cache;
  try {
    c = await caches.open(CACHE);
  } catch {
    return;
  }
  for (const u of urls) {
    const v = voceDi(u, base(), M);
    if (!v || (await c.match(chiave(v)))) continue;
    if (v.t !== 'video') {
      await salva(c, v, false).catch(() => undefined);
      continue;
    }
    // una clip si prende SOLO se il browser l'ha già per intero nella sua cache HTTP (nessun byte dalla rete);
    // altrimenti si salverà la prossima volta che serve
    try {
      const r = await fetch(abs(v), { cache: 'only-if-cached', mode: 'same-origin' });
      if (r.status !== 200) continue;
      const blob = await r.blob();
      if (blob.size === v.b) await c.put(chiave(v), new Response(blob, { headers: { 'Content-Type': r.headers.get('content-type') || 'video/mp4', 'Content-Length': String(blob.size) } }));
    } catch {
      /* non c'era: pazienza */
    }
  }
}

/** «Prepara presentazione offline»: tutto, con avanzamento, poi la verifica di ogni file salvato */
async function prepara(rispondi: (x: unknown) => void) {
  let c: Cache;
  try {
    c = await caches.open(CACHE);
  } catch (err) {
    return rispondi({ fase: 'errore', errore: `archiviazione non disponibile (${(err as Error).message})` });
  }
  const tot = M.voci.reduce((s, v) => s + v.b, 0);
  let fatti = 0;
  let byte = 0;
  const errori: string[] = [];
  const coda = [...M.voci];
  const lavora = async () => {
    for (let v = coda.shift(); v; v = coda.shift()) {
      // una clip che sta già arrivando (la sta caricando il video): si aspetta quella, senza scaricarla due volte
      const gia = inCorso.get(v.u);
      if (gia) await gia;
      const r = await c.match(chiave(v));
      if (!(r && (await integra(r, v)))) {
        try {
          await salva(c, v, false);
        } catch (err) {
          const m = (err as Error).name === 'QuotaExceededError' ? 'spazio di archiviazione esaurito' : (err as Error).message;
          errori.push(`${v.u}: ${m}`);
        }
      }
      fatti++;
      byte += v.b;
      rispondi({ fase: 'scarico', fatti, totale: M.voci.length, byte, byteTotali: tot });
    }
  };
  await Promise.all([lavora(), lavora(), lavora()]);
  rispondi({ fase: 'verifica' });
  const s = await stato();
  rispondi({ fase: 'fine', stato: s, errori });
}

const PAGINA_OFFLINE = `<!doctype html><html lang="it"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>CLAUD-IA · senza rete</title><body style="font-family:system-ui;background:#F3ECDD;color:#2f3a2a;padding:32px;line-height:1.5"><h1 style="font-weight:600">Nessuna connessione</h1><p>Questa pagina della demo non è ancora stata salvata su questo dispositivo, quindi senza rete non si può aprire.</p><p>Quando la connessione torna, ricarica la pagina.</p></body></html>`;
