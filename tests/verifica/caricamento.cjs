const { chromium } = require('playwright');
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
 for (const [path, opts, tag] of [['roots', { viewport: { width: 1440, height: 900 } }, 'rd'], ['command-center', { viewport: { width: 1440, height: 900 } }, 'cd'], ['roots', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, 'rm'], ['command-center', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, 'cm']]) {
  const p = await b.newPage(opts);
  // osserva fin dal primo fotogramma: le scritte non devono mai essere visibili prima che Claudia abbia finito
  await p.addInitScript(() => { window.__seen = []; const tick = () => { const t = document.querySelector('.th'); if (t && t.dataset.clear !== '1') { for (const sel of ['.th-say h1', '.th-act', '.th-start', '.th-langs', '.rs-leaf-tag', '.rs-chip', '.rs-bottle', '.th-ai']) { const e = document.querySelector(sel); if (!e) continue; const cs = getComputedStyle(e); let o = 1, n = e; while (n && n !== document.body) { o *= +getComputedStyle(n).opacity; n = n.parentElement; } const r = e.getBoundingClientRect(); if (o > 0.02 && cs.display !== 'none' && r.width > 0 && r.right > 0 && r.left < innerWidth) window.__seen.push(sel + '@' + Math.round(performance.now())); } } requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
  for (const round of ['primo caricamento', 'aggiornamento']) {
   if (round === 'primo caricamento') await p.goto(`http://127.0.0.1:4174/${path}/`); else await p.reload();
   await p.waitForTimeout(700); await p.screenshot({ path: require("path").join(__dirname, "..", "out", `load-${tag}-${round[0]}.png`) });
   await p.waitForFunction(() => document.querySelector('.th')?.dataset.clear === '1', null, { timeout: 20000 });
   const seen = await p.evaluate(() => [...new Set(window.__seen.map((x) => x.split('@')[0]))]);
   console.log(tag, round + ':', seen.length ? 'VISIBILI PRIMA: ' + seen.join(', ') : 'OK, prima si vede solo Claudia');
  }
  await p.waitForTimeout(2500); const shown = await p.evaluate(() => +getComputedStyle(document.querySelector('.th-say h1')).opacity > 0.9 && document.querySelector('.th-say h1').getBoundingClientRect().left >= 0); console.log(tag, 'alla fine le scritte sono al loro posto:', shown);
  await p.close(); }
 await b.close(); })();
