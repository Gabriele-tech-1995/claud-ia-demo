// Roots — il ramo vivente (selettore lingue) e il saluto in base all'ora.
// Uso: npx vite build && tests/verifica/con-anteprima.sh node tests/verifica/ramo-vivente.cjs
const { chromium } = require('playwright');
const OUT = require('path').join(__dirname, '..', 'out') + '/';
const URL = 'http://127.0.0.1:4174/roots/';
const res = [];
const ok = (c, m) => res.push(`${c ? 'PASS' : 'FAIL'}  ${m}`);
const LANGS = ['it', 'en', 'fr', 'de', 'es', 'pt', 'ro', 'ru', 'lv', 'bg'];
const SET = { it: 'Lingua impostata: Italiano', en: 'Language set: English', fr: 'Langue sélectionnée\u00a0: Français', de: 'Sprache eingestellt: Deutsch', es: 'Idioma configurado: Español', pt: 'Idioma definido: Português', ro: 'Limba setată: Română', ru: 'Выбран язык: Русский', lv: 'Valoda iestatīta: Latviešu', bg: 'Избран език: Български' };
const G = {
  it: ['Buongiorno,', 'Buon pomeriggio,', 'Buonasera,'], en: ['Good morning,', 'Good afternoon,', 'Good evening,'], fr: ['Bonjour,', 'Bonjour,', 'Bonsoir,'],
  de: ['Guten Morgen,', 'Guten Tag,', 'Guten Abend,'], es: ['Buenos días,', 'Buenas tardes,', 'Buenas noches,'], pt: ['Bom dia,', 'Boa tarde,', 'Boa noite,'],
  ro: ['Bună dimineața,', 'Bună ziua,', 'Bună seara,'], ru: ['Доброе утро,', 'Добрый день,', 'Добрый вечер,'], lv: ['Labrīt,', 'Labdien,', 'Labvakar,'], bg: ['Добро утро,', 'Добър ден,', 'Добър вечер,'],
};
// ora locale del dispositivo. «Buonasera» non ha un orario fisso: comincia con la fase del tramonto della scena
// (periodOf in greeting.ts, sunsetPhaseStart in phases.ts). A giugno il tramonto è verso le 20:45, quindi alle 18
// è ancora pomeriggio; a dicembre il tramonto è verso le 16:40 e alle 17:30 è già sera.
const at = (hh, mm) => new Date(2026, 5, 21, hh, mm, 0);
const inverno = (hh, mm) => new Date(2026, 11, 20, hh, mm, 0);
const overlap = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const errs = [];
  const page = async (opts = {}, lang) => {
    const p = await b.newPage({ viewport: { width: 1440, height: 900 }, ...opts });
    p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
    if (lang) await p.addInitScript((l) => localStorage.setItem('claudia-lang', l), lang);
    return p;
  };
  const ready = async (p) => { await p.goto(URL); await p.waitForTimeout(450); await p.keyboard.press('Escape'); await p.waitForTimeout(600); };
  const line1 = (p) => p.locator('.th-say h1 .th-line').first().innerText();

  // 1 — saluto: fasce, orari di confine, dieci lingue
  // dal 26/12 «Buongiorno» comincia con la prima luce: a giugno alle 4:59 è già alba (prima era «Buonasera» fino alle 5)
  const cases = [[at, 1, 30, 2], [at, 4, 59, 0], [at, 5, 0, 0], [at, 11, 59, 0], [at, 12, 0, 1], [at, 18, 0, 1], [at, 22, 0, 2], [at, 0, 0, 2], [inverno, 15, 0, 1], [inverno, 17, 30, 2]];
  for (const lang of LANGS) {
    const p = await page({}, lang);
    let good = 0;
    for (const [day, hh, mm, k] of cases) {
      await p.clock.setFixedTime(day(hh, mm));
      await ready(p);
      if ((await line1(p)).trim() === G[lang][k]) good++;
      else res.push(`      ${lang} ${hh}:${mm} → «${(await line1(p)).trim()}»`);
    }
    ok(good === cases.length, `saluto ${lang}: ${good}/${cases.length} orari corretti (giugno 01:30 04:59 05:00 11:59 12:00 18:00 22:00 00:00; dicembre 15:00 17:30)`);
    await p.close();
  }
  // il nome è il lettering del marchio, accessibile come testo
  let p = await page();
  await p.clock.install({ time: at(11, 59, 0) });
  await ready(p);
  ok(await p.locator('.th-say h1 svg.rs-name-svg path').count() === 8 && (await p.locator('.th-say h1').textContent()).includes('sono CLAUD-IA.'), 'titolo: lettering vettoriale originale (8 tracciati) e testo accessibile «sono CLAUD-IA.»');
  ok((await line1(p)).trim() === 'Buongiorno,', '11:59 → Buongiorno');
  const canvas0 = await p.evaluate(() => { const c = document.querySelector('.th-figure canvas, .th-figure img'); window.__fig = c; return !!c; });
  await p.clock.runFor(70_000); await p.waitForTimeout(300);
  ok((await line1(p)).trim() === 'Buon pomeriggio,', 'cambio di fascia senza ricaricare: alle 12:00 diventa «Buon pomeriggio»');
  ok(canvas0 && (await p.evaluate(() => document.contains(window.__fig))), 'cambio di fascia: l’avatar non viene rimontato');
  await p.close();

  // 2 — computer: ramo vivente
  p = await page();
  await ready(p); await p.waitForTimeout(4500);
  ok(await p.locator('.rs-leaf').count() === 10, 'dieci foglie-pulsante sul ramo');
  ok(await p.locator('.rs-tree[role=group]').getAttribute('aria-label') === 'Lingua', 'gruppo con nome accessibile «Lingua»');
  const labels = await p.$$eval('.rs-leaf', (els) => els.map((e) => [e.getAttribute('lang'), e.getAttribute('aria-label'), e.getAttribute('aria-pressed')]));
  ok(labels.every(([l, n]) => !!l && !!n) && labels.filter((x) => x[2] === 'true').length === 1, 'ogni foglia ha lingua e nome nativo; una sola indicata come attiva');
  // tastiera: dall'ultima voce del modulo si arriva alle foglie; frecce, Invio
  await p.focus('.rs-leaf[lang=it]');
  await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowRight');
  ok(await p.evaluate(() => document.activeElement?.getAttribute('lang') === 'fr'), 'tastiera: le frecce passano da una foglia all’altra');
  const fv = await p.evaluate(() => getComputedStyle(document.activeElement).outlineStyle);
  ok(fv !== 'none', 'tastiera: fuoco visibile sulla foglia');
  await p.waitForTimeout(450); await p.screenshot({ path: OUT + 'ramo-fuoco-tastiera.png', clip: { x: 300, y: 0, width: 800, height: 260 } }); // (in headless le transizioni avanzano solo disegnando)
  ok(+(await p.evaluate(() => getComputedStyle(document.activeElement.querySelector('.rs-leaf-name')).opacity)) > 0.9, 'con il fuoco compare il nome della lingua');
  // Dal 20/12 il cambio lingua, quando Claudia è a riposo, è una breve sequenza: la conferma nella lingua nuova
  // compare subito, la foglia cade, lei la segue con lo sguardo e la pagina cambia lingua al culmine dello sguardo,
  // in ogni caso entro REGIA.lingua.maxWaitMs (2,7 s). Prima la pagina cambiava all'istante.
  await p.keyboard.press('Enter'); await p.waitForTimeout(120);
  ok((await p.locator('.rs-lang-note').innerText()).trim() === SET.fr, 'Invio: la conferma nella lingua nuova (francese) compare subito');
  // la caduta si controlla mentre avviene (dura meno dell'attesa del cambio di lingua)
  await p.waitForSelector('.rs-falling', { timeout: 1500 }).catch(() => undefined);
  ok(await p.locator('.rs-falling').count() === 1 && await p.locator('.rs-leaf[lang=fr][data-gone="1"]').count() === 1, 'la foglia si stacca: una sola copia in caduta, il posto sul ramo resta vuoto');
  await p.waitForFunction(() => document.documentElement.lang === 'fr', null, { timeout: 3200 }).catch(() => undefined);
  ok(await p.evaluate(() => document.documentElement.lang) === 'fr', 'Invio: la pagina passa al francese entro 3 secondi');
  ok((await p.locator('.rs-lang-note').innerText()).trim() === SET.fr && await p.locator('.rs-lang-note[role=status]').count() === 1, 'conferma nella nuova lingua, annunciata (role=status)');
  await p.waitForTimeout(2600); await p.screenshot({ path: OUT + 'ramo-dopo-caduta.png' }); await p.waitForTimeout(200);
  ok(await p.locator('.rs-falling').count() === 0 && await p.locator('.rs-leaf[lang=fr][data-gone="0"]').count() === 1, 'dopo la caduta la foglia scompare e una nuova ricresce sul ramo');
  // tutte le lingue, conferme
  let conf = 0;
  for (const l of LANGS) { await p.click(`.rs-leaf[lang=${l}]`, { force: true }); await p.waitForTimeout(60); if ((await p.locator('.rs-lang-note').innerText()).trim() === SET[l]) conf++; }
  ok(conf === 10, `conferma corretta in tutte le lingue (${conf}/10)`);
  // clic rapidi
  await p.waitForTimeout(2600);
  for (let i = 0; i < 24; i++) await p.click(`.rs-leaf[lang=${LANGS[i % 10]}]`, { force: true, delay: 0 });
  const maxFall = await p.locator('.rs-falling').count();
  await p.waitForTimeout(3000);
  ok(maxFall <= 9 && await p.locator('.rs-falling').count() === 0 && await p.locator('.rs-leaf[data-gone="1"]').count() === 0, `clic rapidi: al massimo ${maxFall} foglie in aria, poi tutto torna in ordine`);
  ok(await p.evaluate(() => document.documentElement.lang) === LANGS[23 % 10], 'clic rapidi: vale l’ultima lingua scelta');
  await p.close();

  // 3 — le sigle e i nomi delle foglie non toccano titolo né marchi, in ogni lingua e fascia (computer)
  for (const [w, h] of [[1280, 800], [1366, 768], [1440, 900], [1920, 1080]]) {
    let bad = [];
    const q = await page({ viewport: { width: w, height: h } });
    for (const lang of LANGS) for (const hh of [9, 15, 21]) {
      await q.clock.setFixedTime(at(hh, 0));
      await q.goto(URL); await q.evaluate((l) => localStorage.setItem('claudia-lang', l), lang);
      await ready(q); await q.waitForTimeout(300);
      const r = await q.evaluate(() => {
        const out = [];
        const txt = [];
        document.querySelectorAll('.th-say h1, .th-sub').forEach((el) => { const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); for (let n = tw.nextNode(); n; n = tw.nextNode()) { if (n.parentElement.closest('.rs-sr')) continue; const rg = document.createRange(); rg.selectNodeContents(n); txt.push(...Array.from(rg.getClientRects()).map((x) => x.toJSON())); } });
        txt.push(document.querySelector('.rs-name-svg').getBoundingClientRect().toJSON(), document.querySelector('.rs-lockup').getBoundingClientRect().toJSON());
        // il nome compare al passaggio: lo si misura reso visibile
        document.querySelectorAll('.rs-leaf-name').forEach((n) => { n.style.transition = 'none'; n.style.opacity = '1'; n.style.translate = '0 0'; });
        document.querySelectorAll('.rs-leaf-tag').forEach((tag) => out.push([tag.parentElement.lang, tag.getBoundingClientRect().toJSON()]));
        return { out, txt };
      });
      for (const [l, a] of r.out) if (r.txt.some((t) => overlap(a, t))) bad.push(`${lang}/${hh}h:${l}`);
    }
    await q.close();
    ok(bad.length === 0, `${w}×${h}: sigle e nomi delle foglie lontani da titolo, testi e marchi (30 combinazioni)${bad.length ? ' — ' + bad.slice(0, 6).join(' ') : ''}`);
  }

  // 4 — movimento ridotto: nessuna caduta, la lingua cambia comunque
  p = await page({ reducedMotion: 'reduce' });
  await p.goto(URL); await p.waitForTimeout(2000);
  await p.click('.rs-leaf[lang=es]', { force: true }); await p.waitForTimeout(150);
  ok(await p.evaluate(() => document.documentElement.lang) === 'es' && await p.locator('.rs-falling').count() === 0, 'movimento ridotto: la lingua cambia (spagnolo) senza foglie che cadono');
  ok((await p.locator('.rs-lang-note').innerText()).trim() === SET.es, 'movimento ridotto: conferma presente');
  ok(await p.evaluate(() => getComputedStyle(document.querySelector('.rs-tree-sway')).animationName) === 'none', 'movimento ridotto: il ramo non ondeggia');
  await p.close();

  // 5 — telefono: il rametto
  for (const [w, h] of [[320, 568], [390, 844], [430, 932]]) {
    p = await page({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true });
    await ready(p); await p.waitForTimeout(4500);
    ok(!(await p.locator('.rs-tree').isVisible()) && await p.locator('.th-langs').count() === 0, `${w}px: niente ramo da computer né vecchia fascia delle lingue`);
    const chip = await p.locator('.rs-chip').boundingBox();
    const lock = await p.locator('.rs-lockup').boundingBox();
    ok(chip.width >= 44 && chip.height >= 44 && !overlap(chip, lock) && chip.x + chip.width <= w, `${w}px: punto d'accesso in alto a destra, ≥44 px, lontano dai marchi`);
    ok((await p.locator('.rs-chip').innerText()).trim().toLowerCase() === 'it' && (await p.locator('.rs-chip').getAttribute('aria-label')).includes('Italiano'), `${w}px: mostra la lingua attuale`);
    await p.tap('.rs-chip'); await p.waitForTimeout(700);
    ok(await p.locator('.rs-sprig [role=dialog]').count() === 1 && await p.locator('.rs-sprig li button').count() === 10, `${w}px: al tocco compaiono le dieci lingue`);
    const boxes = await p.$$eval('.rs-sprig li button', (els) => els.map((e) => e.getBoundingClientRect().toJSON()));
    ok(boxes.every((r) => r.height >= 44 && r.width >= 120 && r.x >= 0 && r.right <= w && r.bottom <= h), `${w}px: aree di tocco ≥44 px, tutte in vista, niente da scorrere`);
    ok(await p.evaluate(() => document.activeElement?.getAttribute('lang') === 'it'), `${w}px: il fuoco va sulla lingua attuale`);
    if (w === 390) await p.screenshot({ path: OUT + 'ramo-telefono-aperto.png' });
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    ok(await p.locator('.rs-sprig').count() === 0 && await p.evaluate(() => document.documentElement.lang) === 'it', `${w}px: Esc chiude senza cambiare lingua`);
    await p.tap('.rs-chip'); await p.waitForTimeout(500);
    await p.tap('.rs-sprig-close'); await p.waitForTimeout(300);
    ok(await p.locator('.rs-sprig').count() === 0, `${w}px: × chiude senza cambiare lingua`);
    await p.tap('.rs-chip'); await p.waitForTimeout(500);
    // subito: il rametto si chiude, il punto d'accesso mostra la sigla nuova e compare la conferma nella lingua nuova;
    // poi la sequenza (Claudia guarda il ramo, la foglia cade, la pagina cambia lingua) si chiude entro 3 secondi
    await p.tap('.rs-sprig button[lang=ru]'); await p.waitForTimeout(150);
    ok(await p.locator('.rs-sprig').count() === 0 && (await p.locator('.rs-chip').innerText()).trim().toLowerCase() === 'ru', `${w}px: scelta una lingua (russo) il rametto si chiude e la sigla cambia subito`);
    ok((await p.locator('.rs-lang-note').innerText()).trim() === SET.ru, `${w}px: conferma in russo`);
    let fall = 0;
    for (let i = 0; i < 30 && !(fall === 1 && (await p.evaluate(() => document.documentElement.lang)) === 'ru'); i++) { fall = Math.max(fall, await p.locator('.rs-falling').count()); await p.waitForTimeout(100); }
    ok(await p.evaluate(() => document.documentElement.lang) === 'ru', `${w}px: la pagina passa al russo entro 3 secondi`);
    ok(fall === 1 && (await p.evaluate(() => getComputedStyle(document.querySelector('.rs-fall')).zIndex)) === '1', `${w}px: una foglia cade, dietro Claudia`);
    await p.close();
  }

  console.log(res.join('\n')); console.log('errori console:', JSON.stringify(errs.slice(0, 6)));
  const fails = res.filter((r) => r.startsWith('FAIL')).length;
  console.log(`${res.filter((r) => r.startsWith('PASS')).length}/${res.filter((r) => /^(PASS|FAIL)/.test(r)).length}`);
  await b.close(); process.exit(fails ? 1 : 0);
})();
