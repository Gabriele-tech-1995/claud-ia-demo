// Roots offline nel browser (Chromium): prima visita, ritorno, riapertura senza rete, «Prepara presentazione
// offline» + percorso completo senza rete, rete lenta, connessione persa a metà, aggiornamento della demo, cache
// incompleta, spazio esaurito, e che nella cache finiscano solo i file della build. Misura i byte davvero inviati
// dal server (tools/evento.mjs --misura), compresi quelli scaricati dal Service Worker.
// Uso: npx vite build && node tests/verifica/offline.cjs   (avvia e ferma da sé il server locale)
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const OUT = path.join(__dirname, '..', 'out') + '/';
const TMP = '/tmp/roots-offline-prove/';
const PORT = 4181;
const B = `http://127.0.0.1:${PORT}`;
const res = [];
const misure = [];
const ok = (c, m) => (res.push(`${c ? 'PASS' : 'FAIL'}  ${m}`), console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`));
const MB = (b) => `${(b / 1048576).toFixed(2)} MB`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const DESK = { viewport: { width: 1440, height: 900 } };
const TEL = { viewport: { width: 393, height: 659 }, isMobile: true, hasTouch: true };
const ARGS = ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'];

let srv = null;
const registro = []; // una riga per richiesta servita: «GET /percorso range stato byte [INTERROTTA]»
async function server(dir = path.join(ROOT, 'dist-demo'), kbps = 0) {
  await stop();
  srv = spawn(process.execPath, [path.join(ROOT, 'tools/evento.mjs'), dir, '--porta', String(PORT), '--misura', '--registro', ...(kbps ? ['--kbps', String(kbps)] : [])], { stdio: ['ignore', 'pipe', 'ignore'] });
  srv.stdout.on('data', (d) => registro.push(...String(d).split('\n').filter((l) => l.startsWith('GET '))));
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
  s.kill('SIGKILL'); // come una rete che cade di colpo: le connessioni aperte si interrompono
  await new Promise((r) => s.once('exit', r));
}
const byte = async () => Number(await (await fetch(B + '/__byte')).text());
const manifesto = (dir = path.join(ROOT, 'dist-demo')) => {
  const sw = fs.readFileSync(path.join(dir, 'sw.js'), 'utf8');
  const versione = /versione:"([^"]+)"/.exec(sw)[1];
  const voci = [...sw.matchAll(/\{u:"([^"]+)",b:(\d+),t:"(\w+)",h:"(\w+)"\}/g)].map((m) => ({ u: m[1], b: Number(m[2]), t: m[3], h: m[4] }));
  return { versione, voci };
};

async function profilo(nome, opts) {
  const dir = TMP + nome;
  fs.rmSync(dir, { recursive: true, force: true });
  const ctx = await chromium.launchPersistentContext(dir, { ...opts, args: ARGS });
  const errs = [];
  const failed = [];
  ctx.on('page', (p) => {
    p.on('pageerror', (e) => errs.push(e.message));
    p.on('requestfailed', (r) => failed.push(r.url().replace(B, '')));
  });
  for (const p of ctx.pages()) await p.close();
  return { ctx, errs, failed };
}
const swMsg = (p, msg, ms = 20000) =>
  p.evaluate(
    ([msg, ms]) =>
      new Promise((res) => {
        const w = navigator.serviceWorker.controller;
        if (!w) return res({ errore: 'nessun Service Worker' });
        const c = new MessageChannel();
        c.port1.onmessage = (e) => res(e.data);
        w.postMessage(msg, [c.port2]);
        setTimeout(() => res({ errore: 'timeout' }), ms);
      }),
    [msg, ms],
  );
const stato = (p) => swMsg(p, { type: 'stato' });
async function contenuto(p) {
  return p.evaluate(async () => {
    const out = [];
    for (const k of await caches.keys()) {
      const c = await caches.open(k);
      for (const r of await c.keys()) {
        const resp = await c.match(r);
        out.push({ cache: k, url: r.url.replace(location.origin, ''), size: (await resp.blob()).size });
      }
    }
    return out;
  });
}
const look = (p) =>
  p.evaluate(() => {
    const r = document.querySelector('.th');
    const av = document.querySelector('[data-claudia-avatar]');
    return { clear: r?.dataset.clear, view: r?.dataset.view, fallback: av?.hasAttribute('data-fallback'), claudia: window.__claudia?.(), ctl: !!navigator.serviceWorker?.controller };
  });
async function visita(ctx, url, ms, opts = {}) {
  const p = await ctx.newPage();
  await byte();
  const t0 = Date.now();
  await p.goto(url, { waitUntil: 'domcontentloaded' }).catch((e) => (p.__err = e.message));
  let usabile = null;
  while (Date.now() - t0 < ms) {
    if (usabile === null && !p.__err) {
      const s = await look(p).catch(() => ({}));
      if (s.clear === '1') usabile = (Date.now() - t0) / 1000;
    }
    await sleep(200);
  }
  const b = await byte().catch(() => 0);
  if (!opts.keep) {
    const s = await look(p).catch(() => ({}));
    await p.close();
    return { b, usabile, s };
  }
  return { p, b, usabile };
}
const entra = async (p) => {
  if (await p.locator('.th-start').isVisible().catch(() => false)) await p.locator('.th-start').click();
  await p.locator('.th-field input').nth(0).fill('demo@example.com');
  await p.locator('.th-field input').nth(1).fill('demo');
  await p.locator('.th-act .th-go').click();
  return p.waitForSelector('.cmd-bar input', { timeout: 15000 }).then(() => true, () => false);
};

(async () => {
  fs.mkdirSync(TMP, { recursive: true });
  fs.mkdirSync(OUT, { recursive: true });
  const M = manifesto();
  const nomi = new Set(M.voci.map((v) => '/' + v.u));
  const totale = M.voci.reduce((s, v) => s + v.b, 0);
  console.log(`manifesto ${M.versione}: ${M.voci.length} file, ${MB(totale)}`);
  await server();

  // ── 1. prima visita, ritorno, terzo accesso (telefono e computer) · confronto senza Service Worker ──
  for (const [n, opts] of [['telefono', TEL], ['computer', DESK]]) {
    for (const sw of ['senza', 'con']) {
      const { ctx, errs } = await profilo(`visite-${n}-${sw}`, { ...opts, serviceWorkers: sw === 'senza' ? 'block' : 'allow' });
      registro.length = 0;
      const v1 = await visita(ctx, B + '/roots/', 15000);
      const dopoPrima = registro.length;
      const v2 = await visita(ctx, B + '/roots/', 15000);
      const v3 = await visita(ctx, B + '/roots/', 15000);
      const v4 = await visita(ctx, B + '/roots/', 15000);
      misure.push(`${n}, ${sw} Service Worker: 1ª visita ${MB(v1.b)} (accesso usabile a ${v1.usabile?.toFixed(1)} s) · 2ª ${MB(v2.b)} · 3ª ${MB(v3.b)} · 4ª ${MB(v4.b)}`);
      if (sw === 'con') {
        // dalla seconda visita ogni clip passa dal Service Worker: se ne scarica una volta sola, poi resta salvata
        const scaricate = registro.slice(dopoPrima).filter((l) => /\.mp4 - 200 /.test(l)).map((l) => l.split(' ')[1]);
        const doppie = scaricate.filter((u, i) => scaricate.indexOf(u) !== i);
        ok(doppie.length === 0, `${n}: nelle visite 2–4 nessuna clip scaricata due volte (${scaricate.length} clip nuove, una volta sola; dalla 3ª visita arrivano solo clip mai usate prima)`);
        const p = await ctx.newPage();
        await p.goto(B + '/roots/');
        await p.waitForTimeout(3000);
        const c = await contenuto(p);
        const estranei = c.filter((e) => !nomi.has(e.url) && !(e.cache === 'roots-meta'));
        ok(estranei.length === 0 && c.every((e) => !e.url.includes('?')), `${n}: in cache solo file della build, senza parametri (${c.length} voci${estranei.length ? ', estranei: ' + estranei.map((e) => e.url).join(' ') : ''})`);
        const rotti = c.filter((e) => nomi.has(e.url) && M.voci.find((v) => '/' + v.u === e.url).b !== e.size && !e.url.endsWith('.html'));
        ok(rotti.length === 0, `${n}: nessun file salvato a metà`);
        const s = await stato(p);
        misure.push(`${n}: dopo 3 visite sul dispositivo ${s.presenti}/${s.totale} file, ${MB(s.byteSalvati)} (clip salvate: ${c.filter((e) => e.url.endsWith('.mp4')).map((e) => e.url.split('/').pop().split('-')[0]).join(', ')})`);
        await p.close();
        // ── 2. riapertura senza rete dopo le visite ──
        await stop();
        const o = await ctx.newPage();
        await o.goto(B + '/roots/').catch(() => undefined);
        // dal 23/12 l'entrata dura 7,8 s e il modulo si scopre col gesto che la segue: a 6 s lei sta ancora
        // camminando. Si aspetta che il modulo sia scoperto (al più 15 s) e si chiede anche che l'entrata sia
        // stata quella vera, camminata, non la comparsa da ferma.
        await o.waitForFunction(() => document.querySelector('.th')?.dataset.clear === '1', null, { timeout: 15000 }).catch(() => undefined);
        const so = await look(o);
        const arrivo = await o.evaluate(() => window.__arrivo?.kind);
        ok(so.clear === '1' && !so.fallback && so.claudia?.clip && arrivo === 'walk', `${n}, senza rete dopo 3 visite: la demo si riapre, Claudia entra camminando (arrivo ${arrivo}, clip ${so.claudia?.clip}), accesso visibile`);
        const dentro = await entra(o);
        await o.waitForTimeout(4000);
        ok(dentro, `${n}, senza rete: accesso dimostrativo e conversazione funzionano`);
        await o.screenshot({ path: `${OUT}offline-riapertura-${n}.jpg`, type: 'jpeg', quality: 70 });
        await o.close();
        await server();
      }
      ok(errs.length === 0, `${n}, ${sw} Service Worker: nessun errore nella pagina${errs.length ? ' (' + errs[0] + ')' : ''}`);
      await ctx.close();
    }
  }

  // ── 3. prima visita già senza rete: niente promesse ──
  {
    await stop();
    const { ctx } = await profilo('mai-visto', TEL);
    const p = await ctx.newPage();
    const err = await p.goto(B + '/roots/').then(() => null, (e) => e.message.split('\n')[0]);
    ok(!!err, `mai aperta prima e senza rete: il browser non trova la pagina (nessun offline promesso): ${err}`);
    await ctx.close();
    await server();
  }

  // ── 4. «Prepara presentazione offline» e percorso completo senza rete ──
  {
    await server(undefined, 4000); // ~4 Mbit/s: si vede l'avanzamento
    const { ctx, errs, failed } = await profilo('presentazione', DESK);
    const p = await ctx.newPage();
    await byte();
    await p.goto(B + '/roots/?presentazione=1');
    await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 20000 });
    await p.waitForSelector('.pres-offline');
    await p.waitForTimeout(2500);
    const prima = await p.locator('.pres-offline').innerText();
    await p.getByRole('button', { name: /Prepara presentazione offline|Verifica di nuovo/ }).click();
    const viste = new Set();
    const t0 = Date.now();
    while (Date.now() - t0 < 180000) {
      const t = await p.locator('.pres-offline').innerText();
      if (/^Scarico|^Verifico/.test(t)) viste.add(t.split('\n')[0].replace(/ · .*/, ''));
      if ((await p.locator('.pres-offline').getAttribute('data-pronta')) === '1' || /Non riuscito|Incompleta/.test(t)) break;
      await sleep(250);
    }
    const dopo = await p.locator('.pres-offline').innerText();
    const sec = (Date.now() - t0) / 1000;
    const b = await byte();
    ok((await p.locator('.pres-offline').getAttribute('data-pronta')) === '1', `presentazione: «${dopo.split('\n')[0]}» in ${sec.toFixed(1)} s`);
    ok(viste.size >= 2, `presentazione: avanzamento mostrato (${[...viste].slice(0, 3).join(' → ')} …)`);
    misure.push(`presentazione: prima «${prima.split('\n')[0]}»; dall'apertura alla fine della preparazione ${MB(b)} scaricati (rete ~4 Mbit/s, preparazione ${sec.toFixed(1)} s)`);
    await p.screenshot({ path: `${OUT}offline-pronta.jpg`, type: 'jpeg', quality: 75 });
    await stop();
    // ricarica senza rete, poi tutto il percorso, poi tutte le animazioni e tutte le atmosfere, poi il telefono
    failed.length = 0;
    await p.reload();
    await p.waitForTimeout(9000);
    const s0 = await look(p);
    ok(s0.clear === '1' && !s0.fallback, `senza rete, ricaricata: si apre con Claudia animata (${s0.claudia?.clip})`);
    await p.getByRole('button', { name: 'Percorso completo' }).click();
    await p.waitForFunction(() => /Percorso completato/.test(document.querySelector('.pres-status')?.textContent || ''), null, { timeout: 90000 }).catch(() => undefined);
    const st = await p.locator('.pres-status').first().innerText();
    ok(/Percorso completato/.test(st), `senza rete: percorso completo (accesso → saluto → messaggio → risposta → avviso): «${st}»`);
    const clips = new Set();
    // i sei comandi del pannello dal 23/12 (sorriso ed errore non esistono più col volto nuovo)
    // Un'animazione chiesta mentre ne gira un'altra parte quando questa finisce (la spiegazione dura 8 s): la sua
    // clip si aspetta quindi fino a 10 s, non 3 come prima (con 3 s l'esito dipendeva dal carico della macchina).
    const clipDi = { Saluto: 'saluto', 'Riposo 2 (sguardo)': 'riposo2', 'Cenno del capo': 'ascolto', Spiegazione: 'spiegazione', 'Gesto per il modulo': 'gesto' };
    for (const label of ['Saluto', 'Riposo', 'Riposo 2 (sguardo)', 'Cenno del capo', 'Spiegazione', 'Gesto per il modulo']) {
      await p.getByRole('button', { name: label, exact: true }).click();
      const fine = Date.now() + 10000;
      for (let i = 0; i < 20 || (clipDi[label] && !clips.has(clipDi[label]) && Date.now() < fine); i++) {
        const c = (await look(p)).claudia?.clip;
        if (c) clips.add(c);
        await sleep(150);
      }
      await p.waitForTimeout(1500);
    }
    const attese = ['saluto', 'riposo2', 'ascolto', 'spiegazione', 'gesto'];
    ok(attese.every((c) => clips.has(c)), `senza rete: tutte le animazioni partono (${[...clips].join(', ')})`);
    for (const fase of ['alba', 'mattina', 'pomeriggio', 'tramonto', 'crepuscolo', 'notte']) {
      const btn = p.locator(`.atm-debug button`, { hasText: new RegExp(`^${fase}$`, 'i') });
      if (await btn.count()) await btn.first().click();
      await p.waitForTimeout(700);
    }
    await p.setViewportSize(TEL.viewport);
    await p.reload();
    // come sopra: si aspetta la fine di entrata e gesto (modulo scoperto), non un tempo fisso
    await p.waitForFunction(() => document.querySelector('.th')?.dataset.clear === '1', null, { timeout: 15000 }).catch(() => undefined);
    const st2 = await look(p);
    ok(st2.clear === '1' && !st2.fallback && st2.claudia?.clip, `senza rete, formato telefono dopo ricarica: clip per telefono (${st2.claudia?.clip})`);
    const veri = failed.filter((u) => !u.includes('/__byte'));
    ok(veri.length === 0, `senza rete: nessuna richiesta della demo fallita (atmosfere, caratteri, clip)${veri.length ? ': ' + veri.slice(0, 4).join(' ') : ''}`);
    ok(errs.length === 0, `presentazione: nessun errore nella pagina${errs.length ? ' (' + errs[0] + ')' : ''}`);
    await p.screenshot({ path: `${OUT}offline-telefono-senza-rete.jpg`, type: 'jpeg', quality: 70 });
    await ctx.close();
    await server();
  }

  // ── 5. rete lenta (circa 3G) alla prima visita ──
  {
    await server(undefined, 730); // ~0,75 Mbit/s, come un 3G
    const lente = {};
    for (const sw of ['senza', 'con']) {
      const { ctx, errs } = await profilo(`lenta-${sw}`, { ...TEL, serviceWorkers: sw === 'senza' ? 'block' : 'allow' });
      const v = await visita(ctx, B + '/roots/', 40000);
      lente[sw] = v;
      misure.push(`telefono, rete lenta (~0,75 Mbit/s), ${sw} Service Worker, 40 s: ${MB(v.b)}, accesso usabile a ${v.usabile?.toFixed(1)} s, Claudia ${v.s.claudia?.clip ?? 'posa statica'}`);
      ok(errs.length === 0, `rete lenta, ${sw} Service Worker: nessun errore`);
      await ctx.close();
    }
    ok(lente.con.usabile !== null && lente.con.usabile <= (lente.senza.usabile ?? 99) + 1, `rete lenta: il Service Worker non ritarda l'accesso (${lente.con.usabile?.toFixed(1)} s contro ${lente.senza.usabile?.toFixed(1)} s)`);
    await server();
  }

  // ── 6. connessione persa a metà download di una clip: nessuna copia a metà ──
  {
    const { ctx, errs } = await profilo('caduta', DESK);
    await visita(ctx, B + '/roots/', 8000); // il Service Worker si installa
    await server(undefined, 120);
    const p = await ctx.newPage();
    await p.goto(B + '/roots/?presentazione=1');
    await p.waitForTimeout(5000); // le clip stanno arrivando lentamente (anche dal Service Worker)
    await stop();
    await p.waitForTimeout(3000);
    const c = await contenuto(p);
    const mezze = c.filter((e) => e.url.endsWith('.mp4') && M.voci.find((v) => '/' + v.u === e.url)?.b !== e.size);
    ok(mezze.length === 0, `rete caduta durante il download delle clip: nessuna clip salvata a metà (${c.filter((e) => e.url.endsWith('.mp4')).length} clip intere salvate)`);
    const s = await look(p);
    ok(s.view === 'entrance', 'rete caduta: la pagina resta in piedi');
    await server();
    await p.reload();
    await p.waitForFunction(() => document.querySelector('.th')?.dataset.clear === '1', null, { timeout: 15000 }).catch(() => undefined); // entrata e gesto, poi il modulo
    ok((await look(p)).clear === '1', 'rete tornata: si ricarica e continua normalmente');
    ok(errs.length === 0, `rete caduta: nessun errore nella pagina${errs.length ? ' (' + errs[0] + ')' : ''}`);
    await ctx.close();
  }

  // ── 7. aggiornamento della demo pubblicata: nuova versione, le clip già salvate non si riscaricano ──
  {
    const v1 = TMP + 'v1';
    const v2 = TMP + 'v2';
    for (const d of [v1, v2]) {
      fs.rmSync(d, { recursive: true, force: true });
      fs.cpSync(path.join(ROOT, 'dist-demo'), d, { recursive: true });
    }
    // v2: la pagina cambia (un segno visibile), quindi cambia la versione; i file con hash restano uguali
    const html = fs.readFileSync(v2 + '/roots/index.html', 'utf8').replace('<div id="root"></div>', '<div id="root"></div><i id="v2"></i>');
    fs.writeFileSync(v2 + '/roots/index.html', html);
    let sw = fs.readFileSync(v2 + '/sw.js', 'utf8');
    sw = sw.replaceAll(M.versione, 'aggiornata01').replace(/\{u:"roots\/index.html",b:\d+/, `{u:"roots/index.html",b:${Buffer.byteLength(html)}`);
    fs.writeFileSync(v2 + '/sw.js', sw);
    await server(v1);
    const { ctx, errs } = await profilo('aggiorna', DESK);
    await visita(ctx, B + '/roots/', 12000);
    await visita(ctx, B + '/roots/', 12000);
    const p0 = await ctx.newPage();
    await p0.goto(B + '/roots/');
    await p0.waitForTimeout(2000);
    const prima = await stato(p0);
    await p0.close();
    await server(v2);
    const a = await visita(ctx, B + '/roots/', 10000); // scopre la nuova versione, si installa
    const p = await ctx.newPage();
    await byte();
    await p.goto(B + '/roots/');
    await p.waitForTimeout(8000);
    const b = await byte();
    const s = await stato(p);
    const caches_ = await p.evaluate(() => caches.keys());
    ok(s.versione === 'aggiornata01' && (await p.locator('#v2').count()) === 1, `aggiornamento: nuova versione attiva e pagina nuova (${s.versione})`);
    ok(caches_.includes('roots-offline-aggiornata01') && caches_.includes('roots-offline-' + M.versione) && caches_.filter((k) => k.startsWith('roots-offline-')).length === 2, `aggiornamento: restano la versione nuova e la precedente, per una pagina ancora aperta (${caches_.join(', ')})`);
    const nuovi = (await contenuto(p)).filter((e) => e.cache === 'roots-offline-aggiornata01').length;
    ok(nuovi >= prima.presenti - 1, `aggiornamento: i file già salvati passano alla nuova versione senza riscaricarli (${prima.presenti} → ${nuovi} nella nuova cache)`);
    misure.push(`aggiornamento: scoperta ${MB(a.b)}, prima apertura nuova versione ${MB(b)} (stesse clip, solo la pagina cambiata)`);
    ok(errs.length === 0, `aggiornamento: nessun errore${errs.length ? ' (' + errs[0] + ')' : ''}`);
    await ctx.close();
    await server();
  }

  // ── 8. cache incompleta o rovinata: si vede, e «Prepara» la ripara ──
  {
    const { ctx } = await profilo('incompleta', DESK);
    const p = await ctx.newPage();
    await p.goto(B + '/roots/?presentazione=1');
    await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 20000 });
    const r1 = await swMsg(p, { type: 'prepara' }, 180000).catch(() => null);
    await p.waitForTimeout(500);
    let s = await stato(p);
    ok(s.presenti === s.totale, `cache completa prima della prova (${s.presenti}/${s.totale})`);
    // si tolgono 3 file e se ne tronca uno (come un salvataggio interrotto di un altro programma)
    const rovinati = await p.evaluate(async () => {
      const c = await caches.open((await caches.keys()).find((k) => k.startsWith('roots-offline-') && k !== 'roots-meta'));
      const keys = await c.keys();
      const vid = keys.filter((r) => r.url.endsWith('.mp4'));
      const img = keys.filter((r) => r.url.endsWith('.webp'));
      await c.delete(vid[0]);
      await c.delete(img[0]);
      await c.delete(img[1]);
      const pezzo = (await (await c.match(vid[1])).blob()).slice(0, 1000);
      await c.put(vid[1], new Response(pezzo, { headers: { 'Content-Type': 'video/mp4' } }));
      return [vid[0], img[0], img[1], vid[1]].map((r) => r.url.split('/').pop());
    });
    s = await stato(p);
    ok(s.presenti === s.totale - 4 && s.mancanti.length === 4, `cache rovinata: riconosciuti i 4 file mancanti o troncati (${s.mancanti.map((u) => u.split('/').pop()).join(', ')})`);
    await p.waitForTimeout(5500);
    const avviso = await p.locator('.pres-offline').innerText();
    ok(/Sul dispositivo: \d+\/\d+/.test(avviso), `il pannello non dice «pronta»: «${avviso.split('\n')[0]}»`);
    await byte();
    await p.getByRole('button', { name: /Prepara presentazione offline|Verifica di nuovo/ }).click();
    await p.waitForFunction(() => document.querySelector('.pres-offline')?.getAttribute('data-pronta') === '1', null, { timeout: 120000 }).catch(() => undefined);
    const b = await byte();
    s = await stato(p);
    ok(s.presenti === s.totale, `«Prepara» ripara solo ciò che manca: ${s.presenti}/${s.totale}, riscaricati ${MB(b)}`);
    void r1;
    void rovinati;
    await ctx.close();
  }

  // ── 9. spazio esaurito: lo dice, e la demo continua a funzionare online ──
  {
    const { ctx, errs } = await profilo('spazio', DESK);
    const p = await ctx.newPage();
    await p.goto(B + '/roots/?presentazione=1');
    await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 20000 });
    const cdp = await ctx.newCDPSession(p);
    await cdp.send('Storage.overrideQuotaForOrigin', { origin: B, quotaSize: 6 * 1048576 });
    await p.getByRole('button', { name: /Prepara presentazione offline|Verifica di nuovo/ }).click();
    await p.waitForFunction(() => /Incompleta|Non riuscito|Pronta/.test(document.querySelector('.pres-offline')?.textContent || ''), null, { timeout: 120000 }).catch(() => undefined);
    const t = await p.locator('.pres-offline').innerText();
    ok(/Incompleta|Non riuscito/.test(t) && /spazio/i.test(t), `spazio insufficiente: lo dice chiaramente («${t.split('\n')[0].slice(0, 140)}»)`);
    ok((await p.locator('.pres-offline').getAttribute('data-pronta')) !== '1', 'spazio insufficiente: non si dichiara pronta');
    // (il clic nel pannello non salta più la camminata: si aspetta che Claudia arrivi al banco)
    await p.waitForFunction(() => document.querySelector('.th')?.dataset.clear === '1', null, { timeout: 15000 }).catch(() => undefined);
    ok((await look(p)).clear === '1', 'spazio insufficiente: la demo funziona lo stesso');
    ok(errs.length === 0, `spazio: nessun errore nella pagina${errs.length ? ' (' + errs[0] + ')' : ''}`);
    await ctx.close();
  }

  // ── 10. un servizio reale futuro non passa mai dalla cache ──
  {
    const { ctx } = await profilo('servizi', DESK);
    const p = await ctx.newPage();
    await p.goto(B + '/roots/');
    await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 20000 });
    await p.evaluate(() => Promise.all(['../api/accesso', '../api/chat?token=prova'].map((u) => fetch(u, { method: u.includes('chat') ? 'GET' : 'POST', body: u.includes('chat') ? undefined : '{}' }).catch(() => null))));
    await p.waitForTimeout(800);
    const c = await contenuto(p);
    ok(!c.some((e) => e.url.includes('/api/')), 'richieste a servizi (accesso, chat) mai salvate in cache');
    await stop();
    const r = await p.evaluate(() => fetch('../api/chat').then((x) => `risposta ${x.status}`, (e) => `errore di rete (${e.name})`));
    ok(/errore di rete/.test(r), `senza rete un servizio fallisce davvero, nessuna risposta finta dalla cache: ${r}`);
    await ctx.close();
  }

  await stop();
  console.log('\nMISURE\n' + misure.join('\n'));
  fs.writeFileSync(OUT + 'offline-misure.txt', misure.join('\n') + '\n\n' + res.join('\n') + '\n');
  const bad = res.filter((r) => r.startsWith('FAIL')).length;
  console.log(bad ? `\n${bad} FALLITE su ${res.length}` : `\nTUTTE PASSATE (${res.length})`);
  process.exit(bad ? 1 : 0);
})().catch(async (e) => {
  console.error(e);
  await stop();
  process.exit(2);
});
