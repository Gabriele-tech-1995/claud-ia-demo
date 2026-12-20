// CLAUD-IA Global nel browser: lo stesso istante visto da 8 città, col fuso del DISPOSITIVO (timezoneId di Chromium)
// e con la simulazione ?fuso=. Lingua sempre italiana: la lingua non decide luogo né stagione.
// Uso: npx vite build && tests/verifica/con-anteprima.sh node tests/verifica/globale.cjs
const { chromium } = require('playwright');
const OUT = require('path').join(__dirname, '..', 'out') + '/';
const URL = 'http://127.0.0.1:4174/roots/';
const res = [];
const ok = (c, m) => res.push(`${c ? 'PASS' : 'FAIL'}  ${m}`);
const CITIES = [
  ['Roma', 'Europe/Rome', 'inverno', 'nord'], ['Londra', 'Europe/London', 'inverno', 'nord'], ['New York', 'America/New_York', 'inverno', 'nord'],
  ['Los Angeles', 'America/Los_Angeles', 'inverno', 'nord'], ['Tokyo', 'Asia/Tokyo', 'inverno', 'nord'], ['Sydney', 'Australia/Sydney', 'estate', 'sud'],
  ['Buenos Aires', 'America/Argentina/Buenos_Aires', 'estate', 'sud'], ['Singapore', 'Asia/Singapore', 'equatoriale', 'equatoriale'],
];
const AT = new Date(Date.UTC(2026, 11, 20, 19, 0)); // le 20 a Roma
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const errs = [];
  const seen = { dev: {}, sim: {} };
  for (const [name, tz, season, hemi] of CITIES) {
    for (const mode of ['dev', 'sim']) {
      const ctx = await b.newContext({ viewport: { width: 393, height: 659 }, isMobile: true, hasTouch: true, ...(mode === 'dev' ? { timezoneId: tz } : { timezoneId: 'Europe/Rome' }) });
      await ctx.addInitScript(() => localStorage.setItem('claudia-lang', 'it'));
      const p = await ctx.newPage();
      p.on('pageerror', (e) => errs.push(e.message));
      await p.clock.setFixedTime(AT);
      await p.goto(URL + (mode === 'sim' ? `?fuso=${encodeURIComponent(tz)}` : ''));
      await p.waitForTimeout(2500);
      const s = await p.evaluate(() => {
        const r = document.querySelector('.th');
        return { atm: r.dataset.atm, season: r.dataset.season, hemi: r.dataset.emisfero, tone: r.dataset.tone, hello: document.querySelector('.th-say h1 .th-line')?.textContent.trim() };
      });
      seen[mode][name] = s;
      ok(s.season === season && s.hemi === hemi, `${mode === 'dev' ? 'fuso del dispositivo' : '?fuso='} ${name}: ${s.atm}, ${s.season}, emisfero ${s.hemi}, «${s.hello}»`);
      if (mode === 'dev') await p.screenshot({ path: `${OUT}globale-${tz.replace(/\//g, '_')}.jpg`, type: 'jpeg', quality: 70 });
      await ctx.close();
    }
  }
  ok(JSON.stringify(seen.dev) === JSON.stringify(seen.sim), 'la simulazione ?fuso= dà lo stesso risultato del fuso vero del dispositivo');
  ok(new Set(Object.values(seen.dev).map((s) => s.atm)).size >= 3, `stesso istante, atmosfere diverse: ${[...new Set(Object.values(seen.dev).map((s) => s.atm))].join(', ')}`);
  // fuso sconosciuto: la pagina funziona lo stesso
  const ctx = await b.newContext({ viewport: { width: 393, height: 659 } });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errs.push(e.message));
  await p.addInitScript(() => { const R = Intl.DateTimeFormat.prototype.resolvedOptions; Intl.DateTimeFormat.prototype.resolvedOptions = function () { return { ...R.call(this), timeZone: undefined }; }; });
  await p.goto(URL); await p.waitForTimeout(2000);
  ok(!!(await p.evaluate(() => document.querySelector('.th')?.dataset.atm)), 'fuso non disponibile: atmosfera dal riferimento predefinito, nessun errore');
  // diagnostica: il pannello mostra fuso, riferimento approssimativo ed emisfero
  await p.goto(URL + '?atmosfera=prova&fuso=Australia/Sydney'); await p.waitForTimeout(2000);
  const txt = await p.evaluate(() => document.querySelector('.atm-debug small')?.textContent || '');
  ok(/Australia\/Sydney/.test(txt) && /approssimativo/.test(txt) && /emisfero sud/.test(txt), `diagnostica: «${txt.replace(/\s+/g, ' ').slice(0, 140)}…»`);
  await ctx.close();
  ok(errs.length === 0, `nessun errore in pagina (${errs.length})`);
  await b.close();
  console.log(res.join('\n'));
  process.exit(res.some((r) => r.startsWith('FAIL')) ? 1 : 0);
})();
