/* Roots offline: le regole del Service Worker (cosa si salva, richieste parziali dei video, versioni).
   Avvio: npm run test:unit */
import { cacheDaEliminare, daCapo, fileDiBuild, intervallo, nomeCache, percorso, tipoDi, voceDi, type Manifesto } from '../../examples/roots/offline/regole';

let failures = 0;
const ok = (cond: boolean, msg: string) => {
  console.log(`${cond ? 'ok  ' : 'FAIL'} ${msg}`);
  if (!cond) failures++;
};
const eq = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

const BASE = 'https://esempio.github.io/claud-ia-demo/';
const M: Manifesto = {
  versione: 'v1',
  voci: [
    { u: 'index.html', b: 785, t: 'pagina', h: 'a1' },
    { u: 'roots/index.html', b: 1091, t: 'pagina', h: 'a2' },
    { u: 'assets/roots-ABC.js', b: 1000, t: 'codice', h: 'a3' },
    { u: 'assets/riposo-XYZ.mp4', b: 1843777, t: 'video', h: 'a4' },
  ],
};

// cosa si tocca e cosa no
ok(voceDi(BASE + 'roots/', BASE, M)?.u === 'roots/index.html', 'la pagina /roots/ è roots/index.html');
ok(voceDi(BASE + 'roots/?presentazione=1&fuso=Asia%2FTokyo', BASE, M)?.u === 'roots/index.html', 'i parametri (?presentazione, ?fuso) non creano copie diverse');
ok(voceDi(BASE, BASE, M)?.u === 'index.html', 'la radice è index.html');
ok(voceDi(BASE + 'assets/riposo-XYZ.mp4', BASE, M)?.t === 'video', 'una clip della build è riconosciuta');
ok(voceDi(BASE + 'api/login', BASE, M) === null, 'un futuro accesso reale (/api/login) non si salva mai');
ok(voceDi(BASE + 'assets/roots-ABC.js?token=segreto', BASE, M)?.u === 'assets/roots-ABC.js', 'un parametro non cambia la voce (e non finisce nella chiave salvata)');
ok(voceDi('https://api.esempio.com/chat', BASE, M) === null, 'un servizio esterno (intelligenza artificiale) non si salva mai');
ok(voceDi('https://esempio.github.io/altro-sito/assets/roots-ABC.js', BASE, M) === null, 'un altro sito sullo stesso dominio non si tocca');
ok(voceDi(BASE + 'assets/sconosciuto.js', BASE, M) === null, 'un file che non è nella build non si salva');
ok(percorso('non un indirizzo', BASE) === null, 'indirizzo non valido: ignorato');
ok(tipoDi('a.mp4') === 'video' && tipoDi('a.woff2') === 'font' && tipoDi('a.webp') === 'immagine' && tipoDi('a.css') === 'codice' && tipoDi('a.map') === 'altro', 'tipi dei file');

// file di una versione precedente (scheda ancora aperta): solo assets/ del sito
ok(fileDiBuild(BASE + 'assets/errore-VECCHIO.mp4', BASE), 'un file di build di una versione precedente è riconosciuto');
ok(!fileDiBuild(BASE + 'api/chat', BASE) && !fileDiBuild('https://altro.it/assets/x.js', BASE) && !fileDiBuild(BASE + 'roots/', BASE), 'servizi, altri siti e pagine non passano mai dalle copie vecchie');

// richieste parziali (Range)
const N = 1000;
ok(intervallo(null, N) === 'tutto', 'senza Range: il file intero');
ok(eq(intervallo('bytes=0-1', N), { start: 0, end: 1 }), 'la sonda di Safari bytes=0-1 → 2 byte');
ok(eq(intervallo('bytes=0-', N), { start: 0, end: 999 }), 'bytes=0- → tutto il file come 206');
ok(eq(intervallo('bytes=500-', N), { start: 500, end: 999 }), 'bytes=500- → dalla metà alla fine');
ok(eq(intervallo('bytes=900-5000', N), { start: 900, end: 999 }), 'fine oltre il file: si ferma all’ultimo byte');
ok(eq(intervallo('bytes=-100', N), { start: 900, end: 999 }), 'gli ultimi 100 byte');
ok(intervallo('bytes=1000-', N) === 'fuori' && intervallo('bytes=5-2', N) === 'fuori', 'intervalli impossibili → 416');
ok(intervallo('bytes=0-1,5-9', N) === 'tutto' && intervallo('items=0-1', N) === 'tutto', 'Range multipli o non in byte: il file intero (200)');
ok(daCapo(null) && daCapo('bytes=0-') && !daCapo('bytes=0-1') && !daCapo('bytes=100-'), 'si può servire in streaming solo dall’inizio alla fine');

// versioni
ok(eq(cacheDaEliminare([nomeCache('v1'), nomeCache('v2'), nomeCache('v3'), 'altra-cache'], 'v3', 'v2'), [nomeCache('v1')]), 'restano la versione attuale e la precedente; le cache di altri non si toccano');
ok(eq(cacheDaEliminare([nomeCache('v1'), nomeCache('v3')], 'v3', null), [nomeCache('v1')]), 'senza precedente nota resta solo l’attuale');

if (failures) {
  console.log(`\n${failures} FALLITI`);
  process.exit(1);
}
console.log('\nTutti i test superati');
