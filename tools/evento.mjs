#!/usr/bin/env node
/**
 * Copia locale della demo per il computer dell'evento, indipendente da GitHub Pages e da Internet.
 * Serve la cartella della build (dist-demo, oppure quella indicata) su http://127.0.0.1:4180/ con il supporto
 * alle richieste parziali dei video (Range, necessario a Safari). Nessuna dipendenza: basta Node.js 18 o più.
 *
 *   node tools/evento.mjs [cartella] [--porta 4180]
 *
 * Solo per le verifiche automatiche: --misura conta i byte inviati (GET /__byte li restituisce e azzera),
 * --kbps N limita la velocità (rete lenta simulata).
 */
import { createServer } from 'node:http';
import { createReadStream, statSync, existsSync } from 'node:fs';
import { resolve, join, extname, sep } from 'node:path';
import { Transform } from 'node:stream';

const args = process.argv.slice(2);
const opt = (k, d) => {
  const i = args.indexOf(k);
  return i >= 0 ? args[i + 1] : d;
};
const dir = resolve(args.find((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--'))) ?? 'dist-demo');
const port = Number(opt('--porta', 4180));
const misura = args.includes('--misura');
const kbps = Number(opt('--kbps', 0));
const registro = args.includes('--registro'); // una riga per richiesta (verifiche)
if (!existsSync(join(dir, 'roots', 'index.html'))) {
  console.error(`Non trovo la demo in ${dir} (manca roots/index.html). Prima: npm run build:demo`);
  process.exit(1);
}
const TIPI = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8',
};
let byte = 0;
let libero = 0; // --kbps: la banda è UNA per tutto il server (come una rete lenta), non per connessione
const conta = (res) => new Transform({
  transform(chunk, _e, cb) {
    byte += chunk.length;
    res.inviati = (res.inviati ?? 0) + chunk.length;
    if (!kbps) return cb(null, chunk);
    const now = Date.now();
    libero = Math.max(libero, now) + (chunk.length * 8) / kbps; // ms
    setTimeout(() => cb(null, chunk), libero - now);
  },
});

createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (misura && url.pathname === '/__byte') {
    res.end(String(byte));
    byte = 0;
    return;
  }
  if (registro) {
    res.on('close', () => console.log(`${req.method} ${url.pathname} ${req.headers.range ?? '-'} ${res.statusCode} ${res.inviati ?? 0}${res.writableFinished ? '' : ' INTERROTTA'}`));
  }
  let p = decodeURIComponent(url.pathname);
  if (p.endsWith('/')) p += 'index.html';
  const file = resolve(join(dir, p));
  if (!file.startsWith(dir + sep) && file !== dir) return void res.writeHead(403).end();
  let st;
  try {
    st = statSync(file);
    if (st.isDirectory()) return void res.writeHead(301, { Location: url.pathname + '/' }).end();
  } catch {
    return void res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Non trovato');
  }
  const head = {
    'Content-Type': TIPI[extname(file)] ?? 'application/octet-stream',
    'Accept-Ranges': 'bytes',
    // come GitHub Pages: le pagine si ricontrollano, i file con hash restano a lungo
    'Cache-Control': extname(file) === '.html' || file.endsWith('sw.js') ? 'no-cache' : 'public, max-age=31536000, immutable',
  };
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
  if (m && (m[1] !== '' || m[2] !== '')) {
    let start = m[1] === '' ? Math.max(0, st.size - Number(m[2])) : Number(m[1]);
    let end = m[1] !== '' && m[2] !== '' ? Math.min(Number(m[2]), st.size - 1) : st.size - 1;
    if (start >= st.size || start > end) return void res.writeHead(416, { 'Content-Range': `bytes */${st.size}` }).end();
    res.writeHead(206, { ...head, 'Content-Range': `bytes ${start}-${end}/${st.size}`, 'Content-Length': end - start + 1 });
    if (req.method === 'HEAD') return void res.end();
    return void createReadStream(file, { start, end }).pipe(conta(res)).pipe(res);
  }
  res.writeHead(200, { ...head, 'Content-Length': st.size });
  if (req.method === 'HEAD') return void res.end();
  createReadStream(file).pipe(conta(res)).pipe(res);
}).listen(port, '127.0.0.1', () => {
  console.log(`CLAUD-IA · Roots in locale: http://127.0.0.1:${port}/roots/   (presentazione: http://127.0.0.1:${port}/roots/?presentazione=1)`);
  console.log(`Cartella: ${dir}. Per chiudere: Ctrl+C.`);
});
