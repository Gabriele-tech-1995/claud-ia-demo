// Assetto da palco (?palco=1) sulla copia per l'evento (dist-evento), come la userà chi presenta:
//  1. l'atmosfera resta sul pomeriggio anche se l'orologio del computer segna le 23;
//  2. in sala si vede solo la scena: il pannello parte nascosto, P lo mostra e lo nasconde;
//  3. l'entrata è quella vera (camminata), il sito normale senza parametro non cambia;
//  4. tasti 1–6 (animazioni) e 0 («Rifai l'entrata»);
//  5. dopo la prima apertura si spegne il server: ricarica, entrata, accesso, messaggio e risposta senza rete;
//  6. «Azzera» riparte nello stesso assetto.
// Uso: npm run pacchetto:evento && node tests/verifica/palco.cjs   (avvia e ferma da sé dist-evento/evento.mjs)
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const DIR = path.join(ROOT, 'dist-evento');
const OUT = path.join(__dirname, '..', 'out') + '/';
const PORT = 4186;
const B = `http://127.0.0.1:${PORT}`;
const res = [];
const ok = (c, m) => (res.push(c), console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ARGS = ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'];

let srv = null;
async function server() {
  srv = spawn(process.execPath, [path.join(DIR, 'evento.mjs'), path.join(DIR, 'demo'), '--porta', String(PORT)], { stdio: 'ignore' });
  for (let i = 0; i < 50; i++) {
    try {
      if ((await fetch(`${B}/roots/`)).ok) return;
    } catch {
      /* non ancora */
    }
    await sleep(200);
  }
  throw new Error('il server della copia per l\'evento non parte');
}
const stop = async () => {
  if (!srv) return;
  srv.kill();
  srv = null;
  await sleep(400);
};
const look = (p) =>
  p.evaluate(() => {
    const r = document.querySelector('.th');
    return {
      clear: r?.dataset.clear,
      view: r?.dataset.view,
      fase: r?.dataset.atmo ?? r?.dataset.phase ?? document.documentElement.dataset.atmo ?? null,
      dati: { ...(r?.dataset ?? {}) },
      pannello: document.querySelectorAll('.pres').length,
      fallback: !!document.querySelector('[data-claudia-avatar][data-fallback]'),
      claudia: window.__claudia?.(),
      arrivo: window.__arrivo?.kind,
      ctl: !!navigator.serviceWorker?.controller,
    };
  });
// l'orologio del computer segna le 23:10: fuori dall'assetto da palco sarebbe notte
const NOTTE = () => {
  const D = Date;
  const quando = new D();
  quando.setHours(23, 10, 0, 0);
  const scarto = quando.getTime() - D.now();
  class Finta extends D {
    constructor(...a) {
      if (a.length) super(...a);
      else super(D.now() + scarto);
    }
    static now() {
      return D.now() + scarto;
    }
  }
  window.Date = Finta;
};
const pronta = (p) => p.waitForFunction(() => document.querySelector('.th')?.dataset.clear === '1', null, { timeout: 25000 }).catch(() => undefined);

(async () => {
  if (!fs.existsSync(path.join(DIR, 'demo', 'roots', 'index.html'))) {
    console.error('Manca dist-evento: prima npm run pacchetto:evento');
    process.exit(2);
  }
  fs.mkdirSync(OUT, { recursive: true });
  await server();
  const b = await chromium.launch({ args: ARGS });
  const ctx = await b.newContext({ viewport: { width: 1920, height: 1080 }, serviceWorkers: 'allow' });
  await ctx.addInitScript(NOTTE);
  const errs = [];
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errs.push(e.message));

  // confronto: il sito normale alle 23 è notturno e non ha pannello
  await p.goto(`${B}/roots/`);
  await pronta(p);
  const normale = await look(p);
  const faseDi = (s) => s.dati.atm;
  ok(normale.pannello === 0 && normale.dati.tone === 'scuro', `sito normale alle 23:10: nessun pannello, atmosfera notturna (${faseDi(normale)}, tono ${normale.dati.tone})`);

  // 1-3. assetto da palco
  await p.evaluate(() => sessionStorage.clear());
  await p.goto(`${B}/roots/?palco=1`);
  await pronta(p);
  const palco = await look(p);
  ok(palco.dati.tone === 'chiaro' && /pomeriggio|afternoon/i.test(String(faseDi(palco))), `palco alle 23:10: resta il pomeriggio (${faseDi(palco)}, tono ${palco.dati.tone})`);
  ok(palco.pannello === 0, 'palco: in sala si vede solo la scena (pannello nascosto)');
  ok(palco.arrivo === 'walk' && !palco.fallback, `palco: entrata vera, camminata (arrivo ${palco.arrivo})`);
  await p.screenshot({ path: `${OUT}palco-scena.jpg`, type: 'jpeg', quality: 75 });
  await p.keyboard.press('p');
  await sleep(400);
  ok((await p.locator('.pres').count()) === 1, 'palco: P mostra il pannello di chi presenta');
  await p.screenshot({ path: `${OUT}palco-pannello.jpg`, type: 'jpeg', quality: 75 });
  await p.keyboard.press('p');
  await sleep(400);
  ok((await p.locator('.pres').count()) === 0, 'palco: P lo nasconde di nuovo');

  // 4. tasti delle animazioni
  const viste = new Set();
  for (const k of ['1', '5', '6', '4']) {
    await p.keyboard.press(k);
    for (let i = 0; i < 14; i++) {
      const c = (await look(p)).claudia?.clip;
      if (c) viste.add(c);
      await sleep(150);
    }
    await sleep(5500);
  }
  ok(['saluto', 'spiegazione', 'gesto', 'ascolto'].every((c) => viste.has(c)), `palco: i tasti 1, 5, 6, 4 fanno partire saluto, spiegazione, gesto e cenno (${[...viste].join(', ')})`);

  // 5. senza rete: si aspetta che la copia nel browser sia completa, poi si spegne il server
  await p.keyboard.press('p');
  await p.waitForFunction(() => document.querySelector('.pres-offline')?.dataset.pronta === '1', null, { timeout: 120000 }).catch(() => undefined);
  const copia = await p.evaluate(() => document.querySelector('.pres-offline')?.textContent?.trim());
  ok(/^Pronta anche senza rete/.test(copia || ''), `palco: copia nel browser completata da sola, senza premere nulla («${copia}»)`);
  await p.keyboard.press('p');
  await stop();
  const fallite = [];
  p.on('requestfailed', (r) => fallite.push(r.url()));
  await p.keyboard.press('0');
  await sleep(1500);
  await pronta(p);
  const rifatta = await look(p);
  ok(rifatta.arrivo === 'walk' && rifatta.clear === '1' && !rifatta.fallback, `senza rete: il tasto 0 rifà l'entrata, camminata (arrivo ${rifatta.arrivo})`);
  ok(/pomeriggio|afternoon/i.test(String(faseDi(rifatta))) && rifatta.pannello === 0, 'senza rete, dopo «Rifai l\'entrata»: stesso pomeriggio, pannello ancora nascosto');
  await p.reload().catch(() => undefined);
  await pronta(p);
  const ricaricata = await look(p);
  ok(ricaricata.clear === '1' && !ricaricata.fallback && ricaricata.claudia?.clip, `senza rete: la pagina ricaricata si riapre con Claudia animata (${ricaricata.claudia?.clip})`);
  // chi presenta accede quando Claudia ha finito entrata, gesto e saluto (un gesto chiesto prima aspetta la fine)
  await p.waitForFunction(() => window.__claudia?.().state === 'IDLE', null, { timeout: 30000 }).catch(() => undefined);
  await p.locator('input[type=email]').fill('laura@example.com');
  await p.locator('input[type=password]').fill('prova');
  await p.keyboard.press('Enter');
  await p.locator('.cmd-bar input').waitFor({ timeout: 20000 });
  await sleep(2500);
  await p.locator('.cmd-bar input').fill('Buongiorno');
  await p.keyboard.press('Enter');
  let spiega = false;
  for (let i = 0; i < 40 && !spiega; i++) {
    spiega = (await look(p)).claudia?.clip === 'spiegazione';
    await sleep(150);
  }
  const regia = spiega ? '' : ' · regia: ' + (await p.evaluate(() => (window.__regia?.log ?? []).slice(-4).join(' | ')));
  ok(spiega && (await p.locator('.turn-text').count()) > 0, `senza rete: accesso, messaggio, risposta con il gesto di spiegazione${regia}`);
  await p.screenshot({ path: `${OUT}palco-chat-senza-rete.jpg`, type: 'jpeg', quality: 75 });

  // 6. «Azzera» riparte nello stesso assetto (i tasti valgono fuori dalle caselle di testo)
  // dalla prossima apertura il blocco dello schermo è contato (il browser di prova non ha uno schermo da tenere acceso):
  // come quello vero, viene rilasciato quando la pagina si nasconde
  await p.addInitScript(() => {
    const wl = { richieste: 0, attivi: [] };
    window.__wl = wl;
    Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: async () => {
      wl.richieste++;
      const ascolti = [];
      const b = { release: async () => { wl.attivi = wl.attivi.filter((x) => x !== b); ascolti.forEach((f) => f()); }, addEventListener: (_t, f) => ascolti.push(f) };
      wl.attivi.push(b);
      return b;
    } } });
  });
  await p.evaluate(() => document.activeElement?.blur?.());
  await p.keyboard.press('p');
  await p.getByRole('button', { name: /Azzera/ }).click();
  await sleep(1500);
  await pronta(p);
  const azzerata = await look(p);
  ok(new URL(p.url()).searchParams.get('palco') === '1' && azzerata.view !== 'inside' && /pomeriggio|afternoon/i.test(String(faseDi(azzerata))) && azzerata.pannello === 0, `senza rete: «Azzera» riparte dall'ingresso, nello stesso assetto (${p.url().split('/roots/')[1]})`);
  const vere = fallite.filter((u) => !u.includes('/__'));
  // ── guardie del palco (presentation/palcoGuardie.ts), ancora senza rete ──
  await p.mouse.move(400, 400);
  await p.waitForTimeout(3600);
  const fermo = await p.evaluate(() => document.documentElement.dataset.puntatore);
  await p.mouse.move(420, 420);
  const mosso = await p.evaluate(() => document.documentElement.dataset.puntatore ?? 'visibile');
  ok(fermo === 'nascosto' && mosso === 'visibile', `puntatore: sparisce dopo 3 s fermo e torna al primo movimento (${fermo} → ${mosso})`);
  await p.goBack().catch(() => undefined);
  await p.waitForTimeout(500);
  ok(new URL(p.url()).searchParams.get('palco') === '1' && (await p.locator('.th').count()) === 1, 'tasto Indietro: la demo resta dov\'è');
  const menu = await p.evaluate(() => {
    const e = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    document.querySelector('.th').dispatchEvent(e);
    return e.defaultPrevented;
  });
  ok(menu, 'tasto destro e pressione lunga: nessun menu sulla scena');
  const menuCampo = await p.evaluate(() => {
    const campo = document.querySelector('input, textarea');
    if (!campo) return 'nessun campo';
    const e = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    campo.dispatchEvent(e);
    return e.defaultPrevented ? 'bloccato' : 'libero';
  });
  ok(menuCampo === 'libero', `tasto destro dentro un campo di testo: resta disponibile (${menuCampo})`);
  const wl0 = await p.evaluate(() => ({ richieste: window.__wl?.richieste, attivi: window.__wl?.attivi.length }));
  ok(wl0.richieste >= 1 && wl0.attivi === 1, `schermo tenuto acceso: chiesto all'apertura, un solo blocco attivo (${wl0.richieste} richieste, ${wl0.attivi} attivi)`);
  // la pagina finisce dietro un'altra finestra e torna: Claudia riprende a muoversi
  const vis = (h) => p.evaluate((hidden) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (hidden ? 'hidden' : 'visible') });
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
    document.dispatchEvent(new Event('visibilitychange'));
  }, h);
  await vis(true);
  await p.evaluate(() => Promise.all((window.__wl?.attivi ?? []).map((b) => b.release())));
  await p.waitForTimeout(3000);
  await vis(false);
  await p.waitForTimeout(1500);
  const wl1 = await p.evaluate(() => ({ richieste: window.__wl?.richieste, attivi: window.__wl?.attivi.length }));
  ok(wl1.richieste > wl0.richieste && wl1.attivi === 1, `schermo tenuto acceso: richiesto di nuovo al ritorno (${wl1.richieste} richieste, ${wl1.attivi} attivo)`);
  const v1 = (await look(p)).claudia;
  await p.waitForTimeout(1500);
  const v2 = (await look(p)).claudia;
  ok(v1 && v2 && (v1.clip !== v2.clip || v1.progress !== v2.progress), `pagina nascosta e tornata visibile: Claudia riprende (${v1?.clip} ${v1?.progress?.toFixed(2)} → ${v2?.clip} ${v2?.progress?.toFixed(2)})`);
  // il proiettore cambia risoluzione a presentazione avviata: la scena si ridispone senza barre né errori
  for (const [w, h] of [[1280, 720], [1920, 1080]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(1200);
    const g = await p.evaluate(() => {
      const r = document.querySelector('canvas').getBoundingClientRect();
      return { dentro: r.top >= -2 && r.bottom <= innerHeight + 2 && r.width > 100, barre: document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight };
    });
    ok(g.dentro && !g.barre, `cambio di risoluzione a ${w}×${h}: Claudia in scena, nessuna barra di scorrimento`);
  }
  ok(vere.length === 0, `senza rete: nessuna richiesta fallita${vere.length ? ' (' + vere.slice(0, 3).join(' ') + ')' : ''}`);
  ok(errs.length === 0, `nessun errore nella pagina${errs.length ? ' (' + errs[0] + ')' : ''}`);
  await b.close();
  await stop();
  const falliti = res.filter((x) => !x).length;
  console.log(`\npalco: ${res.length - falliti} superati, ${falliti} falliti`);
  process.exit(falliti ? 1 : 0);
})().catch(async (e) => {
  console.error(e);
  await stop();
  process.exit(1);
});
