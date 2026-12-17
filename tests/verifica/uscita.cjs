const { chromium } = require('playwright');
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
 for (const [path, opts, tag, mob] of [['roots', { viewport: { width: 1440, height: 900 } }, 'rd'], ['command-center', { viewport: { width: 1440, height: 900 } }, 'cd'], ['roots', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, 'rm', 1]]) {
  const p = await b.newPage(opts); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.goto(`http://127.0.0.1:4174/${path}/`);
  await p.waitForFunction(() => document.querySelector('.th')?.dataset.clear === '1', null, { timeout: 20000 }); await p.waitForTimeout(2000);
  if (mob) { await p.tap('.th-start'); await p.waitForTimeout(1200); }
  await p.fill('.th-field input[type=email]', 'giulia@example.com'); await p.fill('.th-field input[type=password]', 'x'); await p.click('.th-act .th-go'); await p.waitForSelector('.cc'); await p.waitForTimeout(6500);
  const fig = () => p.evaluate(() => { const r = document.querySelector('.th-figure').getBoundingClientRect(); const t = document.querySelector('.th'); return `x${Math.round(r.left)} y${Math.round(r.top)} at=${t.dataset.at} clear=${t.dataset.clear} view=${t.dataset.view}`; });
  await p.click('.tool--profile'); await p.click('.pop-exit');
  const log = []; const t0 = Date.now(); let k = 0;
  while (Date.now() - t0 < 9000) { const s = await fig(); if (log[log.length - 1]?.split(' | ')[1] !== s) log.push(((Date.now() - t0) / 1000).toFixed(1) + 's | ' + s); if ([700, 2300, 3600, 6500].some((t, i) => i === k && Date.now() - t0 > t)) { await p.screenshot({ path: require('path').join(__dirname, '..', 'out', `exit-${tag}-${k}.png`) }); k++; } await p.waitForTimeout(150); }
  console.log(tag, '\n  ' + log.filter((_, i) => i % 2 === 0 || i === log.length - 1).slice(0, 12).join('\n  '), '\n  form visibile:', await p.evaluate(() => !!document.querySelector('.th-form, .th-start')), 'errori', errs.length);
  await p.close(); }
 await b.close(); })();
