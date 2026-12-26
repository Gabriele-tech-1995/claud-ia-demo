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
    ok(dove !== 'BODY' && dove !== undefined, `menu aperto col mouse: il fuoco non si perde (è su ${dove})`);
    const nome = await p.evaluate(() => document.querySelector('.cc .pop')?.getAttribute('aria-label'));
    ok(!!nome, `il menu ha un nome per i lettori di schermo («${nome}»)`);
    await p.keyboard.press('Escape');
    await c.close();
  }

  // 7. sera e notte: testo avorio su verde scuro per iniziale del profilo ed etichetta del ruolo (contrasto ≥ 4,5)
  // (il 15 febbraio alle 18 è crepuscolo: senza data, a dicembre, le 18 sono già notte e la sera non si proverebbe)
  for (const ora of ['18&data=2027-02-15', '23']) {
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

  // ── seconda revisione indipendente (26/12 mattina) ──
  const LUM = String.raw`const lum = (c) => { const v = c.match(/[\d.]+/g).slice(0, 3).map((x) => { x = +x / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; }; const cr = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };`;

  // 9. notte: la scelta attiva «Cliente» nella pagina di accesso e il nome della lingua sulla foglia si leggono
  {
    const { c, p } = await apri(b, { width: 1440, height: 900 }, {}, '?ora=23');
    await pronta(p);
    const g = await p.evaluate(String.raw`(() => { ${LUM} const e = document.querySelector('.th-ctx-opts label.on'); const s = getComputedStyle(e); return s.backgroundImage === 'none' ? +cr(s.color, s.backgroundColor).toFixed(2) : -1; })()`);
    ok(g >= 4.5, `notte: scelta attiva nella pagina di accesso leggibile (contrasto ${g})`);
    await p.locator('.rs-leaf').first().focus();
    await p.waitForTimeout(900);
    const n = await p.evaluate(String.raw`(() => { ${LUM} const e = document.querySelector('.rs-leaf:focus-visible .rs-leaf-name') || document.querySelector('.rs-leaf:focus .rs-leaf-name'); if (!e) return -1; const s = getComputedStyle(e); const bg = s.backgroundColor.match(/[\d.]+/g).map(Number); return +cr(s.color, 'rgb(' + bg.slice(0, 3).join(',') + ')').toFixed(2); })()`);
    ok(n >= 4.5, `notte: nome della lingua sulla foglia col fuoco leggibile (contrasto ${n})`);
    await c.close();
  }

  // 10. telefono: i nomi sotto i tasti della barra sono davvero a 12 px (una regola caricata dopo li teneva a 11)
  {
    const { c, p } = await apri(b, { width: 390, height: 844 }, TEL);
    await accedi(p);
    const px = await p.evaluate(() => getComputedStyle(document.querySelector('.cc .tool-label')).fontSize);
    ok(px === '12px', `telefono: nomi sotto i tasti a 12 px (${px})`);
    await c.close();
  }

  // 11. telefoni piccoli: nella pagina di accesso la colonna non scorre (entro 8 px, come prima) e l'avviso «Demo» resta intero
  for (const [w, h] of [[320, 568], [375, 553], [393, 659]]) {
    const { c, p } = await apri(b, { width: w, height: h }, TEL);
    await pronta(p);
    await p.waitForTimeout(3000); // la scena finisce di assestarsi
    const g = await p.evaluate(() => { const col = document.querySelector('.th-col'); const d = document.querySelector('.th-demo'); const r = d?.getBoundingClientRect(); return { eccesso: col.scrollHeight - col.clientHeight, dentro: !!r && r.height > 0 && r.bottom <= innerHeight + 0.5 }; });
    ok(g.eccesso <= 8 && g.dentro, `${w}×${h}: accesso senza scorrimento vero e avviso «Demo» intero (${JSON.stringify(g)})`);
    await c.close();
  }

  // 12. computer: dopo Esc, o dopo due Tab nel primo secondo, il fuoco non si posa mai su qualcosa che non si vede
  for (const modo of ['Esc poi Tab', 'due Tab subito']) {
    const { c, p } = await apri(b, { width: 1440, height: 900 });
    await p.waitForTimeout(400);
    const visti = [];
    const guarda = async () => visti.push(await p.evaluate(() => { const a = document.activeElement; if (!a || a === document.body) return 'body'; const r = a.getBoundingClientRect(); let op = 1; for (let e = a; e; e = e.parentElement) op *= +getComputedStyle(e).opacity; const scelta = a.type === 'radio' || a.type === 'checkbox'; const perche = r.right < 0 || r.left > innerWidth ? 'fuori' : op < 0.05 && !scelta && !a.classList.contains('rs-leaf') /* il ramo compare in dissolvenza nel primo secondo di pagina */ ? 'trasparente' : a.closest('[inert]') ? 'inerte' : ''; return (a.className || a.tagName).toString().split(' ')[0] + (perche ? ':' + perche : '') + (r.right < 0 || r.left > innerWidth || (op < 0.05 && !scelta) || a.closest('[inert]') ? ':NASCOSTO' : ''); }));
    if (modo === 'Esc poi Tab') { await p.keyboard.press('Escape'); await p.waitForTimeout(300); }
    for (let i = 0; i < 4; i++) { await p.keyboard.press('Tab'); await p.waitForTimeout(60); await guarda(); }
    await p.waitForTimeout(1800);
    await guarda();
    ok(!visti.some((v) => v.endsWith(':NASCOSTO')) && visti[visti.length - 1] !== 'body', `${modo}: fuoco solo su comandi che si vedono (${visti.join(' → ')})`);
    await c.close();
  }

  // 13. finestra bassa: nel menu delle lingue della chat la voce raggiunta con «Fine» viene portata in vista
  {
    const { c, p } = await apri(b, { width: 720, height: 450 });
    await accedi(p);
    await p.locator('.cc .pop-wrap--lang > button').focus();
    await p.keyboard.press('Enter');
    await p.waitForTimeout(500);
    await p.keyboard.press('End');
    await p.waitForTimeout(400);
    const g = await p.evaluate(() => { const a = document.activeElement.getBoundingClientRect(); const m = document.querySelector('.cc .pop').getBoundingClientRect(); return { voce: Math.round(a.bottom), menu: Math.round(m.bottom) }; });
    ok(g.voce <= g.menu + 1 && g.voce <= 450, `menu delle lingue in finestra bassa: l'ultima voce col fuoco è in vista (${JSON.stringify(g)})`);
    await c.close();
  }

  await b.close();
  console.log(`\nrevisioni: ${pass} superati, ${fail} falliti`);
  process.exit(fail ? 1 : 0);
})();
