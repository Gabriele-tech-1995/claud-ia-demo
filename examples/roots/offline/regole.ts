/**
 * Roots offline: le regole pure del Service Worker (niente DOM, niente Cache API), testabili da sole.
 *
 *  - Si salva SOLO ciò che appartiene alla build: i file elencati nel manifesto generato da Vite (nomi con hash,
 *    quindi immutabili) e le due pagine HTML. Qualsiasi altro indirizzo (un futuro accesso reale, il servizio di
 *    intelligenza artificiale, altri siti) passa dritto alla rete e non viene mai salvato: niente credenziali,
 *    token, dati personali o risposte private nella cache.
 *  - I video si salvano solo interi (risposta 200 completa, dimensione verificata); alle richieste parziali
 *    (Range, come fanno i video, Safari in particolare) si risponde con 206 ritagliando il file salvato.
 */

export type Tipo = 'pagina' | 'codice' | 'video' | 'immagine' | 'font' | 'altro';
export interface Voce {
  /** percorso relativo alla radice del sito (es. "assets/riposo-ABC.mp4", "roots/index.html") */
  u: string;
  /** byte attesi */
  b: number;
  t: Tipo;
  /** impronta del contenuto (SHA-256, primi 16 caratteri esadecimali): due file con lo stesso nome e la stessa
   *  dimensione ma contenuto diverso hanno impronte diverse */
  h: string;
}
export interface Manifesto {
  versione: string;
  voci: Voce[];
}

export function tipoDi(file: string): Tipo {
  const ext = file.slice(file.lastIndexOf('.') + 1).toLowerCase();
  if (ext === 'html') return 'pagina';
  if (ext === 'js' || ext === 'css') return 'codice';
  if (ext === 'mp4' || ext === 'webm' || ext === 'mov') return 'video';
  if (ext === 'woff2' || ext === 'woff') return 'font';
  if (['webp', 'jpg', 'jpeg', 'png', 'svg', 'avif', 'gif', 'ico'].includes(ext)) return 'immagine';
  return 'altro';
}

/**
 * Percorso di una richiesta rispetto alla radice del sito (`base` è l'indirizzo della cartella del Service
 * Worker, es. https://x.github.io/claud-ia-demo/). Restituisce null se la richiesta è fuori dal sito.
 * Le pagine valgono senza parametri (?presentazione=1, ?fuso=…): «roots/» e «roots/index.html» sono la stessa.
 */
export function percorso(url: string, base: string): string | null {
  let u: URL;
  let b: URL;
  try {
    u = new URL(url);
    b = new URL(base);
  } catch {
    return null;
  }
  if (u.origin !== b.origin || !u.pathname.startsWith(b.pathname)) return null;
  let p = decodeURIComponent(u.pathname.slice(b.pathname.length));
  if (p === '' || p.endsWith('/')) p += 'index.html';
  return p;
}

/** La voce del manifesto per questa richiesta, o null: allora la richiesta non si tocca e non si salva. */
export function voceDi(url: string, base: string, m: Manifesto): Voce | null {
  const p = percorso(url, base);
  if (p === null) return null;
  return m.voci.find((v) => v.u === p) ?? null;
}

/**
 * Intervallo chiesto da un'intestazione Range su un file di `size` byte.
 * 'tutto' = nessun Range valido da rispettare; 'fuori' = intervallo impossibile (risposta 416).
 */
export function intervallo(range: string | null, size: number): { start: number; end: number } | 'tutto' | 'fuori' {
  if (!range) return 'tutto';
  const m = /^bytes=(\d*)-(\d*)\s*$/.exec(range.trim());
  if (!m || (m[1] === '' && m[2] === '')) return 'tutto';
  let start: number;
  let end: number;
  if (m[1] === '') {
    // gli ultimi N byte
    const n = Number(m[2]);
    if (n === 0) return 'fuori';
    start = Math.max(0, size - n);
    end = size - 1;
  } else {
    start = Number(m[1]);
    end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1);
  }
  if (start >= size || start > end) return 'fuori';
  return { start, end };
}

/** Un Range che chiede il file dall'inizio alla fine (o nessun Range): si può servire in streaming con un 200. */
export const daCapo = (range: string | null) => !range || /^bytes=0-\s*$/.test(range.trim());

/** Nome della cache di una versione; si conservano la versione attuale e la precedente (pagine ancora aperte). */
export const PREFISSO = 'roots-offline-';
export const nomeCache = (versione: string) => PREFISSO + versione;
export function cacheDaEliminare(esistenti: string[], attuale: string, precedente: string | null): string[] {
  return esistenti.filter((n) => n.startsWith(PREFISSO) && n !== nomeCache(attuale) && (precedente === null || n !== nomeCache(precedente)));
}

/** Un indirizzo che può essere un file di una versione PRECEDENTE della build (una scheda ancora aperta sulla
 *  versione vecchia): solo nella cartella assets/ del sito, mai altrove. */
export function fileDiBuild(url: string, base: string): boolean {
  const p = percorso(url, base);
  return p !== null && p.startsWith('assets/') && !p.includes('..');
}

/** Somma leggibile: «25,3 MB» */
export function mb(byte: number) {
  return `${(byte / 1048576).toLocaleString('it-IT', { maximumFractionDigits: 1, minimumFractionDigits: 1 })} MB`;
}
