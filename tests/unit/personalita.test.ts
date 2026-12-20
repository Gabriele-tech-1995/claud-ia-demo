/* Test del repertorio di frasi di CLAUD-IA (examples/roots/personality) e dei testi interni nelle 10 lingue. */
import { FRASI, type Fascia, type Visita } from '../../examples/roots/personality/frasi';
import { RECENTI, candidate, fasciaOf, scegli, visita, type Memoria } from '../../examples/roots/personality/scegli';
import { CHAT, isHello } from '../../examples/roots/chat/testi';
import { helloAt } from '../../examples/roots/greeting';
import { LANGS } from '../../examples/roots/entrance/locales';

let failures = 0;
const ok = (cond: boolean, msg: string) => {
  console.log(`${cond ? 'ok  ' : 'FAIL'} ${msg}`);
  if (!cond) failures++;
};
const mem = (): Memoria & { m: Map<string, string> } => {
  const m = new Map<string, string>();
  return { m, get: (k) => m.get(k) ?? null, set: (k, v) => void m.set(k, v) };
};
const langs = LANGS.map((l) => l.code);

ok(FRASI.length >= 50, `almeno 50 frasi (${FRASI.length})`);
ok(new Set(FRASI.map((f) => f.id)).size === FRASI.length, 'identificativi unici');
ok(FRASI.every((f) => langs.every((l) => (f.t[l] ?? '').trim().length > 3)), 'ogni frase è in tutte e 10 le lingue');
ok(langs.every((l) => new Set(FRASI.map((f) => f.t[l])).size === FRASI.length), 'nessuna frase ripetuta identica in una lingua');
const longest = Math.max(...FRASI.flatMap((f) => langs.map((l) => f.t[l].length)));
ok(longest <= 72, `lunghezza massima contenuta per il telefono (${longest} caratteri)`);
ok(FRASI.every((f) => !/chiedimi quello che vuoi/i.test(f.t.it)), '«Chiedimi quello che vuoi» non c\u2019è più');
const fasce: Fascia[] = ['mattina', 'pomeriggio', 'sera', 'notte'];
const visite: Visita[] = ['prima', 'ritorno'];
const minPool = Math.min(...fasce.flatMap((fa) => visite.map((v) => candidate(fa, v).length)));
ok(minPool > RECENTI, `in ogni fascia e visita la scelta resta ampia anche escludendo le ultime ${RECENTI} (minimo ${minPool})`);
ok(candidate('notte', 'ritorno').every((f) => !/oggi|today/i.test(f.t.it + f.t.en)), 'di notte niente «oggi»');
ok(candidate('mattina', 'prima').every((f) => f.visita !== 'ritorno'), 'alla prima visita niente «che piacere rivederti»');

{
  // stessa sessione: stessa frase; visite successive: mai la stessa di seguito, nessuna ripetizione tra le ultime 10
  const loc = mem();
  let ses = mem();
  const a = scegli('sera', 'ritorno', loc, ses);
  ok(scegli('sera', 'ritorno', loc, ses).id === a.id, 'nella stessa sessione la frase resta la stessa');
  ok(scegli('notte', 'ritorno', loc, ses).id !== a.id, 'se cambia la fascia, cambia la frase');
  const seq: string[] = [];
  let r = 0.37;
  for (let i = 0; i < 60; i++) {
    ses = mem();
    r = (r * 9301 + 49297) % 233280 / 233280;
    const rr = r;
    seq.push(scegli('mattina', 'ritorno', loc, ses, () => rr).id);
  }
  const repeats = seq.filter((id, i) => seq.slice(Math.max(0, i - 10), i).includes(id)).length;
  ok(repeats === 0, `60 visite di mattina: nessuna frase ripetuta entro 10 visite (${new Set(seq).size} frasi diverse)`);
}
{
  // contatore di visite: una volta per sessione, nessun dato personale
  const loc = mem();
  const s1 = mem();
  ok(visita(loc, s1) === 'prima' && visita(loc, s1) === 'prima', 'prima visita (anche rileggendo nella stessa sessione)');
  ok(visita(loc, mem()) === 'ritorno', 'nuova sessione: ritorno');
  ok([...loc.m.values()].every((v) => /^[\d\[\]",a-z0-9]*$/.test(v)), 'in memoria solo numeri e identificativi');
}
ok(fasciaOf(23.5, 'evening') === 'notte' && fasciaOf(3, 'evening') === 'notte' && fasciaOf(7, 'morning') === 'mattina' && fasciaOf(19, 'evening') === 'sera', 'fasce: notte 23–5, poi mattina, pomeriggio, sera');

// testi interni
ok(langs.every((l) => Object.values(CHAT[l]).every((v) => (typeof v === 'string' ? v.length > 0 : true))), 'testi interni presenti in tutte le lingue');
ok(langs.every((l) => CHAT[l].reply('Laura').includes('Laura') && CHAT[l].reply('').length > 10), 'risposta al saluto con e senza nome, in tutte le lingue');
ok(helloAt(23.2, 'evening').before === 'Non si dorme stasera' && helloAt(2, 'evening', 'en').before === 'Burning the midnight oil too' && helloAt(9, 'morning', 'de').before === 'Guten Morgen', 'saluto: notte fonda e fasce nelle lingue');
ok(['ciao', 'Ciao CLAUD-IA', 'hello!', 'Bonjour', 'hola', 'Olá', 'привет', 'Sveiki', 'Здравейте', 'Bună ziua', 'Guten Tag'].every(isHello), 'saluti riconosciuti nelle 10 lingue');
ok(!['ciaone', 'hiking', 'Dov’è il mio ordine?', 'holanda'].some(isHello), 'non scambia per saluto parole simili');

console.log(failures ? `\n${failures} test falliti` : '\nTutti i test superati');
if (failures) process.exit(1);
