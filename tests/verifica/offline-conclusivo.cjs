// Verifiche conclusive di Roots offline (prima della pubblicazione):
//  1. l'entrata e tutte e sette le animazioni completamente senza rete, su computer (clip HD) e su telefono;
//  2. diagnostica e pannello di presentazione interamente senza rete;
//  3. versioni per CONTENUTO: un file cambiato con lo stesso nome e la stessa dimensione non viene servito vecchio;
//  4. coerenza durante un aggiornamento con una scheda ancora aperta sulla versione precedente, anche senza rete.
// Uso: npx vite build && node tests/verifica/offline-conclusivo.cjs   (avvia e ferma da sé tools/evento.mjs)
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const OUT = path.join(__dirname, '..', 'out') + '/';
const TMP = '/tmp/roots-offline-conclusivo/';
const PORT = 4184;
const B = `http://127.0.0.1:${PORT}`;
const res = [];
const ok = (c, m) => (res.push(`${c ? 'PASS' : 'FAIL'}  ${m}`), console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const MB = (b) => `${(b / 1048576).toFixed(2)} MB`;
const ARGS = ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'];
const DESK = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }; // schermo con i pixel per le clip HD
const TEL = { viewport: { width: 393, height: 659 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 };
const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex').slice(0, 16);

let srv = null;
async function server(dir) {
  await stop();
  srv = spawn(process.execPath, [path.join(ROOT, 'tools/evento.mjs'), dir, '--porta', String(PORT), '--misura'], { stdio: 'ignore' });
  for (let i = 0; i < 50; i++) {
    try {
      await fetch(B + '/__byte');
      return;
    } catch {
      await sleep(100);
    }
  }
  throw new Error('server non partito');
}
async function stop() {
  if (!srv) return;
  const s = srv;
  srv = null;
  s.kill('SIGKILL');
  await new Promise((r) => s.once('exit', r));
}
const byte = async () => Number(await (await fetch(B + '/__byte')).text());
const manifesto = (dir) => {
  const sw = fs.readFileSync(path.join(dir, 'sw.js'), 'utf8');
  return { versione: /versione:"([^"]+)"/.exec(sw)[1], voci: [...sw.matchAll(/\{u:"([^"]+)",b:(\d+),t:"(\w+)",h:"(\w+)"\}/g)].map((m) => ({ u: m[1], b: Number(m[2]), t: m[3], h: m[4] })) };
};
async function profilo(nome, opts) {
  const dir = TMP + nome;
  fs.rmSync(dir, { recursive: true, force: true });
  const ctx = await chromium.launchPersistentContext(dir, { ...opts, args: ARGS });
  const errs = [];
  const failed = [];
  const mp4 = [];
  ctx.on('page', (p) => {
    p.on('pageerror', (e) => errs.push(e.message));
    p.on('requestfailed', (r) => failed.push(r.url().replace(B, '')));
    p.on('request', (r) => r.url().endsWith('.mp4') && mp4.push(r.url().split('/').pop()));
  });
  for (const p of ctx.pages()) await p.close();
  return { ctx, errs, failed, mp4 };
}
const swMsg = (p, msg, ms = 20000) =>
  p.evaluate(
    ([msg, ms]) =>
      new Promise((res) => {
        const w = navigator.serviceWorker.controller;
        if (!w) return res({ errore: 'nessun Service Worker' });
        const c = new MessageChannel();
        c.port1.onmessage = (e) => {
          if (!e.data.fase || e.data.fase === 'fine' || e.data.fase === 'errore' || e.data.versione) res(e.data);
        };
        w.postMessage(msg, [c.port2]);
        setTimeout(() => res({ errore: 'timeout' }), ms);
      }),
    [msg, ms],
  );
const claudia = (p) => p.evaluate(() => window.__claudia?.() ?? {});
const look = (p) =>
  p.evaluate(() => {
    const r = document.querySelector('.th');
    const av = document.querySelector('[data-claudia-avatar]');
    return { clear: r?.dataset.clear, view: r?.dataset.view, atm: r?.dataset.atm, season: r?.dataset.season, fallback: av?.hasAttribute('data-fallback'), rest: av?.hasAttribute('data-rest'), arrivo: window.__arrivo };
  });
/** la clip `nome` parte e AVANZA (due letture successive con progresso crescente) */
async function suona(p, nome, ms = 12000) {
  const t0 = Date.now();
  let prima = null;
  while (Date.now() - t0 < ms) {
    const c = await claudia(p);
    if ([].concat(nome).includes(c.clip)) {
      if (prima !== null && c.progress > prima + 0.02) return true;
      if (prima === null || c.progress < prima) prima = c.progress;
    } else prima = null;
    await sleep(120);
  }
  return false;
}
const prepara = async (p) => {
  await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 20000 });
  return swMsg(p, { type: 'prepara' }, 300000);
};
const senzaRete = async (ctx) => {
  await stop();
  await ctx.setOffline(true);
};
const conRete = async (ctx, dir) => {
  await ctx.setOffline(false);
  await server(dir);
};
// Il pannello del personaggio del 23/12: sei pulsanti. Dal 28/12 «Riposo» è il riposo calmo: Claudia torna nella
// posa e resta ferma (il cenno del capo arriva dopo 22-40 secondi), quindi qui si verifica che torni a riposo
// senza nessuna clip in corso, non che parta un movimento.
const ANIM = [
  ['Saluto', 'saluto'],
  ['Riposo', null],
  ['Riposo 2 (sguardo)', 'riposo2'],
  ['Cenno del capo', 'ascolto'],
  ['Spiegazione', 'spiegazione'],
  ['Gesto per il modulo', 'gesto'],
];
async function tutteLeAnimazioni(p, etichetta) {
  const fatte = [];
  for (const [bottone, clip] of ANIM) {
    await p.getByRole('button', { name: bottone, exact: true }).click();
    if (clip === null) {
      const calma = await p.waitForFunction(() => { const c = window.__claudia(); return c.state === 'IDLE' && (c.progress >= 0.999 || c.progress === 0 || c.clip === 'ascolto'); }, null, { timeout: 12000 }).then(() => true, () => false);
      if (calma) { fatte.push('riposo'); continue; }
    }
    if (clip !== null && (await suona(p, clip))) fatte.push([].concat(clip)[0]);
    else ok(false, `${etichetta}: «${bottone}» non parte (${JSON.stringify(await claudia(p))}, ${JSON.stringify(await look(p))}, «${await p.locator('.pres-status').first().innerText()}», contesto perso: ${await p.evaluate(() => { const c = document.querySelector('[data-claudia-avatar] canvas'); const g = c && (c.getContext('webgl2') || c.getContext('webgl')); return g ? g.isContextLost() : 'n/d'; })})`);
    await p.waitForFunction(() => /completata|riposo/i.test(document.querySelector('.pres-status')?.textContent || ''), null, { timeout: 15000 }).catch(() => undefined);
  }
  return fatte;
}

(async () => {
  fs.mkdirSync(TMP, { recursive: true });
  fs.mkdirSync(OUT, { recursive: true });
  const DIST = path.join(ROOT, 'dist-demo');
  const M = manifesto(DIST);
  // Le serie di clip. Dal 23/12 l'entrata ha due riprese (telefono e computer), ciascuna in due qualità: per ogni
  // nome (con «entrata-computer» distinta da «entrata») la più pesante è quella HD. Il codice di 8 caratteri
  // che la build aggiunge al nome può contenere un trattino: si toglie per lunghezza, non per separatore.
  const clipVoci = M.voci.filter((v) => v.t === 'video');
  const nomeClip = (u) => u.split('/').pop().replace(/-.{8}\.mp4$/, '');
  const qualita = new Map(); // file → 'hd' | '720'
  for (const n of new Set(clipVoci.map((v) => nomeClip(v.u)))) {
    const [a, b2] = clipVoci.filter((v) => nomeClip(v.u) === n).sort((x, y) => y.b - x.b);
    qualita.set(a.u.split('/').pop(), 'hd');
    qualita.set(b2.u.split('/').pop(), '720');
  }
  /** la serie è giusta se: una sola qualità per tutte le clip, un solo file per nome, e l'entrata nella ripresa di questo schermo */
  const serieGiusta = (usate, ripresa, soloHd) => {
    const q = new Set(usate.map((f) => qualita.get(f)));
    const nomi = usate.map((f) => nomeClip(f));
    const entrata = ripresa === 'computer' ? 'entrata-computer' : 'entrata';
    const altra = ripresa === 'computer' ? 'entrata' : 'entrata-computer';
    return q.size === 1 && !q.has(undefined) && (!soloHd || q.has('hd')) && new Set(nomi).size === nomi.length && nomi.includes(entrata) && !nomi.includes(altra);
  };
  await server(DIST);

  // ── 1 + 2. entrata, sette animazioni, diagnostica e pannello: tutto senza rete, computer (HD) e telefono ──
  for (const [n, opts] of process.env.SOLO === 'aggiornamento' ? [] : [['computer', DESK], ['telefono', TEL]]) {
    const { ctx, errs, failed, mp4 } = await profilo(`anim-${n}`, opts);
    let p = await ctx.newPage();
    await p.goto(B + '/roots/?presentazione=1');
    const fine = await prepara(p);
    ok(fine.fase === 'fine' && fine.stato.presenti === fine.stato.totale && fine.stato.profonda, `${n}: preparata, ${fine.stato?.presenti}/${fine.stato?.totale} file con impronta verificata`);
    await p.close();
    await senzaRete(ctx);
    failed.length = 0;
    mp4.length = 0;
    p = await ctx.newPage();
    await p.goto(B + '/roots/?presentazione=1');
    // l'entrata: parte davvero (arrivo «walk») e la clip avanza
    const entrata = await suona(p, 'entrata', 8000);
    await p.waitForTimeout(500);
    const s0 = await look(p);
    ok(entrata && s0.arrivo?.kind === 'walk' && !s0.fallback, `${n}, senza rete: l'entrata parte e scorre (arrivo ${s0.arrivo?.kind})`);
    await p.waitForFunction(() => document.querySelector('.th')?.dataset.clear === '1', null, { timeout: 15000 });
    if (n === 'telefono') {
      const plus = p.locator('.pres-head button'); // su telefono il pannello parte chiuso
      if ((await plus.innerText()) === '+') await plus.click();
    }
    // un gesto chiesto mentre lei entra parte dopo l'arrivo: qui si prova anche questo, con «Saluto» subito
    const saluto0 = Date.now();
    await p.getByRole('button', { name: 'Saluto', exact: true }).click().catch(() => undefined);
    await p.waitForFunction(() => window.__claudia?.().state === 'IDLE', null, { timeout: 20000 });
    const dopo = await suona(p, 'saluto', 8000);
    ok(dopo, `${n}, senza rete: «Saluto» chiesto durante l'entrata parte dopo l'arrivo, senza interromperla (${((Date.now() - saluto0) / 1000).toFixed(1)} s)`);
    await p.waitForTimeout(5000);
    if (n === 'telefono') {
      const plus = p.locator('.pres-head button');
      if ((await plus.innerText()) === '+') await plus.click();
    }
    const fatte = await tutteLeAnimazioni(p, `${n}, senza rete`);
    ok(fatte.length === ANIM.length, `${n}, senza rete: tutte e sei le animazioni partono e scorrono (${fatte.join(', ')})`);
    const usate = [...new Set(mp4)];
    // la libreria del 23/12 ha sette clip (prima erano di più): devono passare tutte, e tutte della serie giusta
    ok(usate.length >= 7 && serieGiusta(usate, n, n === 'computer'), `${n}: clip della serie giusta (${n === 'computer' ? 'HD, ripresa per computer' : 'ripresa per telefono'}, qualità ${qualita.get(usate[0])}): ${usate.length} file, tutte dalla cache`);
    // il pannello: momenti, cambio lingua, percorso, tasti
    for (const b of ['Stormo', 'Folata', 'Stella cadente']) await p.getByRole('button', { name: b, exact: true }).click();
    await p.waitForTimeout(800);
    const langPrima = await p.evaluate(() => document.documentElement.lang);
    await p.getByRole('button', { name: 'Cambio lingua (foglia)' }).click();
    await p.waitForFunction((l) => document.documentElement.lang !== l, langPrima, { timeout: 8000 }).catch(() => undefined);
    const langDopo = await p.evaluate(() => document.documentElement.lang);
    ok(langDopo !== langPrima, `${n}, senza rete: cambio lingua dal pannello (${langPrima} → ${langDopo})`);
    await p.getByRole('button', { name: 'Cambio lingua (foglia)' }).click(); // e torna avanti di una
    await p.waitForTimeout(2500);
    // diagnostica: le sei atmosfere, le stagioni, i fusi delle 8 città, «Giornata», «Ora vera»
    const atm = new Set();
    for (const f of ['alba', 'mattina', 'pomeriggio', 'tramonto', 'crepuscolo', 'notte']) {
      await p.locator('.atm-debug button', { hasText: new RegExp(`^${f}$`, 'i') }).first().click();
      await p.waitForTimeout(500);
      atm.add((await look(p)).atm);
    }
    ok(atm.size === 6, `${n}, senza rete: le sei atmosfere dalla diagnostica (${[...atm].join(', ')})`);
    const stag = new Set();
    for (const s of ['inverno', 'primavera', 'estate', 'autunno']) {
      await p.locator('.atm-debug button', { hasText: new RegExp(`^${s}$`, 'i') }).first().click();
      await p.waitForTimeout(300);
      stag.add((await look(p)).season);
    }
    ok(stag.size === 4, `${n}, senza rete: le quattro stagioni (${[...stag].join(', ')})`);
    const fusi = {};
    for (const z of ['Europe/Rome', 'Australia/Sydney', 'Asia/Singapore', 'America/Argentina/Buenos_Aires']) {
      await p.locator('.atm-debug select').selectOption(z);
      await p.waitForTimeout(400);
      fusi[z.split('/').pop()] = (await look(p)).season;
    }
    ok(fusi.Sydney !== fusi.Rome && fusi.Singapore === 'equatoriale', `${n}, senza rete: fusi dalla diagnostica (${Object.entries(fusi).map(([k, v]) => k + ' ' + v).join(', ')})`);
    await p.getByRole('button', { name: 'Ora vera' }).click();
    await p.getByRole('button', { name: 'Giornata' }).click();
    await p.waitForTimeout(1500);
    await p.getByRole('button', { name: 'Ora vera' }).click();
    // sezione offline del pannello
    await p.waitForTimeout(5500);
    const off = await p.locator('.pres-offline').innerText();
    const etichetta = await p.locator('.pres-label', { hasText: 'Offline' }).innerText();
    ok(/rete assente/i.test(etichetta) && /Pronta anche senza rete: \d+\/\d+/.test(off), `${n}, senza rete: il pannello dice «${etichetta.trim()}» e «${off.split('\n')[0]}»`);
    await p.getByRole('button', { name: 'Verifica di nuovo' }).click();
    await p.waitForFunction(() => document.querySelector('.pres-offline')?.getAttribute('data-pronta') === '1' && /Pronta/.test(document.querySelector('.pres-offline').textContent), null, { timeout: 120000 }).catch(() => undefined);
    ok((await p.locator('.pres-offline').getAttribute('data-pronta')) === '1', `${n}, senza rete: «Verifica di nuovo» riverifica tutto e resta pronta`);
    // tasti: P nasconde e mostra, 6 = gesto per il modulo anche a pannello nascosto
    await p.keyboard.press('p');
    const nascosto = (await p.locator('.pres').count()) === 0;
    await p.keyboard.press('6');
    const sorriso = await suona(p, 'gesto');
    await p.keyboard.press('p');
    ok(nascosto && sorriso && (await p.locator('.pres').count()) === 1, `${n}, senza rete: tasto P nasconde e mostra il pannello, tasto 6 = gesto per il modulo`);
    // percorso completo
    if (n === 'telefono') {
      const plus = p.locator('.pres-head button');
      if ((await plus.innerText()) === '+') await plus.click();
    }
    await p.getByRole('button', { name: 'Percorso completo' }).click();
    await p.waitForFunction(() => /Percorso completato/.test(document.querySelector('.pres-status')?.textContent || ''), null, { timeout: 90000 }).catch(() => undefined);
    ok(/Percorso completato/.test(await p.locator('.pres-status').first().innerText()), `${n}, senza rete: percorso completo`);
    await p.screenshot({ path: `${OUT}conclusivo-${n}-senza-rete.jpg`, type: 'jpeg', quality: 70 });
    // «Azzera» ricarica la pagina: anche questo senza rete
    await p.getByRole('button', { name: 'Azzera' }).click();
    await p.waitForTimeout(1500);
    await p.waitForFunction(() => document.querySelector('.th')?.dataset.clear === '1', null, { timeout: 15000 }).catch(() => undefined); // entrata (7,8 s) e gesto: il modulo si scopre dopo, non a tempo fisso
    const az = await look(p);
    ok(az.clear === '1' && (await p.locator('.pres').count()) === 1 && !(await p.content()).includes('Nessuna connessione'), `${n}, senza rete: «Azzera» ricarica la demo con il pannello`);
    const veri = failed.filter((u) => !u.includes('__byte'));
    ok(veri.length === 0, `${n}, senza rete: nessuna richiesta della demo fallita${veri.length ? ': ' + veri.slice(0, 4).join(' ') : ''}`);
    ok(errs.length === 0, `${n}: nessun errore nella pagina${errs.length ? ' (' + errs[0] + ')' : ''}`);
    await ctx.close();
    await server(DIST);
  }

  // ── 3 + 4. aggiornamento: file cambiati con lo STESSO nome e la STESSA dimensione, una clip rinominata,
  // e una scheda rimasta aperta sulla versione precedente ──
  {
    const v1 = TMP + 'v1';
    const v2 = TMP + 'v2';
    for (const d of [v1, v2]) {
      fs.rmSync(d, { recursive: true, force: true });
      fs.cpSync(DIST, d, { recursive: true });
    }
    // (a) un'immagine cambiata: stessi nome e dimensione, contenuto diverso (byte in coda al file)
    const img = M.voci.find((v) => /foglia-0-/.test(v.u));
    const imgBuf = fs.readFileSync(path.join(v2, img.u));
    imgBuf[imgBuf.length - 3] ^= 0xff;
    fs.writeFileSync(path.join(v2, img.u), imgBuf);
    // (b) la clip «spiegazione» della serie HD con un nome nuovo; il codice principale cambia quindi contenuto,
    //     ma il nuovo nome ha la stessa lunghezza: codice con lo STESSO nome e la STESSA dimensione
    const err = M.voci.find((v) => v.t === 'video' && nomeClip(v.u) === 'spiegazione' && qualita.get(v.u.split('/').pop()) === 'hd');
    const vecchioNome = err.u.split('/').pop();
    const nuovoNome = vecchioNome.replace(/-[^-.]+\.mp4$/, (m) => '-' + 'N'.repeat(m.length - 5) + '.mp4');
    fs.renameSync(path.join(v2, err.u), path.join(v2, 'assets', nuovoNome));
    const js = M.voci.filter((v) => v.t === 'codice' && fs.readFileSync(path.join(v2, v.u), 'utf8').includes(vecchioNome));
    for (const j of js) fs.writeFileSync(path.join(v2, j.u), fs.readFileSync(path.join(v2, j.u), 'utf8').replaceAll(vecchioNome, nuovoNome));
    // (c) il manifesto della v2: impronte ricalcolate dai file veri, versione nuova
    let sw = fs.readFileSync(path.join(v2, 'sw.js'), 'utf8');
    const voci2 = M.voci.map((v) => {
      const u = v.u === err.u ? 'assets/' + nuovoNome : v.u;
      const buf = fs.readFileSync(path.join(v2, u));
      return { ...v, u, b: buf.length, h: sha(buf) };
    });
    for (const [a, b2] of M.voci.map((v, i) => [v, voci2[i]])) sw = sw.replace(`{u:"${a.u}",b:${a.b},t:"${a.t}",h:"${a.h}"}`, `{u:"${b2.u}",b:${b2.b},t:"${b2.t}",h:"${b2.h}"}`);
    const V2 = sha(Buffer.from(voci2.map((v) => v.h).join())).slice(0, 12);
    sw = sw.replaceAll(M.versione, V2);
    fs.writeFileSync(path.join(v2, 'sw.js'), sw);
    const cambiati = voci2.filter((v, i) => v.h !== M.voci[i].h || v.u !== M.voci[i].u);
    ok(cambiati.length === 2 + js.length - (js.length ? 0 : 0) && js.every((j) => fs.statSync(path.join(v1, j.u)).size === fs.statSync(path.join(v2, j.u)).size), `aggiornamento simulato: ${cambiati.map((v) => v.u.split('/').pop()).join(', ')} cambiati; immagine e codice con nome e dimensione identici`);

    await server(v1);
    const { ctx, errs, failed } = await profilo('aggiornamento', DESK);
    // scheda A: versione 1, preparata offline, resta aperta
    const A = await ctx.newPage();
    await A.goto(B + '/roots/?presentazione=1');
    const f1 = await prepara(A);
    ok(f1.fase === 'fine' && f1.stato.presenti === f1.stato.totale, `v1 preparata (${f1.stato.presenti}/${f1.stato.totale})`);
    await A.waitForTimeout(1500);
    // pubblicazione della v2: la scheda B apre la nuova versione
    await server(v2);
    const Bp = await ctx.newPage();
    await Bp.goto(B + '/roots/?presentazione=1');
    // la prima apertura scopre la versione nuova; il nuovo Service Worker prende il controllo di ENTRAMBE le schede
    let stB = null;
    for (let i = 0; i < 60; i++) {
      stB = await swMsg(Bp, { type: 'stato' });
      if (stB.versione === V2) break;
      await Bp.waitForTimeout(500);
    }
    const ctlA = await swMsg(A, { type: 'stato' });
    ok(ctlA.versione === V2, `anche la scheda vecchia ora è servita dal Service Worker nuovo (${ctlA.versione})`);
    await Bp.bringToFront();
    await Bp.reload(); // come chi riapre la demo: ora tutto della versione nuova
    await Bp.waitForTimeout(6000);
    ok(stB.versione === V2, `la nuova versione è attiva (${M.versione} → ${stB.versione})`);
    const st2 = await swMsg(Bp, { type: 'prepara' }, 300000);
    ok(st2.fase === 'fine' && st2.stato.presenti === st2.stato.totale, `v2 preparata (${st2.stato.presenti}/${st2.stato.totale}, impronte verificate)`);
    // il contenuto servito alla scheda nuova è quello della v2, per i file con stesso nome e dimensione
    const servite = await Bp.evaluate(async (urls) => {
      const out = {};
      for (const u of urls) {
        const b = await (await fetch('../' + u)).arrayBuffer();
        const d = new Uint8Array(await crypto.subtle.digest('SHA-256', b));
        out[u] = Array.from(d.slice(0, 8), (x) => x.toString(16).padStart(2, '0')).join('');
      }
      return out;
    }, [img.u, ...js.map((j) => j.u)]);
    const attese = Object.fromEntries(voci2.filter((v) => v.u === img.u || js.some((j) => j.u === v.u)).map((v) => [v.u, v.h]));
    ok(Object.keys(attese).every((u) => servite[u] === attese[u]), `stesso nome e stessa dimensione, contenuto nuovo: la scheda nuova riceve la v2 (${Object.keys(attese).map((u) => u.split('/').pop()).join(', ')})`);
    // nella cache nuova quei file portano l'impronta della v2; le caches sono due (nuova + precedente)
    const chiavi = await Bp.evaluate(() => caches.keys());
    ok(chiavi.filter((k) => k.startsWith('roots-offline-')).sort().join() === [`roots-offline-${M.versione}`, `roots-offline-${V2}`].sort().join(), `restano la versione nuova e la precedente (${chiavi.join(', ')})`);
    // la scheda A è ancora sulla v1 (codice v1 in memoria): chiede la clip «spiegazione» col NOME VECCHIO, che il server
    // della v2 non ha più → deve arrivare dalla copia della versione precedente, e le altre animazioni restano coerenti
    await A.bringToFront(); // (una scheda in secondo piano ha i video in pausa, come in un browser vero)
    const fatteA = await tutteLeAnimazioni(A, 'scheda vecchia, con rete');
    ok(fatteA.length === ANIM.length, `scheda rimasta sulla versione precedente, con rete: tutte e sei le animazioni (${fatteA.join(', ')}), «spiegazione» dal file vecchio`);
    // e senza rete, entrambe le schede
    await senzaRete(ctx);
    failed.length = 0;
    const fatteA2 = await tutteLeAnimazioni(A, 'scheda vecchia, senza rete');
    ok(fatteA2.length === ANIM.length, `scheda sulla versione precedente, senza rete: tutte e sei le animazioni`);
    for (const f of ['alba', 'notte', 'mattina']) {
      await A.locator('.atm-debug button', { hasText: new RegExp(`^${f}$`, 'i') }).first().click();
      await A.waitForTimeout(400);
    }
    await Bp.bringToFront();
    await Bp.waitForFunction(() => window.__claudia?.().state === 'IDLE', null, { timeout: 20000 }).catch(() => undefined);
    const fatteB = await tutteLeAnimazioni(Bp, 'scheda nuova, senza rete');
    ok(fatteB.length === ANIM.length, `scheda sulla versione nuova, senza rete: tutte e sei le animazioni («spiegazione» col nome nuovo)`);
    await Bp.reload();
    await Bp.waitForFunction(() => document.querySelector('.th')?.dataset.clear === '1', null, { timeout: 15000 }).catch(() => undefined); // entrata (7,8 s) e gesto: il modulo si scopre dopo, non a tempo fisso
    const rB = await look(Bp);
    ok(rB.clear === '1' && !rB.fallback, 'scheda nuova ricaricata senza rete: versione nuova completa');
    const veri = failed.filter((u) => !u.includes('__byte'));
    ok(veri.length === 0, `aggiornamento senza rete: nessuna richiesta fallita${veri.length ? ': ' + veri.slice(0, 4).join(' ') : ''}`);
    ok(errs.length === 0, `aggiornamento: nessun errore nella pagina${errs.length ? ' (' + errs[0] + ')' : ''}`);
    await ctx.close();
  }

  await stop();
  fs.writeFileSync(OUT + 'offline-conclusivo.txt', res.join('\n') + '\n');
  const bad = res.filter((r) => r.startsWith('FAIL')).length;
  console.log(bad ? `\n${bad} FALLITE su ${res.length}` : `\nTUTTE PASSATE (${res.length})`);
  process.exit(bad ? 1 : 0);
})().catch(async (e) => {
  console.error(e);
  await stop();
  process.exit(2);
});
