const { chromium } = require('playwright');
const OUT = require('path').join(__dirname, '..', 'out') + '/';
const URL = 'http://127.0.0.1:4174/roots/';
const res = [];
const ok = (c, m) => res.push(`${c ? 'PASS' : 'FAIL'}  ${m}`);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const errs = [];
  const page = async (opts = {}) => { const p = await b.newPage({ viewport: { width: 1440, height: 900 }, ...opts }); p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text())); return p; };
  const reqs = [];

  // 1 — introduzione completa senza toccare nulla, poi tastiera
  let p = await page();
  p.on('request', (r) => { if (r.method() !== 'GET') reqs.push(r.method() + ' ' + r.url()); });
  await p.goto(URL);
  ok(await p.locator('.th-skip').count() === 1, 'prima visita: introduzione con «Salta»');
  await p.waitForFunction(() => document.querySelector('.th')?.dataset.stage === 'ready', null, { timeout: 15000 });
  ok(true, 'introduzione arriva da sola alla scelta');
  await p.waitForFunction(() => !document.querySelector('.th-skip'), null, { timeout: 15000 }); // Claudia è arrivata al banco
  ok(await p.locator('.th-skip').count() === 0, '«Salta» sparisce a introduzione finita');
  await p.keyboard.press('Tab');
  ok(await p.evaluate(() => document.activeElement?.classList.contains('rs-leaf') && document.activeElement.getAttribute('aria-pressed') === 'true'), 'il primo Tab va sulla lingua attiva (un solo arresto per le dieci lingue)');
  await p.keyboard.press('Tab');
  ok(await p.evaluate(() => document.activeElement?.getAttribute('type') === 'email'), 'modulo subito dopo: il secondo Tab va sull’email');
  await p.keyboard.press('Enter'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => document.activeElement?.getAttribute('type') === 'password'), 'Invio sull’email porta alla password');
  await p.keyboard.press('Enter'); await p.waitForTimeout(200);
  ok((await p.locator('.th-error').innerText()).length > 5, 'campi vuoti: messaggio, non si entra');
  await p.keyboard.press('Shift+Tab');
  await p.keyboard.type('laura.bianchi@example.com'); await p.keyboard.press('Tab'); await p.keyboard.type('x');
  await p.waitForTimeout(300);
  await p.keyboard.press('Enter');
  await p.waitForSelector('.cc:not(.th-ghost)', { timeout: 8000 });
  await p.waitForTimeout(7000);
  ok((await p.locator('.cc-hello').getAttribute('aria-label') || '').includes('Laura'), 'dentro: saluto per nome (Laura), profilo Cliente');
  ok(await p.evaluate(() => !Object.keys(sessionStorage).concat(Object.keys(localStorage)).some((k) => /laura|bianchi/i.test((sessionStorage.getItem(k) || '') + (localStorage.getItem(k) || '')))), 'nessuna credenziale in sessionStorage/localStorage');
  ok(reqs.length === 0, 'nessuna richiesta di invio dati (' + reqs.length + ')');
  // la chat non è ancora collegata: il messaggio compare con l'avviso
  await p.fill('.cmd-bar input', 'Ciao CLAUD-IA'); await p.press('.cmd-bar input', 'Enter');
  await p.waitForSelector('.turn-a', { timeout: 5000 }); await p.waitForTimeout(6000);
  ok((await p.locator('.turn-a').innerText()).includes('Ciao Laura, sono l’assistente virtuale di Evergreen Life') && await p.locator('.turn-logo').count() === 1 && await p.locator('.cc-soon').count() === 0, 'al saluto «ciao» CLAUD-IA risponde');
  await p.fill('.cmd-bar input', 'Dov’è il mio ordine?'); await p.press('.cmd-bar input', 'Enter');
  await p.waitForSelector('.cc-soon', { timeout: 5000 });
  ok((await p.locator('.turn-q').innerText()).includes('ordine') && (await p.locator('.cc-soon').innerText()).includes('non è ancora attiva') && await p.locator('.turn-a, .blk').count() === 0, 'altro messaggio: compare con l’avviso «chat non ancora attiva», nessuna risposta simulata');
  await p.click('[aria-label="Cronologia"]');
  ok(await p.locator('.drawer li').count() === 2, 'cronologia: i due messaggi della conversazione');
  await p.click('[aria-label="Chiudi la cronologia"]');
  // uscita → soglia senza introduzione
  await p.click('[aria-label="Account e impostazioni"]'); await p.click('.pop-exit');
  await p.waitForSelector('.th-col', { timeout: 9000 });
  ok(await p.locator('.th-skip').count() === 0 && await p.evaluate(() => document.querySelector('.th').dataset.stage === 'ready'), 'uscita: ritorno alla soglia, introduzione non riproposta');
  // lingua: le foglie del ramo vivente (il ramo ondeggia: clic forzato)
  await p.click('.rs-leaf[lang=de]', { force: true }); await p.waitForTimeout(500);
  ok((await p.locator('.th-say h1').innerText()).includes('ich bin'), 'cambio lingua dal ramo: tedesco');
  ok(await p.evaluate(() => document.documentElement.lang === 'de'), 'attributo lang aggiornato');
  ok(await p.locator('.rs-leaf[aria-pressed=true]').getAttribute('lang') === 'de', 'lingua attiva evidenziata');
  for (const l of ['en', 'fr', 'es', 'pt', 'ro', 'ru', 'lv', 'bg', 'it']) await p.click(`.rs-leaf[lang=${l}]`, { force: true });
  await p.waitForTimeout(300);
  ok((await p.locator('.th-say h1').innerText()).includes('sono'), 'tutte e dieci le lingue selezionabili, ritorno all’italiano');
  // la registrazione è raggiungibile anche da computer
  await p.waitForTimeout(3000);
  ok(await p.locator('.th-switch').isVisible(), '«Prima volta? Crea un account» visibile su computer');
  await p.click('.th-switch'); await p.waitForTimeout(500);
  ok(await p.locator('.th-form-title').isVisible(), 'registrazione: si apre il modulo «Crea il tuo account»');
  await p.click('.th-switch'); await p.waitForTimeout(500);
  const f = p.locator('.th-field input');
  await f.nth(0).fill('p@example.com'); await f.nth(1).fill('x');
  await p.click('.th-ctx-opts label:nth-child(2)');
  await p.click('.th-act .th-go');
  await p.waitForSelector('.cc:not(.th-ghost)', { timeout: 9000 }); await p.waitForTimeout(1500);
  ok((await p.locator('.who-text').innerText()).toLowerCase().includes('incaricato'), 'accesso simulato + contesto IV: Incaricato');
  await p.close();

  // 2 — niente ospite, con salto dell'introduzione
  p = await page();
  await p.goto(URL); await p.waitForTimeout(600);
  ok(await p.locator('.th-guest').count() === 0, '«Accedi come ospite» non è in schermata');
  await p.goto(URL + '?ospite=1'); await p.waitForTimeout(2500); await p.keyboard.press('Escape'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => document.querySelector('.th').dataset.stage === 'ready' && document.querySelector('.th').dataset.clear === '1' && !document.querySelector('.th-skip')), 'Esc salta l’introduzione, anche durante la camminata');
  ok(!(await p.locator('.th-guest').isVisible()), 'nessun accesso ospite, nemmeno con ?ospite=1');
  await p.locator('.th-field input').nth(0).fill('g@example.com'); await p.locator('.th-field input').nth(1).fill('x'); await p.click('.th-act .th-go');
  await p.waitForSelector('.cc:not(.th-ghost)', { timeout: 12000 }); await p.waitForTimeout(800);
  await p.reload(); await p.waitForTimeout(1500);
  // a ogni apertura Claudia rifà la sua entrata; le scritte invece non ripetono l'introduzione
  ok(await p.locator('.th-col').count() === 1 && await p.evaluate(() => document.querySelector('.th').dataset.stage === 'ready'), 'ricarica: sessione solo in memoria → soglia, senza introduzione delle scritte');
  await p.close();

  // 2b — smartphone: menu lingua in testata
  p = await page({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await p.goto(URL); await p.waitForTimeout(900);
  // su telefono l'accesso compare già durante l'entrata e «Salta» sparisce con lei ancora in cammino: si salta se c'è ancora
  await p.locator('.th-skip').click({ timeout: 1500 }).catch(() => undefined); await p.waitForTimeout(500);
  await p.tap('.rs-chip'); await p.waitForTimeout(500);
  await p.tap('.rs-sprig button[lang=fr]'); await p.waitForTimeout(400);
  ok((await p.locator('.th-say h1').innerText()).includes('je suis'), 'smartphone: cambio lingua dal rametto (francese)');
  await p.tap('.th-start'); await p.waitForTimeout(1500);
  const y0 = (await p.locator('.th-col').boundingBox()).y;
  await p.tap('.th-field input[type=email]'); await p.waitForTimeout(700);
  ok((await p.locator('.th-col').boundingBox()).y === y0, 'smartphone: toccando un campo il modulo resta fermo');
  await p.keyboard.type('m@example.com'); await p.tap('.th-field input[type=password]'); await p.keyboard.type('x');
  await p.tap('.th-act .th-go');
  await p.waitForSelector('.cc:not(.th-ghost)', { timeout: 9000 });
  ok(true, 'smartphone: accesso dimostrativo → Command Center');
  await p.close();

  // 3 — movimento ridotto
  p = await page({ reducedMotion: 'reduce' });
  await p.goto(URL); await p.waitForTimeout(2500);
  ok(await p.evaluate(() => document.querySelector('.th').dataset.stage === 'ready') && await p.locator('.th-skip').count() === 0, 'movimento ridotto: nessuna introduzione animata, scelta subito disponibile');
  await p.screenshot({ path: OUT + 'qa-reduced.png' });
  await p.locator('.th-field input').nth(0).fill('r@example.com'); await p.locator('.th-field input').nth(1).fill('x'); await p.click('.th-act .th-go');
  await p.waitForSelector('.cc:not(.th-ghost)', { timeout: 8000 });
  ok(true, 'movimento ridotto: accesso dimostrativo');
  await p.close();

  console.log(res.join('\n')); console.log('errori console:', JSON.stringify(errs.slice(0, 6)));
  await b.close();
})();
