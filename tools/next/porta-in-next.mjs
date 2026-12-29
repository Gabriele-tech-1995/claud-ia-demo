#!/usr/bin/env node
/**
 * Porta la grafica «Roots» di questa demo (Vite) dentro un progetto Next.js con App Router.
 *
 *   node tools/next/porta-in-next.mjs /percorso/del/progetto-next            → dice che cosa farebbe, non tocca nulla
 *   node tools/next/porta-in-next.mjs /percorso/del/progetto-next --esegui   → lo fa
 *   … --esegui --home   → in più Roots diventa la pagina principale e la pagina di prima va su /chat-precedente
 *
 * Che cosa fa:
 *  1. copia il motore dell'avatar (src/) e la scena (examples/roots/) in  src/features/roots/
 *  2. copia clip, immagini e caratteri in  public/claudia-roots/  e trasforma i 40 import di file in indirizzi
 *  3. aggiunge la pagina /roots con un layout radice suo:  src/app/(roots)/
 *  4. sposta il layout e la pagina esistenti in  src/app/(backoffice)/  (gli indirizzi non cambiano: le parentesi
 *     non compaiono nell'URL) e allunga di un livello i loro import relativi. Serve perché Roots non deve caricare
 *     Bootstrap e il tema del Backoffice: con quelli l'interlinea e le altezze cambiano.
 * Nessuna dipendenza nuova. Rilanciarlo aggiorna src/features/roots e public/claudia-roots (i passi 3 e 4 solo la prima volta).
 */
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const QUI = dirname(fileURLToPath(import.meta.url));
const DEMO = resolve(QUI, '..', '..');
const BASE = '/claudia-roots';
const dest = process.argv[2] && !process.argv[2].startsWith('--') ? resolve(process.argv[2]) : null;
const esegui = process.argv.includes('--esegui');
if (!dest || !existsSync(join(dest, 'package.json')) || !existsSync(join(dest, 'src', 'app'))) {
  console.error('Uso: node tools/next/porta-in-next.mjs /percorso/del/progetto-next [--esegui]\n(la cartella deve avere package.json e src/app)');
  process.exit(1);
}
const F = join(dest, 'src', 'features', 'roots');
const PUB = join(dest, 'public', BASE.slice(1));
const APP = join(dest, 'src', 'app');
const fatto = [];
const dico = (s) => { fatto.push(s); console.log((esegui ? '✓ ' : '· ') + s); };
const elenca = (dir, est) => readdirSync(dir, { recursive: true }).map((f) => join(dir, String(f))).filter((f) => statSync(f).isFile() && est.some((e) => f.endsWith(e)));

// 1. sorgenti
dico('src/features/roots/avatar  ← il motore dell\'avatar (src/ della demo)');
dico('src/features/roots/scena   ← la scena Roots (examples/roots della demo)');
// 2. file statici
dico(`public${BASE}/  ← 16 clip, 24 immagini, 10 file di caratteri (circa 26 MB)`);
if (esegui) {
  for (const d of [join(F, 'avatar'), join(F, 'scena'), PUB]) rmSync(d, { recursive: true, force: true });
  const senza = (nomi) => (src) => !nomi.some((n) => src.endsWith(n));
  cpSync(join(DEMO, 'src'), join(F, 'avatar'), { recursive: true, filter: senza(['/src/assets', 'assets.d.ts']) });
  cpSync(join(DEMO, 'examples', 'roots'), join(F, 'scena'), { recursive: true, filter: senza(['/roots/assets', 'assets.d.ts', 'main.tsx', 'sw.ts', 'env.d.ts', 'README.md']) });
  cpSync(join(DEMO, 'src', 'assets', 'clips'), join(PUB, 'clips'), { recursive: true });
  cpSync(join(DEMO, 'src', 'assets', 'fallback.webp'), join(PUB, 'fallback.webp'));
  cpSync(join(DEMO, 'examples', 'roots', 'assets'), join(PUB, 'assets'), { recursive: true });
  cpSync(join(QUI, 'caratteri'), join(PUB, 'caratteri'), { recursive: true });
  for (const f of ['RootsApp.tsx', 'RootsPagina.tsx', 'roots-pagina.css', 'caratteri.css']) cpSync(join(QUI, 'modelli', f), join(F, f));

  const imp = /^import (\w+) from '((?:\.\.?\/)+)assets\/([^']+\.(?:mp4|webp|jpg|png|svg))';[ \t]*$/gm;
  let n = 0;
  for (const p of elenca(F, ['.ts', '.tsx'])) {
    const prima = readFileSync(p, 'utf8');
    const inAvatar = p.startsWith(join(F, 'avatar'));
    const dopo = prima
      .replace(imp, (_, nome, _su, rel) => { n++; return `const ${nome} = '${BASE}/${inAvatar ? '' : 'assets/'}${rel}';`; })
      .replaceAll("'../../../src/", "'../../avatar/").replaceAll("'../../src/", "'../avatar/")
      .replaceAll("{ fetchpriority: 'high' }", "{ fetchPriority: 'high' }") // React 19 vuole il nome con la maiuscola
      .replaceAll('import.meta.env.PROD', 'false /* il salvataggio offline della demo qui è spento */');
    if (dopo !== prima) writeFileSync(p, dopo);
  }
  let c = 0;
  for (const p of elenca(join(F, 'scena'), ['.css'])) {
    const prima = readFileSync(p, 'utf8');
    const dopo = prima.replace(/url\('(?:\.\.?\/)+assets\/([^')]+)'\)/g, (_, rel) => { c++; return `url('${BASE}/assets/${rel}')`; });
    if (dopo !== prima) writeFileSync(p, dopo);
  }
  const residui = elenca(F, ['.ts', '.tsx']).filter((p) => /from '[^']+\.(mp4|webp|jpg|png|svg)'|import\.meta/.test(readFileSync(p, 'utf8')));
  console.log(`  import di file trasformati in indirizzi: ${n} (attesi 40) · url nei fogli di stile: ${c} (attesi 8)`);
  if (n !== 40 || c !== 8 || residui.length) { console.error('ATTENZIONE: conti diversi dal previsto', residui); process.exitCode = 2; }
}

// 3. pagina /roots con il suo layout
const gRoots = join(APP, '(roots)');
if (!existsSync(join(gRoots, 'layout.tsx'))) { // la prima volta soltanto
  dico('src/app/(roots)/layout.tsx e src/app/(roots)/roots/page.tsx  ← pagina nuova /roots, senza Bootstrap');
  if (esegui) { mkdirSync(join(gRoots, 'roots'), { recursive: true }); cpSync(join(QUI, 'modelli', 'layout.tsx'), join(gRoots, 'layout.tsx')); cpSync(join(QUI, 'modelli', 'page.tsx'), join(gRoots, 'roots', 'page.tsx')); }
}

// 4. layout e pagina esistenti nel loro gruppo
const gBack = join(APP, '(backoffice)');
for (const f of ['layout.tsx', 'page.tsx']) {
  const da = join(APP, f);
  if (!existsSync(da)) continue;
  dico(`src/app/${f}  →  src/app/(backoffice)/${f}  (stesso contenuto, import relativi «../» allungati di un livello)`);
  if (esegui) {
    mkdirSync(gBack, { recursive: true });
    const testo = readFileSync(da, 'utf8').replace(/((?:from|import)\s*\(?\s*['"])(\.\.?\/)/g, (_, a, b) => a + (b === './' ? '../' : '../../'));
    renameSync(da, join(gBack, f));
    writeFileSync(join(gBack, f), testo);
  }
}
// 5. (solo con --home) Roots diventa la pagina principale; la pagina di prima resta, all'indirizzo /chat-precedente
if (process.argv.includes('--home')) {
  const rootsVecchia = join(gRoots, 'roots', 'page.tsx');
  const rootsHome = join(gRoots, 'page.tsx');
  const backHome = join(gBack, 'page.tsx');
  const backNuova = join(gBack, 'chat-precedente', 'page.tsx');
  if (existsSync(rootsHome)) console.log('· Roots è già la pagina principale');
  else {
    dico('src/app/(backoffice)/page.tsx  →  src/app/(backoffice)/chat-precedente/page.tsx  (la chat di prima resta visibile su /chat-precedente)');
    dico('src/app/(roots)/roots/page.tsx  →  src/app/(roots)/page.tsx  (Roots risponde su /; /roots non esiste più)');
    if (esegui) {
      if (existsSync(backHome)) {
        mkdirSync(dirname(backNuova), { recursive: true });
        const testo = readFileSync(backHome, 'utf8').replace(/((?:from|import)\s*\(?\s*['"])(\.\.?\/)/g, (_, a, b) => a + (b === './' ? '../' : '../../'));
        renameSync(backHome, backNuova); writeFileSync(backNuova, testo);
      }
      const testo = readFileSync(rootsVecchia, 'utf8').replace("'../../../features/roots/RootsPagina'", "'../../features/roots/RootsPagina'");
      renameSync(rootsVecchia, rootsHome); writeFileSync(rootsHome, testo); rmSync(join(gRoots, 'roots'), { recursive: true, force: true });
    }
  }
}
console.log(esegui
  ? '\nFatto. Ora: npm run build (o npm run dev) e apri la pagina. Per tornare indietro vedi LEGGIMI.md (attenzione se c\'erano modifiche non salvate).'
  : '\nNon ho toccato nulla. Per farlo davvero aggiungi --esegui (meglio su un ramo nuovo e con git pulito).');
