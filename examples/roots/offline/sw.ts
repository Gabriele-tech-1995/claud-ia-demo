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
 *
 * Ogni copia salvata porta l'impronta del contenuto (SHA-256) che il manifesto si aspetta: una copia vale solo se
 * l'impronta coincide, non basta che nome e dimensione siano uguali. Così un file cambiato che tiene lo stesso
 * nome e la stessa dimensione non viene mai servito vecchio dopo un aggiornamento.
 */
import { cacheDaEliminare, daCapo, fileDiBuild, intervallo, nomeCache, PREFISSO, voceDi, type Manifesto, type Voce } from './regole';

declare const __MANIFESTO__: Manifesto;
const M = __MANIFESTO__;
const CACHE = nomeCache(M.versione);
const META = 'roots-meta'; // (fuori dal prefisso delle versioni: non va mai eliminata con loro)
const IMPRONTA = 'X-Roots-Impronta';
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

/** impronta SHA-256 di un contenuto, come nel manifesto (16 caratteri esadecimali) */
async function impronta(blob: Blob) {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer()));
  return Array.from(d.slice(0, 8), (x) => x.toString(16).padStart(2, '0')).join('');
}
const intestazioni = (v: Voce, tipo: string | null, size: number) =>
  new Headers({ 'Content-Type': tipo || 'application/octet-stream', 'Content-Length': String(size), [IMPRONTA]: v.h });

// ── installazione: solo l'ossatura (pagine, codice, stili). Clip, paesaggi e caratteri arrivano quando servono. ──
sw.addEventListener('install', (e) => {
  e.waitUntil(
    (async () => {
      try {
        const c = await caches.open(CACHE);
        await Promise.all(M.voci.filter((v) => v.t === 'pagina' || v.t === 'codice').map((v) => salva(c, v).catch(() => undefined)));
      } catch {
        /* archiviazione non disponibile (es. navigazione privata): la pagina funziona lo stesso, solo online */
      }
      await sw.skipWaiting();
    })(),
  );
});

// ── attivazione: i file già scaricati con la STESSA impronta passano nella nuova cache (niente nuovi download);
// un file cambiato, anche con lo stesso nome e la stessa dimensione, no. Restano la versione attuale e la
// precedente (che serve a una scheda ancora aperta sulla versione vecchia); le altre si eliminano. ──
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
            if (r && integra(r, v)) await nuova.put(chiave(v), r);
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

/** controllo veloce: la copia porta l'impronta attesa ed è intera (senza rileggere il contenuto) */
function integra(r: Response, v: Voce) {
  return r.ok && r.headers.get(IMPRONTA) === v.h && Number(r.headers.get('content-length')) === v.b;
}
/** controllo completo: si ricalcola l'impronta del contenuto salvato */
async function integraProfonda(r: Response, v: Voce) {
  if (!integra(r, v)) return false;
  const blob = await r.blob();
  return blob.size === v.b && (await impronta(blob)) === v.h;
}

/**
 * Scarica una voce e ne verifica l'impronta. Se la copia nella cache HTTP del browser è di un'altra versione
 * (stesso indirizzo, contenuto diverso) si riscarica dal server. Restituisce anche se il contenuto è quello atteso.
 */
async function scarica(v: Voce, segnale?: AbortSignal): Promise<{ blob: Blob; tipo: string | null; giusto: boolean }> {
  let ultimo: { blob: Blob; tipo: string | null; giusto: boolean } | null = null;
  for (const modo of ['default', 'reload'] as const) {
    const r = await fetch(abs(v), { cache: modo, credentials: 'same-origin', signal: segnale });
    if (r.status !== 200) throw new Error(`${v.u}: risposta ${r.status}`);
    const blob = await r.blob();
    ultimo = { blob, tipo: r.headers.get('content-type'), giusto: blob.size === v.b && (await impronta(blob)) === v.h };
    if (ultimo.giusto) return ultimo;
  }
  return ultimo!;
}

/** scarica, verifica e salva una voce */
async function salva(c: Cache, v: Voce) {
  const s = await scarica(v);
  if (!s.giusto) throw new Error(`${v.u}: contenuto diverso da quello di questa versione`);
  await c.put(chiave(v), new Response(s.blob, { status: 200, headers: intestazioni(v, s.tipo, s.blob.size) }));
  return s.blob.size;
}

async function inCache(v: Voce) {
  try {
    const c = await caches.open(CACHE);
    const r = await c.match(chiave(v));
    return r && integra(r, v) ? r : null;
  } catch {
    return null;
  }
}

/** un file di una versione precedente (scheda ancora aperta sulla versione vecchia), se è stato salvato */
async function versionePrecedente(url: string): Promise<Response | null> {
  try {
    for (const n of await caches.keys()) {
      if (!n.startsWith(PREFISSO) || n === CACHE) continue;
      const r = await (await caches.open(n)).match(url, { ignoreSearch: true });
      if (r) return r;
    }
  } catch {
    /* niente archiviazione */
  }
  return null;
}

// ── richieste ──
sw.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const v = voceDi(req.url, base(), M);
  if (!v) {
    // non è un file di questa versione: se è un file di build di una versione precedente già salvato (scheda
    // ancora aperta sulla versione vecchia) lo si serve da lì; tutto il resto va alla rete senza essere toccato
    if (fileDiBuild(req.url, base())) e.respondWith(precedente(req));
    return;
  }
  if (v.t === 'pagina') return e.respondWith(pagina(req, v));
  if (v.t === 'video') return e.respondWith(video(req, v));
  e.respondWith(file(req, v));
});

async function precedente(req: Request): Promise<Response> {
  const s = await versionePrecedente(req.url);
  if (!s) return fetch(req);
  const range = req.headers.get('range');
  return range ? ritaglia(s, range) : s;
}

async function pagina(req: Request, v: Voce): Promise<Response> {
  const salvata = inCache(v);
  try {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), NET_PAGE_MS);
    const r = await fetch(req, { signal: ctl.signal });
    clearTimeout(timer);
    if (r.status === 200) {
      const copia = r.clone();
      // si salva solo se è la pagina di QUESTA versione (impronta uguale): una pagina più nuova arriverà col suo SW
      void (async () => {
        const blob = await copia.blob();
        if ((await impronta(blob)) !== v.h) return;
        await (await caches.open(CACHE)).put(chiave(v), new Response(blob, { headers: intestazioni(v, copia.headers.get('content-type'), blob.size) }));
      })().catch(() => undefined);
    }
    return r;
  } catch {
    // senza rete (o troppo lenta): la copia salvata, se c'è
    const s = await salvata;
    if (s) return s;
    return new Response(PAGINA_OFFLINE, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  }
}

async function file(_req: Request, v: Voce): Promise<Response> {
  const s = await inCache(v);
  if (s) return s;
  const d = await scarica(v);
  if (d.giusto) void caches.open(CACHE).then((c) => c.put(chiave(v), new Response(d.blob, { headers: intestazioni(v, d.tipo, d.blob.size) }))).catch(() => undefined);
  return new Response(d.blob, { status: 200, headers: { 'Content-Type': d.tipo || 'application/octet-stream', 'Content-Length': String(d.blob.size) } });
}

/** download di clip in corso: chi chiede un pezzo della stessa clip aspetta quello, senza scaricarla due volte */
const inCorso = new Map<string, Promise<boolean>>();

async function video(req: Request, v: Voce): Promise<Response> {
  const range = req.headers.get('range');
  const s = await inCache(v);
  if (s) return ritaglia(s, range);
  const attesa = inCorso.get(v.u);
  if (attesa) {
    if (await attesa) {
      const s2 = await inCache(v);
      if (s2) return ritaglia(s2, range);
    }
    return fetch(req);
  }
  if (!daCapo(range)) {
    // un pezzo in mezzo (o la sonda «bytes=0-1» di Safari): si scarica la clip intera una volta, poi si ritaglia
    if (await scaricaIntera(v)) {
      const s3 = await inCache(v);
      if (s3) return ritaglia(s3, range);
    }
    return fetch(req);
  }
  // dall'inizio: un solo download, che va al video mentre arriva e intanto si salva
  const ctl = new AbortController();
  req.signal?.addEventListener?.('abort', () => ctl.abort()); // il video rinuncia (es. rete lenta): si ferma anche il salvataggio
  let r: Response;
  try {
    // 'no-cache': mai una copia HTTP di un'altra versione con lo stesso indirizzo
    r = await fetch(abs(v), { signal: ctl.signal, credentials: 'same-origin', cache: 'no-cache' });
  } catch {
    return Response.error();
  }
  if (r.status !== 200 || !r.body) return r;
  const [alVideo, allaCache] = r.body.tee();
  const tipo = r.headers.get('content-type') || 'video/mp4';
  const len = Number(r.headers.get('content-length')) || v.b;
  const fatto = (async () => {
    try {
      const c = await caches.open(CACHE);
      await c.put(chiave(v), new Response(allaCache, { status: 200, headers: intestazioni(v, tipo, len) }));
      // l'intestazione l'abbiamo messa noi: ora si controlla davvero il contenuto arrivato
      const ok = await integraProfonda((await c.match(chiave(v)))!, v);
      if (!ok) await c.delete(chiave(v));
      return ok;
    } catch {
      return false;
    } finally {
      inCorso.delete(v.u);
    }
  })();
  inCorso.set(v.u, fatto);
  // Al video la clip va presentata come la presenta il server: una risposta parziale che dichiara la lunghezza
  // totale (206 + Content-Range). Con un 200 senza intervalli il browser smette di riempire il buffer a un terzo
  // della clip finché non parte la riproduzione, e l'entrata (che parte solo a clip arrivata per intero) non
  // partirebbe mai: è il difetto del ricaricamento con la scena vuota.
  if (range && len === v.b)
    return new Response(alVideo, {
      status: 206,
      headers: { 'Content-Type': tipo, 'Content-Length': String(len), 'Content-Range': `bytes 0-${len - 1}/${len}`, 'Accept-Ranges': 'bytes' },
    });
  const h = new Headers({ 'Content-Type': tipo });
  if (r.headers.get('content-length')) h.set('Content-Length', String(len));
  return new Response(alVideo, { status: 200, headers: h });
}

function scaricaIntera(v: Voce) {
  const p = (async () => {
    try {
      await salva(await caches.open(CACHE), v);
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
async function ritaglia(s: Response, range: string | null): Promise<Response> {
  const blob = await s.blob();
  const type = s.headers.get('content-type') || 'video/mp4';
  const r = intervallo(range, blob.size);
  if (r === 'tutto') return new Response(blob, { status: 200, headers: { 'Content-Type': type, 'Content-Length': String(blob.size), 'Accept-Ranges': 'bytes' } });
  if (r === 'fuori') return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${blob.size}` } });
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
  if (tipo === 'stato') e.waitUntil(stato((e.data as { profonda?: boolean }).profonda === true).then(rispondi));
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
  profonda: boolean;
}

/** `profonda`: ricalcola l'impronta di ogni file salvato (dopo «Prepara»); altrimenti controllo veloce */
async function stato(profonda = false): Promise<Stato> {
  const out: Stato = { versione: M.versione, totale: M.voci.length, presenti: 0, byteTotali: 0, byteSalvati: 0, mancanti: [], archiviazione: true, profonda };
  let c: Cache;
  try {
    c = await caches.open(CACHE);
  } catch {
    return { ...out, archiviazione: false, mancanti: M.voci.map((v) => v.u) };
  }
  for (const v of M.voci) {
    out.byteTotali += v.b;
    const r = await c.match(chiave(v));
    const ok = !!r && (profonda ? await integraProfonda(r, v) : integra(r, v));
    if (ok) {
      out.presenti++;
      out.byteSalvati += v.b;
    } else {
      out.mancanti.push(v.u);
      if (r && profonda) await c.delete(chiave(v)); // copia rovinata: via, «Prepara» la riscarica
    }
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
      await salva(c, v).catch(() => undefined);
      continue;
    }
    // una clip si prende SOLO se il browser l'ha già per intero nella sua cache HTTP (nessun byte dalla rete);
    // altrimenti si salverà la prossima volta che serve
    try {
      const r = await fetch(abs(v), { cache: 'only-if-cached', mode: 'same-origin' });
      if (r.status !== 200) continue;
      const blob = await r.blob();
      if (blob.size === v.b && (await impronta(blob)) === v.h) await c.put(chiave(v), new Response(blob, { headers: intestazioni(v, r.headers.get('content-type') || 'video/mp4', blob.size) }));
    } catch {
      /* non c'era: pazienza */
    }
  }
}

/** «Prepara presentazione offline»: tutto, con avanzamento, poi la verifica dell'impronta di ogni file salvato */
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
      if (!(r && (await integraProfonda(r, v)))) {
        try {
          await salva(c, v);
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
  const s = await stato(true);
  rispondi({ fase: 'fine', stato: s, errori });
}

const PAGINA_OFFLINE = `<!doctype html><html lang="it"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>CLAUD-IA · senza rete</title><body style="font-family:system-ui;background:#F3ECDD;color:#2f3a2a;padding:32px;line-height:1.5"><h1 style="font-weight:600">Nessuna connessione</h1><p>Questa pagina della demo non è ancora stata salvata su questo dispositivo, quindi senza rete non si può aprire.</p><p>Quando la connessione torna, ricarica la pagina.</p></body></html>`;
