/* Test delle atmosfere: alba e tramonto, continuità della luce nelle 24 ore, variabili CSS dichiarate. Avvio: npm run test:unit */
import { readFileSync } from 'node:fs';
import { sunTimes, PLACE } from '../../examples/roots/atmosphere/sun';
import { atmosphereAt, cssVars, keyframes, PHASES, sunsetPhaseStart, TOKENS } from '../../examples/roots/atmosphere/phases';
import { periodOf } from '../../examples/roots/greeting';
import { seasonMood, seasonOf } from '../../examples/roots/atmosphere/season';

let failures = 0;
const ok = (cond: boolean, msg: string) => {
  console.log(`${cond ? 'ok  ' : 'FAIL'} ${msg}`);
  if (!cond) failures++;
};
const near = (a: number, b: number, tol: number) => Math.abs(a - b) <= tol;

// alba e tramonto nel luogo di riferimento (Italia centrale), con l'ora legale d'estate
const inverno = sunTimes(new Date(2026, 11, 21), PLACE);
const estate = sunTimes(new Date(2026, 5, 21), PLACE);
ok(near(inverno.sunrise, 7.6, 0.25) && near(inverno.sunset, 16.65, 0.25), `solstizio d'inverno: alba ${inverno.sunrise.toFixed(2)}, tramonto ${inverno.sunset.toFixed(2)}`);
ok(near(estate.sunrise, 5.55, 0.25) && near(estate.sunset, 20.8, 0.25), `solstizio d'estate: alba ${estate.sunrise.toFixed(2)}, tramonto ${estate.sunset.toFixed(2)}`);

for (const [nome, sun] of [['inverno', inverno], ['estate', estate]] as const) {
  const keys = keyframes(sun);
  ok(keys.every((k, i) => i === 0 || k[0] > keys[i - 1][0]), `${nome}: i momenti della giornata sono in ordine`);
  ok(atmosphereAt(3, sun).from === 'notte' && atmosphereAt(23.5, sun).from === 'notte', `${nome}: alle 3 e alle 23:30 è notte`);
  ok(atmosphereAt(sun.sunrise + 2.5, sun).tokens.dark === false, `${nome}: a metà mattina l'interfaccia è chiara`);
  ok(atmosphereAt(sun.sunset + 2, sun).tokens.dark === true, `${nome}: due ore dopo il tramonto l'interfaccia è scura`);
  // la luce non fa mai salti: tra due minuti consecutivi la scena cambia pochissimo
  let salto = 0;
  for (let h = 0; h < 24; h += 1 / 30) {
    const a = atmosphereAt(h, sun).tokens;
    const b = atmosphereAt((h + 1 / 30) % 24, sun).tokens;
    salto = Math.max(salto, Math.abs(a.avBright - b.avBright), Math.abs(a.propBright - b.propBright), Math.abs(a.glow - b.glow));
  }
  // soglia 0,04 (era 0,03): l'alba approvata il 25/12 ha un bagliore pieno (glow 1, era 0,6), quindi tra notte e alba
  // la luce sale del 3,6% ogni due minuti. Resta una salita continua: un salto vero sarebbe dieci volte tanto
  ok(salto < 0.04, `${nome}: nessun salto di luce nelle 24 ore (massimo ${salto.toFixed(3)})`);
}

// tra tramonto e crepuscolo il testo passa da scuro a chiaro in un colpo solo (mai grigio su grigio)
const mezzo = atmosphereAt((keyframes(inverno)[5][0] + keyframes(inverno)[6][0]) / 2 - 0.05, inverno).tokens;
ok(mezzo.ink[0] === TOKENS.tramonto.ink[0] || mezzo.ink[0] === TOKENS.crepuscolo.ink[0], 'al cambio chiaro/scuro il colore del testo non resta a metà');

// il saluto: «buonasera» dalle 18, o prima se il sole tramonta prima
ok(periodOf(9) === 'morning' && periodOf(14) === 'afternoon' && periodOf(19) === 'evening' && periodOf(2) === 'evening', 'saluto nelle fasce abituali');
ok(periodOf(16.6, sunsetPhaseStart(inverno)) === 'evening' && periodOf(17, sunsetPhaseStart(estate)) === 'afternoon', "d'inverno alle 16:35 è già sera, d'estate alle 17 è pomeriggio");
// la sera comincia con la fase del tramonto, non alle 18: il 21 giugno alle 19 e alle 20:30 è ancora pomeriggio
ok(periodOf(19, sunsetPhaseStart(estate)) === 'afternoon' && periodOf(20.5, sunsetPhaseStart(estate)) === 'afternoon' && periodOf(sunsetPhaseStart(estate) + 0.01, sunsetPhaseStart(estate)) === 'evening', "d'estate «buonasera» solo dall'inizio del tramonto");
ok(atmosphereAt(sunsetPhaseStart(estate) + 0.01, estate).from === 'tramonto' && atmosphereAt(sunsetPhaseStart(inverno) + 0.01, inverno).from === 'tramonto', 'il saluto cambia quando la scena entra nel tramonto');

// ogni variabile prodotta dai token è dichiarata (con @property) nel foglio di stile
const css = readFileSync('examples/roots/atmosphere/atmosphere.css', 'utf8'); // i test partono dalla radice del progetto
const mancanti = Object.keys(cssVars(TOKENS.mattina)).filter((v) => !css.includes(`@property ${v} `));
ok(mancanti.length === 0, `tutte le variabili sono dichiarate${mancanti.length ? `: mancano ${mancanti.join(', ')}` : ''}`);
ok(PHASES.every((p) => Object.keys(TOKENS[p]).length === Object.keys(TOKENS.mattina).length), 'tutti i momenti hanno gli stessi token');

// stagioni e ambiente vivo: lucciole solo nella bella stagione, niente uccelli di notte, stelle solo col buio
ok(seasonOf(new Date(2026, 0, 15)) === 'inverno' && seasonOf(new Date(2026, 6, 10)) === 'estate' && seasonOf(new Date(2026, 6, 10), -35) === 'inverno', 'stagioni (anche a emisferi invertiti)');
ok(seasonMood(new Date(2026, 11, 20)).flies === 0 && seasonMood(new Date(2026, 5, 20)).flies === 1, "lucciole: nessuna a dicembre, tutte a giugno");
ok(TOKENS.notte.birds === 0 && TOKENS.crepuscolo.birds === 0 && TOKENS.mattina.stars === 0 && TOKENS.pomeriggio.flies === 0, 'uccelli solo di giorno, stelle e lucciole solo col buio');
// i marchi restano i file originali a ogni ora: niente filtri, niente negativi; il contrasto lo dà il vetro satinato
ok(!/rs-lockup-(co|ia)[^{]*\{[^}]*filter/.test(css), "marchi dell'intestazione senza filtri");
ok(!css.includes('lockup-ia--neg') && (['alba', 'mattina', 'pomeriggio', 'tramonto', 'crepuscolo', 'notte'] as const).every((ph, k, a) => k === 0 || TOKENS[ph].plate[3] >= TOKENS[a[k - 1]].plate[3] || ph === 'mattina'), 'marchi sempre originali; il vetro dietro diventa più pieno verso la notte');

console.log(failures ? `\n${failures} test falliti` : '\nTutti i test superati');
process.exit(failures ? 1 : 0);
