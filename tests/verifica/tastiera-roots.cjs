// Stabilità con la tastiera (iPhone Safari): i campi devono stare SOPRA la linea dove arriva la tastiera, e al
// fuoco non deve muoversi nulla. Linea tastiera stimata: altezza visibile − 255 px (la barra in basso di Safari sparisce).
const { chromium } = require('playwright');
const res = []; const ok = (c, m) => res.push(`${c ? 'PASS' : 'FAIL'}  ${m}`);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const errs = [];
  for (const [name, W, H] of [['iPhone 14/15 Safari', 390, 664], ['iPhone Pro Max Safari', 430, 746], ['iPhone SE Safari', 375, 553], ['iPhone mini', 375, 629]]) {
    const p = await b.newPage({ viewport: { width: W, height: H }, isMobile: true, hasTouch: true });
    p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (x) => x.type() === 'error' && errs.push(x.text()));
    await p.addInitScript(() => sessionStorage.setItem('claudia-entrance-seen', '1'));
    await p.goto('http://127.0.0.1:4174/roots/'); await p.waitForTimeout(2500);
    await p.screenshot({ path: require('path').join(__dirname, '..', 'out', `str-${W}-copertina.png`) });
    const fig = await p.evaluate(() => { const r = document.querySelector('.th-figure').getBoundingClientRect(); const hy = parseFloat(getComputedStyle(document.querySelector('.th')).getPropertyValue('--hy')); const st = document.querySelector('.th-start').getBoundingClientRect(); return [Math.round(r.top), Math.round(r.height), Math.round(hy), Math.round(st.bottom), document.documentElement.scrollHeight]; });
    console.log(name, 'copertina fig top/h, hy, start bottom, scrollH', fig.join(' '));
    ok(fig[3] <= H, `${name}: copertina, pulsante dentro lo schermo (${fig[3]} ≤ ${H})`);
    await p.tap('.th-start'); await p.waitForTimeout(1500);
    const kbLine = H - 255;
    const pos = (sel) => p.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom)]; }, sel);
    const snap = () => p.evaluate(() => ['.th-col', '.th-figure', '.rs-photo--front', '.th-top'].map((s) => Math.round(document.querySelector(s).getBoundingClientRect().top)).join());
    const before = await snap();
    const pw0 = await pos('.th-field input[type=password]');
    await p.tap('.th-field input[type=email]'); await p.waitForTimeout(900);
    ok(before === await snap(), `${name}: login, toccando un campo non si muove nulla`);
    ok(pw0[1] <= kbLine, `${name}: login, email e password sopra la tastiera (password finisce a ${pw0[1]}, tastiera da ${kbLine})`);
    await p.evaluate((k) => { const d = document.createElement('div'); d.id = 'kb'; d.style.cssText = `position:fixed;left:0;right:0;top:${k}px;bottom:0;z-index:99999;background:#cfd3d8;display:grid;place-items:center;font:600 14px system-ui;color:#333;pointer-events:none`; d.textContent = 'TASTIERA'; document.body.appendChild(d); }, kbLine);
    await p.screenshot({ path: require('path').join(__dirname, '..', 'out', `str-${W}-login.png`) });
    await p.evaluate(() => document.getElementById('kb').remove());
    await p.keyboard.type('giulia@example.com'); await p.keyboard.press('Enter'); await p.keyboard.type('x'); await p.keyboard.press('Enter');
    await p.waitForSelector('.cc', { timeout: 9000 }); await p.waitForTimeout(6000);
    // Casella, messaggi e Claudia non devono muoversi. La barra dei comandi in fondo invece, per decisione del
    // 24/12, si ritira mentre si scrive (lascia lo spazio alla tastiera) e torna quando si smette: si verifica a parte.
    const fermi = () => p.evaluate(() => ['.cmd', '.stage', '.th-figure'].map((s) => Math.round(document.querySelector(s).getBoundingClientRect().top)).join());
    const barra = () => p.evaluate(() => getComputedStyle(document.querySelector('.cc-tools')).display !== 'none');
    const b2 = await fermi();
    const barraPrima = await barra();
    const cmd = await pos('.cmd');
    await p.tap('.cmd-bar input'); await p.waitForTimeout(800);
    const a2 = await fermi();
    ok(b2 === a2, `${name}: dentro, toccando la barra non si muove nulla`);
    const barraScrivendo = await barra();
    await p.evaluate(() => document.activeElement.blur()); await p.waitForTimeout(300);
    ok(barraPrima && !barraScrivendo && (await barra()), `${name}: dentro, i comandi in fondo si ritirano mentre si scrive e tornano dopo`);
    await p.tap('.cmd-bar input'); await p.waitForTimeout(500);
    ok(cmd[1] <= kbLine, `${name}: dentro, barra per scrivere sopra la tastiera (finisce a ${cmd[1]}, tastiera da ${kbLine})`);
    await p.keyboard.type('Cosa contiene OLife?');
    await p.evaluate((k) => { const d = document.createElement('div'); d.id = 'kb'; d.style.cssText = `position:fixed;left:0;right:0;top:${k}px;bottom:0;z-index:99999;background:#cfd3d8;display:grid;place-items:center;font:600 14px system-ui;color:#333;pointer-events:none`; d.textContent = 'TASTIERA'; document.body.appendChild(d); }, kbLine);
    await p.screenshot({ path: require('path').join(__dirname, '..', 'out', `str-${W}-dentro.png`) });
    await p.evaluate(() => document.getElementById('kb').remove());
    await p.keyboard.press('Enter'); await p.waitForTimeout(1500);
    await p.screenshot({ path: require('path').join(__dirname, '..', 'out', `str-${W}-risposta.png`) });
    // dopo un messaggio (anche con le schede prodotto) si tocca di nuovo la barra: resta sotto alla risposta,
    // sopra la tastiera, e non copre il testo
    const fig2 = await p.evaluate(() => Math.round(document.querySelector('.th-figure').getBoundingClientRect().top));
    await p.tap('.cmd-bar input'); await p.waitForTimeout(800);
    const bar2 = await pos('.cmd-bar'); const st2 = await pos('.stage');
    ok(bar2[1] <= kbLine && bar2[0] >= st2[1] - 1 && st2[1] - st2[0] >= 55, `${name}: dopo un messaggio, la barra resta sotto ai messaggi e sopra la tastiera (risposte ${st2.join('–')}, barra ${bar2.join('–')}, tastiera da ${kbLine})`);
    ok(fig2 === (await p.evaluate(() => Math.round(document.querySelector('.th-figure').getBoundingClientRect().top))), `${name}: dopo un messaggio, toccando la barra Claudia non si muove`);
    await p.evaluate((k) => { const d = document.createElement('div'); d.id = 'kb'; d.style.cssText = `position:fixed;left:0;right:0;top:${k}px;bottom:0;z-index:99999;background:#cfd3d8;display:grid;place-items:center;font:600 14px system-ui;color:#333;pointer-events:none`; d.textContent = 'TASTIERA'; document.body.appendChild(d); }, kbLine);
    await p.screenshot({ path: require('path').join(__dirname, '..', 'out', `str-${W}-riscrivi.png`) });
    await p.close();
  }
  console.log(res.join('\n')); console.log('errori console:', JSON.stringify(errs.slice(0, 5)));
  await b.close();
})();
