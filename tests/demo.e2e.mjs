// Verifica end-to-end della pagina dimostrativa (desktop + mobile) con Playwright.
// Uso: npm run build:demo && npx vite preview --port 4174 &  poi  node tests/demo.e2e.mjs [url]
import { chromium, devices } from 'playwright';
import { mkdirSync } from 'node:fs';

const URL = process.argv[2] ?? 'http://127.0.0.1:4174/banco/';
const OUT = 'tests/out';
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failures = 0;
const check = (ok, msg) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${msg}`);
  if (!ok) failures++;
};

async function run(label, ctxOpts) {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext(ctxOpts);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(URL);
  const logText = () => page.locator('.log ol').innerText();

  await page.waitForFunction(() => document.querySelector('.log ol')?.textContent?.includes('clip principali pronte'), null, { timeout: 30000 });
  check(true, `${label}: evento ready`);
  await page.waitForFunction(() => document.querySelector('.log ol')?.textContent?.includes('intro → ended'), null, { timeout: 15000 });
  check(true, `${label}: intro iniziale terminata`);
  check((await page.locator('[data-claudia-avatar] canvas').count()) === 1, `${label}: un solo canvas WebGL`);

  // ogni animazione, singola
  const clips = await page.locator('[data-clip]').evaluateAll((els) => els.map((e) => e.getAttribute('data-clip')));
  for (const c of clips) {
    await page.click(`[data-clip="${c}"]`);
    const ok = await page
      .waitForFunction((n) => document.querySelector('.log ol')?.textContent?.includes(`${n} → ended`), c, { timeout: 15000 })
      .then(() => true, () => false);
    check(ok, `${label}: clip ${c} start/end`);
  }
  await page.click('[data-clip="idle"]');
  await sleep(2400);
  await page.locator('.stage').screenshot({ path: `${OUT}/${label}-idle.png` });

  // trasparenza: l'angolo in alto a sinistra deve mostrare la scacchiera, il centro il personaggio
  const px = await page.evaluate(async () => {
    const st = document.querySelector('.stage').getBoundingClientRect();
    return { w: st.width, h: st.height };
  });
  const shot = await page.locator('.stage').screenshot();
  const { PNG } = await import('./png.mjs');
  const img = PNG(shot);
  const at = (x, y) => img.get(Math.round(x * img.width), Math.round(y * img.height));
  const corner = at(0.02, 0.02);
  const face = at(0.5, 0.3);
  const isChecker = (p) => Math.min(p[0], p[1], p[2]) >= 225 && Math.max(p[0], p[1], p[2]) - Math.min(p[0], p[1], p[2]) < 6;
  check(isChecker(corner), `${label}: sfondo trasparente (angolo ${corner.slice(0, 3)})`);
  check(!isChecker(face), `${label}: personaggio disegnato (centro ${face.slice(0, 3)})`);
  void px;

  // loop
  await page.check('text=In loop');
  await page.click('[data-clip="talk"]');
  const looped = await page
    .waitForFunction(() => document.querySelector('.log ol')?.textContent?.includes('talk · iterazione 1'), null, { timeout: 12000 })
    .then(() => true, () => false);
  check(looped, `${label}: riproduzione in loop`);
  await page.click('[data-clip="listen"]'); // interrompe il loop a metà → dissolvenza
  await sleep(120);
  await page.locator('.stage').screenshot({ path: `${OUT}/${label}-crossfade.png` });
  check((await logText()).includes('talk → interrupted'), `${label}: interruzione con esito "interrupted"`);
  await page.uncheck('text=In loop');

  // stati
  for (const s of ['IDLE', 'LISTENING', 'THINKING', 'SPEAKING', 'UNCERTAIN', 'ERROR', 'GREETING', 'IDLE', 'GOODBYE', 'OFFSTAGE', 'INTRO']) {
    await page.click(`[data-state="${s}"]`);
    await sleep(s === 'SPEAKING' ? 3000 : 1400);
  }
  check((await logText()).includes('→ INTRO'), `${label}: tutti gli stati`);

  // test automatico dei raccordi a fine clip
  await page.click('[data-test="end"]');
  const endOk = await page
    .waitForFunction(() => document.querySelector('.log ol')?.textContent?.includes('fine: raccordi a fine clip'), null, { timeout: 90000 })
    .then(() => true, () => false);
  check(endOk, `${label}: test raccordi a fine clip`);

  // fallback: il canvas viene rimosso (contesto rilasciato) e compare l'immagine statica
  await page.check('text=Immagine statica di fallback');
  await sleep(300);
  check((await page.locator('[data-claudia-avatar] canvas').count()) === 0, `${label}: canvas rilasciato in fallback`);
  check(await page.locator('[data-claudia-avatar] img').isVisible(), `${label}: immagine di fallback visibile`);
  await page.locator('.stage').screenshot({ path: `${OUT}/${label}-fallback.png` });
  await page.uncheck('text=Immagine statica di fallback');
  await sleep(1500);
  check((await page.locator('[data-claudia-avatar] canvas').count()) === 1, `${label}: canvas ricreato dopo il fallback`);

  await page.screenshot({ path: `${OUT}/${label}-page.png`, fullPage: false });
  check(errors.length === 0, `${label}: nessun errore in console${errors.length ? ' → ' + errors.join(' | ') : ''}`);
  await browser.close();
}

await run('desktop', { viewport: { width: 1360, height: 900 } });
await run('mobile', { ...devices['iPhone 13'] });
console.log(failures ? `\n${failures} verifiche fallite` : '\nTutte le verifiche superate');
process.exit(failures ? 1 : 0);
