/* Prove della regia del riposo attivo (examples/roots/direction/riposoAttivo.ts): funzione pura, sorteggio fissato. */
import { nuovaMemoria, prossimoPasso, RIPOSO, type ContestoRiposo } from '../../examples/roots/direction/riposoAttivo';

let failures = 0;
const ok = (cond: boolean, msg: string) => {
  console.log(`${cond ? 'ok  ' : 'FAIL'} ${msg}`);
  if (!cond) failures++;
};
/** sorteggio ripetibile */
const seme = (s: number) => () => ((s = (s * 1664525 + 1013904223) >>> 0), s / 2 ** 32);
const quieto: ContestoRiposo = { scrive: false, inattivoMs: 5000, daRispostaMs: Infinity };

// attesa normale: dieci minuti simulati, per venti sorteggi diversi
let tre = 0, abab = 0, pauseDoppie = 0, passi = 0;
const durate = new Set<number>();
let sguardi = 0, cenni = 0, pause = 0;
for (let s = 1; s <= 20; s++) {
  const rnd = seme(s);
  const m = nuovaMemoria();
  const gesti: string[] = [];
  let prec = '';
  for (let i = 0; i < 80; i++) {
    const p = prossimoPasso(quieto, m, rnd, i * 7000);
    passi++;
    durate.add(Math.round(p.waitMs / 100));
    if (!p.clip) { pause++; if (prec === 'pausa') pauseDoppie++; prec = 'pausa'; continue; }
    prec = p.clip;
    gesti.push(p.clip);
    if (p.clip === RIPOSO.sguardo) sguardi++; else cenni++;
    const n = gesti.length;
    if (n >= 3 && gesti[n - 1] === gesti[n - 2] && gesti[n - 2] === gesti[n - 3]) tre++;
    if (n >= 6 && gesti[n - 1] !== gesti[n - 2] && gesti[n - 1] === gesti[n - 3] && gesti[n - 3] === gesti[n - 5] && gesti[n - 2] === gesti[n - 4] && gesti[n - 4] === gesti[n - 6]) abab++;
    if (!(p.rate! >= 0.94 && p.rate! <= 1.03 && p.waitMs >= 500 && p.waitMs <= 2200)) tre += 100;
  }
}
ok(tre === 0, `attesa normale: mai tre volte di fila lo stesso gesto (${passi} passi)`);
ok(abab === 0, 'attesa normale: l\'alternanza A-B-A-B non arriva mai al terzo giro');
ok(pauseDoppie === 0, 'attesa normale: mai due pause di sola presenza di fila');
ok(sguardi > 0 && cenni > 0 && pause > 0 && sguardi > cenni * 0.8, `attesa normale: sguardi ${sguardi}, cenni ${cenni}, pause ${pause}`);
ok(durate.size > 12, `attesa normale: le pause hanno durate sempre diverse (${durate.size} valori al decimo di secondo)`);

// chi scrive viene ascoltato
{
  const rnd = seme(7);
  const m = nuovaMemoria();
  const scrive: ContestoRiposo = { scrive: true, inattivoMs: 0, daRispostaMs: Infinity };
  const primo = prossimoPasso(scrive, m, rnd, 1000);
  ok(primo.clip === RIPOSO.cenno && primo.waitMs < 1000, 'scrittura: appena si comincia a scrivere, un cenno del capo entro un secondo');
  const poi = [2000, 3500, 5000, 6500].map((t) => prossimoPasso(scrive, m, rnd, t));
  ok(poi.every((p) => p.clip === null), 'scrittura: poi resta attenta e ferma');
  let altrove = 0, cenni2 = 0;
  for (let t = 8000; t < 60000; t += 1300) {
    const p = prossimoPasso(scrive, m, rnd, t);
    if (p.clip === RIPOSO.sguardo) altrove++;
    if (p.clip === RIPOSO.cenno) cenni2++;
  }
  ok(altrove === 0, 'scrittura: non guarda mai altrove mentre le si scrive');
  ok(cenni2 >= 3 && cenni2 <= 6, `scrittura lunga: un cenno ogni 9-14 secondi (${cenni2} in 52 s)`);
  prossimoPasso(quieto, m, rnd, 61000);
  ok(prossimoPasso(scrive, m, rnd, 70000).clip === RIPOSO.cenno, 'scrittura: a ogni nuovo messaggio il cenno torna');
}

// dopo una risposta
{
  const rnd = seme(3);
  const m = nuovaMemoria();
  const dopo: ContestoRiposo = { scrive: false, inattivoMs: 9000, daRispostaMs: 200 };
  const p = prossimoPasso(dopo, m, rnd, 20000, 19800);
  ok(p.clip === RIPOSO.sguardo && p.waitMs >= 700, 'dopo una risposta: una pausa, poi lo sguardo col sorriso');
  let bis = 0;
  for (let i = 0; i < 40; i++) {
    const m2 = nuovaMemoria();
    m2.sorrisoPer = 19800;
    const r = seme(i + 1);
    const q = prossimoPasso({ ...dopo, daRispostaMs: 300 }, m2, r, 20100, 19800);
    if (q.clip === RIPOSO.sguardo && q.waitMs >= 700 && q.waitMs <= 1300 && q.rate === 0.96) bis++;
  }
  ok(bis === 0, 'dopo una risposta: il sorriso di risposta è uno solo');
}

// attesa lunga
{
  const lunga: ContestoRiposo = { scrive: false, inattivoMs: 60000, daRispostaMs: Infinity };
  const rnd = seme(11);
  const m = nuovaMemoria();
  let lenti = 0, n = 0, attesa = 0, ferme = 0;
  for (let i = 0; i < 200; i++) {
    const p = prossimoPasso(lunga, m, rnd, i * 9000);
    if (!p.clip) { ferme++; continue; }
    n++;
    attesa += p.waitMs;
    if (p.rate! <= 0.94) lenti++;
  }
  ok(lenti === n, 'attesa lunga: i gesti rallentano (velocità tra 0,88 e 0,94)');
  ok(attesa / n > 2800, `attesa lunga: pause più lunghe (media ${(attesa / n / 1000).toFixed(1)} s)`);
  ok(ferme / 200 > 0.15, `attesa lunga: più momenti di sola presenza (${ferme} su 200)`);
}

if (failures) {
  console.error(`\n${failures} prove fallite`);
  process.exit(1);
}
console.log('\nriposo attivo: tutte le prove superate');
