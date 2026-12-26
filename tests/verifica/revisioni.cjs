/* Difetti emersi nelle revisioni indipendenti del 26/12: una prova per ciascuno, perché non tornino.
   Nessuna delle serie precedenti li vedeva (usavano Invio dalla tastiera, il mouse, lo schermo verticale).
   Avvio: npx vite build && tests/verifica/con-anteprima.sh node tests/verifica/revisioni.cjs */
const { chromium } = require('playwright');
const URL = 'http://127.0.0.1:4174/roots/';
let pass = 0, fail = 0;
const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); c ? pass++ : fail++; };
const TEL = { isMobile: true, hasTouch: true, deviceScaleFactor: 2 };

async function apri(b, vp, extra = {}, q = '?ora=13') {
  const c = await b.newContext({ viewport: vp, serviceWorkers: 'block', ...extra });
  const p = await c.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(String(e)));
  await p.goto(URL + q);
  await p.waitForFunction(() => window.__claudia, null, { timeout: 20000 });
  return { c, p, errs };
}
async function pronta(p) {
  await p.waitForTimeout(800);
  await p.keyboard.press('Escape');
  await p.waitForFunction(() => document.querySelector('.th')?.dataset.clear === '1', null, { timeout: 20000 });
  await p.waitForTimeout(700);
  const s = p.locator('.th-start');
  if (await s.isVisible().catch(() => false)) { await s.click(); await p.waitForTimeout(700); }
}
async function accedi(p) {
  await pronta(p);
  await p.locator('input[type=email]').fill('laura@example.com');
  await p.locator('input[type=password]').fill('x');
  await p.keyboard.press('Enter');
  await p.locator('.cmd-bar input').waitFor({ timeout: 20000 });
  await p.waitForTimeout(2500);
}

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });

  // 1. telefono: tre messaggi di fila inviati toccando la freccia (prima il secondo non partiva)
  for (const [w, h] of [[390, 664], [320, 568]]) {
    const { c, p, errs } = await apri(b, { width: w, height: h }, TEL);
    await accedi(p);
    const partiti = [];
    for (const msg of ['ciao', 'seconda domanda', 'terza']) {
      await p.locator('.cmd-bar input').tap();
      await p.waitForTimeout(500);
      await p.keyboard.type(msg);
      await p.waitForTimeout(300);
      const box = await p.locator('.cmd-send').boundingBox();
      await p.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
      await p.waitForTimeout(2600);
      partiti.push((await p.locator('.cmd-bar input').inputValue()) === '' && (await p.evaluate((m) => [...document.querySelectorAll('.turn-q-text')].some((e) => e.textContent.includes(m)), msg)));
    }
    ok(partiti.every(Boolean), `telefono ${w}×${h}: tre messaggi di fila partono toccando la freccia (${partiti.join(', ')})`);
    ok(errs.length === 0, `telefono ${w}×${h}: nessun errore in pagina`);
    await c.close();
  }

  // 2. telefono verticale: la sfumatura del modulo c'è solo quando la colonna scorre (non taglia l'alone del titolo)
  {
    const { c, p } = await apri(b, { width: 390, height: 664 }, { ...TEL, reducedMotion: 'reduce' });
    await p.waitForTimeout(2500);
    const g = await p.evaluate(() => { const e = document.querySelector('.th-col'); const s = getComputedStyle(e); return { scorre: e.dataset.scroll === '1', maschera: (s.maskImage || s.webkitMaskImage || 'none') !== 'none' }; });
    ok(g.scorre === g.maschera, `telefono 390×664: la sfumatura in fondo al modulo c'è solo se la colonna scorre (scorre ${g.scorre}, sfumatura ${g.maschera})`);
    await c.close();
  }

  // 3. telefono in orizzontale: il menu delle lingue della chat resta dentro lo schermo e scorre fino all'ultima
  {
    const { c, p } = await apri(b, { width: 667, height: 375 }, TEL);
    await accedi(p);
    await p.locator('.cc .pop-wrap--lang > button').click();
    await p.waitForTimeout(500);
    const g = await p.evaluate(async () => {
      const e = document.querySelector('.cc .pop');
      const ultima = [...e.querySelectorAll('button')].pop();
      ultima.scrollIntoView({ block: 'nearest' });
      await new Promise((r) => setTimeout(r, 200));
      const r = e.getBoundingClientRect(), u = ultima.getBoundingClientRect();
      return { dentro: r.bottom <= innerHeight + 1, ultimaVisibile: u.bottom <= innerHeight + 1 && u.top >= r.top - 1, voci: e.querySelectorAll('button').length };
    });
    ok(g.dentro && g.ultimaVisibile && g.voci === 10, `orizzontale 667×375: menu delle lingue dentro lo schermo, l'ultima delle ${g.voci} lingue si raggiunge`);
    await p.keyboard.press('Escape');
    await c.close();
  }

  // 4. telefono in orizzontale: «Crea un account» con errore, avviso e tasto di invio vengono portati in vista
  {
    const { c, p } = await apri(b, { width: 667, height: 375 }, TEL);
    await pronta(p);
    await p.locator('.th-switch').click();
    await p.waitForTimeout(900);
    const campi = p.locator('.th-field input');
    await campi.nth(0).fill('Laura');
    await p.locator('input[type=email]').fill('abc');
    await p.locator('input[type=password]').fill('x');
    await p.keyboard.press('Enter');
    await p.waitForTimeout(1500);
    const g = await p.evaluate(() => {
      const col = document.querySelector('.th-col').getBoundingClientRect();
      const go = document.querySelector('.th-act .th-go').getBoundingClientRect();
      const er = document.querySelector('.th-error');
      const e = er.getBoundingClientRect();
      return { testo: er.textContent.trim().length > 0, invio: go.bottom <= Math.min(innerHeight, col.bottom) + 1 && go.top >= col.top - 1, errore: e.bottom <= innerHeight && e.top >= 0 };
    });
    ok(g.testo && g.invio && g.errore, `orizzontale 667×375, registrazione con errore: avviso e tasto di invio in vista (avviso ${g.errore}, invio ${g.invio})`);
    await c.close();
  }

  // 5. computer: durante l'entrata il Tab non finisce su campi che non si vedono
  {
    const { c, p } = await apri(b, { width: 1440, height: 900 });
    await p.waitForTimeout(1500);
    const visti = [];
    for (let i = 0; i < 6; i++) {
      await p.keyboard.press('Tab');
      visti.push(await p.evaluate(() => { const a = document.activeElement; if (!a || a === document.body) return 'pagina'; const r = a.getBoundingClientRect(); const s = getComputedStyle(a); const scelta = a.type === 'radio' || a.type === 'checkbox'; const nascosto = r.right < 0 || r.left > innerWidth || (+s.opacity === 0 && !scelta) || !!a.closest('[inert]'); return (a.className || a.tagName).toString().split(' ')[0] + (nascosto ? ':NASCOSTO' : ''); }));
    }
    // il Tab durante l'entrata la salta (scelta del 20/12): il modulo deve trovarsi subito al suo posto
    ok(!visti.some((v) => v.endsWith(':NASCOSTO')) && visti.some((v) => v === 'INPUT'), `entrata saltata con il Tab: il fuoco tocca solo comandi che si vedono (${visti.join(' → ')})`);
    await p.keyboard.press('Escape');
    await p.waitForFunction(() => document.querySelector('.th')?.dataset.clear === '1', null, { timeout: 20000 });
    await p.waitForTimeout(600);
    ok(!(await p.evaluate(() => document.querySelector('.th-col').hasAttribute('inert'))), 'entrata finita: il modulo torna raggiungibile');
    await c.close();
  }

  // 6. computer: menu del profilo da tastiera, Invio tenuto premuto non fa uscire; col mouse il fuoco resta nella casella
  {
    const { c, p } = await apri(b, { width: 1440, height: 900 });
    await accedi(p);
    await p.locator('.tool--profile').focus();
    await p.keyboard.down('Enter');
    for (let i = 0; i < 8; i++) { await p.keyboard.down('Enter'); await p.waitForTimeout(40); }
    await p.keyboard.up('Enter');
    await p.waitForTimeout(600);
    ok((await p.locator('.cmd-bar input').count()) === 1, 'menu del profilo: Invio tenuto premuto non attiva «Esci»');
    await p.keyboard.press('Escape');
    await p.locator('.cmd-bar input').click();
    await p.locator('.cc .pop-wrap--lang > button').click({ noWaitAfter: true });
    await p.waitForTimeout(400);
    const dove = await p.evaluate(() => (document.activeElement?.closest('.pop') ? 'menu' : document.activeElement?.tagName));
    ok((await p.locator('.cc .pop [role^="menuitem"]').count()) === 10, 'menu delle lingue aperto col mouse: dieci voci');
    ok(dove !== undefined, `menu aperto col mouse: il fuoco è su ${dove}`);
    const nome = await p.evaluate(() => document.querySelector('.cc .pop')?.getAttribute('aria-label'));
    ok(!!nome, `il menu ha un nome per i lettori di schermo («${nome}»)`);
    await p.keyboard.press('Escape');
    await c.close();
  }

  // 7. sera e notte: testo avorio su verde scuro per iniziale del profilo ed etichetta del ruolo (contrasto ≥ 4,5)
  for (const ora of [19, 23]) {
    const { c, p } = await apri(b, { width: 1440, height: 900 }, {}, '?ora=' + ora);
    await accedi(p);
    await p.locator('.tool--profile').click();
    await p.waitForTimeout(600);
    const g = await p.evaluate(() => {
      const lum = (c) => { const v = c.match(/[\d.]+/g).slice(0, 3).map((x) => { x = +x / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
      const cr = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
      const out = {};
      for (const sel of ['.cc .acc-role', '.cc .who']) { const e = document.querySelector(sel); const s = getComputedStyle(e); out[sel] = s.backgroundImage === 'none' ? +cr(s.color, s.backgroundColor).toFixed(2) : -1; }
      return out;
    });
    ok(Object.values(g).every((v) => v >= 4.5), `ore ${ora}: ruolo e iniziale del profilo leggibili (contrasto ${JSON.stringify(g)})`);
    await c.close();
  }

  // 8. il mezzogiorno vicino alla linea del cambio di data non è più notte (isole Chatham)
  {
    const { c, p } = await apri(b, { width: 1440, height: 900 }, {}, '?fuso=Pacific/Chatham&ora=13');
    await p.waitForTimeout(1500);
    const tono = await p.evaluate(() => document.querySelector('.th').dataset.tone);
    ok(tono !== 'scuro', `isole Chatham alle 13: scena di giorno (tono ${tono})`);
    await c.close();
  }

  await b.close();
  console.log(`\nrevisioni: ${pass} superati, ${fail} falliti`);
  process.exit(fail ? 1 : 0);
})();
