// Accoglienza senza attese: quando compare l'accesso durante l'entrata di Claudia (computer e telefono), cosa
// succede se si agisce prima che lei arrivi, e il movimento ridotto chiesto a pagina già aperta.
// Uso: npx vite build && tests/verifica/con-anteprima.sh node tests/verifica/accoglienza.cjs
const { chromium } = require('playwright');
const OUT = require('path').join(__dirname, '..', 'out') + '/';
const URL = 'http://127.0.0.1:4174/roots/';
const res = [];
const ok = (c, m) => res.push(`${c ? 'PASS' : 'FAIL'}  ${m}`);
const DESK = { viewport: { width: 1440, height: 900 } };
const TEL = { viewport: { width: 393, height: 659 }, isMobile: true, hasTouch: true };
const AT = new Date(2026, 11, 20, 11, 0);
const look = (p) => p.evaluate(() => {
  const r = document.querySelector('.th');
  const fig = document.querySelector('.rs-walk');
  const av = document.querySelector('[data-claudia-avatar]');
  const cv = av?.querySelector('canvas');
  const btn = document.querySelector('.th-act .th-go, .th-start button, .th-act button[type=submit]');
  const c = window.__claudia?.() ?? {};
  return {
    clear: r.dataset.clear, stage: r.dataset.stage, tr: fig ? getComputedStyle(fig).translate : '', rest: av?.hasAttribute('data-rest'),
    canvas: cv ? cv.style.visibility || 'visible' : '-', poster: !!av?.querySelector('img'), state: c.state, clip: c.clip,
    usable: btn ? getComputedStyle(btn).pointerEvents !== 'none' && getComputedStyle(btn.closest('.th-act,.th-start') || btn).pointerEvents !== 'none' : false,
    mx: getComputedStyle(r).getPropertyValue('--mx').trim(),
  };
});
async function open(b, opts) {
  const ctx = await b.newContext(opts);
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.clock.setFixedTime(AT);
  const t0 = Date.now();
  await p.goto(URL);
  return { ctx, p, errs, t0 };
}
async function until(p, t0, fn, max = 12000) {
  while (Date.now() - t0 < max) {
    const s = await look(p);
    if (fn(s)) return { s, t: (Date.now() - t0) / 1000 };
    await p.waitForTimeout(100);
  }
  return { s: await look(p), t: null };
}
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });

  // 1. senza toccare nulla: Claudia entra, presenta l'accesso con il gesto delle mani e poi saluta (dal 23/12/2026)
  for (const [n, opts, max] of [['computer', DESK, 17.0], ['telefono', TEL, 17.0]]) {
    const { ctx, p, errs, t0 } = await open(b, opts);
    const { t, s } = await until(p, t0, (s) => s.clear === '1', 20000);
    ok(t !== null && t <= max, `${n}: accesso presentato a ${t?.toFixed(1)} s dall'apertura (tetto ${max} s)`);
    ok(s.clip === 'gesto', `${n}: l'accesso compare mentre lei fa il gesto (clip ${s.clip})`);
    await p.waitForTimeout(1300);
    await p.screenshot({ path: `${OUT}accoglienza-${n}.jpg`, type: 'jpeg', quality: 70 });
    const w = await until(p, t0, (s) => s.clip === 'saluto', 20000);
    ok(w.t !== null && w.t > t, `${n}: dopo il gesto saluta (saluto a ${w.t?.toFixed(1)} s)`);
    const r = await until(p, t0, (s) => s.state === 'IDLE', 30000);
    ok(r.t !== null, `${n}: dopo il saluto torna a riposo (${r.t?.toFixed(1)} s)`);
    ok(errs.length === 0, `${n}: nessun errore nella pagina`);
    await ctx.close();
  }

  // 2. computer: un clic mentre lei si affaccia → arriva subito al suo posto, l'accesso compare
  {
    const { ctx, p, errs, t0 } = await open(b, DESK);
    await until(p, t0, (s) => s.tr && s.tr !== 'none' && s.tr !== '0px');
    await p.waitForTimeout(1500);
    const before = await look(p);
    await p.mouse.click(300, 450);
    await p.waitForTimeout(250);
    const c = await look(p);
    ok(before.clear === '0' && c.clear === '1', `computer, clic durante l'entrata: l'accesso compare subito (clear ${before.clear}→${c.clear} in 0,25 s)`);
    await p.waitForTimeout(1500); // (nel browser di prova, senza GPU, lo scivolamento di 0,35 s parte in ritardo)
    const s = await look(p);
    ok(s.tr === 'none' || s.tr.startsWith('0px'), `computer, dopo il clic Claudia è al suo posto (translate ${s.tr})`);
    const g = await look(p);
    ok(g.state === 'GREETING' || g.state === 'IDLE', `computer, dopo il clic saluta o è a riposo (stato ${g.state}, clip ${g.clip})`);
    ok(errs.length === 0, 'computer, clic: nessun errore');
    await ctx.close();
  }
  // 3. computer: Tab durante l'entrata
  {
    const { ctx, p, t0 } = await open(b, DESK);
    await until(p, t0, (s) => s.tr && s.tr !== 'none' && s.tr !== '0px');
    await p.waitForTimeout(1500);
    await p.keyboard.press('Tab');
    await p.waitForTimeout(500);
    const s = await look(p);
    const f = await p.evaluate(() => document.activeElement?.closest('.th-col') ? 'colonna' : document.activeElement?.className || document.activeElement?.tagName);
    ok(s.clear === '1', `computer, Tab durante l'entrata: accesso subito (fuoco su ${f})`);
    await ctx.close();
  }

  // 4. movimento ridotto chiesto DURANTE l'entrata
  for (const [n, opts] of [['computer', DESK], ['telefono', TEL]]) {
    const { ctx, p, errs, t0 } = await open(b, opts);
    await until(p, t0, (s) => s.tr && s.tr !== 'none' && s.tr !== '0px');
    await p.waitForTimeout(1200);
    await p.emulateMedia({ reducedMotion: 'reduce' });
    await p.waitForTimeout(800);
    const s = await look(p);
    ok(s.clear === '1' && s.stage === 'ready', `${n}, movimento ridotto durante l'entrata: accesso subito (clear ${s.clear}, sequenza ${s.stage})`);
    ok(s.rest && s.canvas === 'hidden' && s.poster && (s.tr === 'none' || s.tr.startsWith('0px')), `${n}: Claudia ferma nella posa statica al suo posto (poster ${s.poster}, canvas ${s.canvas}, translate ${s.tr})`);
    await p.waitForTimeout(3000);
    const s2 = await look(p);
    ok(s2.state === 'IDLE' && s2.rest, `${n}: dopo 3 s resta ferma (stato ${s2.state}, clip ${s2.clip})`);
    await p.screenshot({ path: `${OUT}accoglienza-ridotto-${n}.jpg`, type: 'jpeg', quality: 70 });
    // e tornando al movimento normale riprende il riposo vivo
    await p.emulateMedia({ reducedMotion: 'no-preference' });
    await p.waitForTimeout(1500);
    const s3 = await look(p);
    ok(!s3.rest && s3.canvas === 'visible' && s3.clip, `${n}: movimento di nuovo consentito → riprende il riposo (clip ${s3.clip}, canvas ${s3.canvas})`);
    ok(errs.length === 0, `${n}: nessun errore`);
    await ctx.close();
  }

  // 5. movimento ridotto chiesto DENTRO la conversazione, mentre Claudia gesticola
  {
    const { ctx, p, errs, t0 } = await open(b, DESK);
    await until(p, t0, (s) => s.clear === '1');
    await p.fill('input[type=email]', 'demo@example.com');
    await p.fill('input[type=password]', 'demo');
    await p.keyboard.press('Enter');
    await p.waitForTimeout(2500);
    await p.mouse.move(200, 200);
    await p.mouse.move(1300, 700);
    const before = await look(p);
    await p.emulateMedia({ reducedMotion: 'reduce' });
    await p.waitForTimeout(600);
    const s = await look(p);
    ok(s.rest && s.canvas === 'hidden', `conversazione, movimento ridotto mentre ${before.clip ? 'è in corso «' + before.clip + '»' : 'è a riposo'}: posa statica (stato ${s.state})`);
    await p.mouse.move(100, 100);
    await p.waitForTimeout(400);
    const m = await look(p);
    ok(m.mx === '0' || m.mx === '0.000' || m.mx === '', `conversazione: la profondità col mouse si ferma (--mx ${m.mx})`);
    await p.screenshot({ path: `${OUT}accoglienza-ridotto-conversazione.jpg`, type: 'jpeg', quality: 70 });
    ok(errs.length === 0, 'conversazione: nessun errore');
    await ctx.close();
  }
  await b.close();
  console.log(res.join('\n'));
  const bad = res.filter((r) => r.startsWith('FAIL')).length;
  console.log(bad ? `\n${bad} FALLITE` : `\nTUTTE PASSATE (${res.length})`);
  process.exit(bad ? 1 : 0);
})();
