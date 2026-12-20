/* CLAUD-IA Global: fuso del dispositivo → ora locale, riferimento approssimativo, emisfero, sole, stagione.
   Stesso istante in 8 città, ora legale, cambio di data, emisferi, fascia equatoriale, poli, fusi sconosciuti.
   Avvio: npm run test:unit */
import { atmosphereAt, keyframes, sunsetPhaseStart } from '../../examples/roots/atmosphere/phases';
import { sunTimes } from '../../examples/roots/atmosphere/sun';
import { localNow, resolveWhere, TEST_ZONES, validZone } from '../../examples/roots/atmosphere/where';
import { seasonOf } from '../../examples/roots/atmosphere/season';
import { periodOf } from '../../examples/roots/greeting';

let failures = 0;
const ok = (cond: boolean, msg: string) => {
  console.log(`${cond ? 'ok  ' : 'FAIL'} ${msg}`);
  if (!cond) failures++;
};
const hhmm = (h: number) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60) % 60).padStart(2, '0')}`;

function scene(zone: string, instant: Date) {
  const where = resolveWhere(zone, 'simulato', instant);
  const local = localNow(instant, where.place);
  const sun = sunTimes(local.date, where.place);
  const atm = atmosphereAt(local.hour, sun);
  return { where, local, sun, phase: atm.mix < 0.5 ? atm.from : atm.to, dark: atm.tokens.dark, season: seasonOf(local.date, where.place.lat), period: periodOf(local.hour, sunsetPhaseStart(sun)) };
}

// stesso istante, 20 dicembre 2026 alle 19:00 UTC (le 20:00 a Roma)
const at = new Date(Date.UTC(2026, 11, 20, 19, 0));
const exp: Record<string, { day: string; hour: number; season: string; phase: string[]; hemi: string }> = {
  'Europe/Rome': { day: '2026-12-20', hour: 20, season: 'inverno', phase: ['notte', 'crepuscolo'], hemi: 'nord' },
  'Europe/London': { day: '2026-12-20', hour: 19, season: 'inverno', phase: ['notte', 'crepuscolo'], hemi: 'nord' },
  'America/New_York': { day: '2026-12-20', hour: 14, season: 'inverno', phase: ['pomeriggio'], hemi: 'nord' },
  'America/Los_Angeles': { day: '2026-12-20', hour: 11, season: 'inverno', phase: ['mattina', 'pomeriggio'], hemi: 'nord' },
  'Asia/Tokyo': { day: '2026-12-21', hour: 4, season: 'inverno', phase: ['notte'], hemi: 'nord' },
  'Australia/Sydney': { day: '2026-12-21', hour: 6, season: 'estate', phase: ['alba', 'mattina'], hemi: 'sud' },
  'America/Argentina/Buenos_Aires': { day: '2026-12-20', hour: 16, season: 'estate', phase: ['pomeriggio'], hemi: 'sud' },
  'Asia/Singapore': { day: '2026-12-21', hour: 3, season: 'equatoriale', phase: ['notte'], hemi: 'equatoriale' },
};
const fasi = new Set<string>();
for (const [name, zone] of TEST_ZONES) {
  const s = scene(zone, at);
  const e = exp[zone];
  fasi.add(s.phase);
  ok(
    s.local.day === e.day && Math.abs(s.local.hour - e.hour) < 0.01 && s.season === e.season && e.phase.includes(s.phase) && s.where.hemisphere === e.hemi && s.where.reference === 'fuso',
    `${name}: ${s.local.day} ${hhmm(s.local.hour)} (UTC${s.local.offset >= 0 ? '+' : ''}${s.local.offset}), alba ${hhmm(s.sun.sunrise)}, tramonto ${hhmm(s.sun.sunset)}, ${s.phase}, ${s.season}, emisfero ${s.where.hemisphere}, saluto ${s.period}`,
  );
}
ok(fasi.size >= 3, `nello stesso istante il mondo vede atmosfere diverse: ${[...fasi].join(', ')}`);

// ora legale: stesso fuso, scarto diverso d'estate e d'inverno (e opposto nei due emisferi)
const off = (zone: string, d: Date) => localNow(d, resolveWhere(zone).place).offset;
const giu = new Date(Date.UTC(2026, 5, 21, 12));
ok(off('Europe/Rome', at) === 1 && off('Europe/Rome', giu) === 2, 'Roma: UTC+1 d’inverno, UTC+2 con l’ora legale');
ok(off('Australia/Sydney', at) === 11 && off('Australia/Sydney', giu) === 10, 'Sydney: ora legale a dicembre (UTC+11), solare a giugno (UTC+10)');
ok(off('America/New_York', giu) === -4 && off('America/New_York', at) === -5, 'New York: UTC−4 d’estate, UTC−5 d’inverno');
// il giorno del cambio d'ora (29 marzo 2026 a Roma): alba e tramonto restano coerenti, nessun salto di un'ora
const rome = resolveWhere('Europe/Rome').place;
const prima = sunTimes(new Date(2026, 2, 28, 12), rome);
const dopo = sunTimes(new Date(2026, 2, 29, 12), rome);
ok(Math.abs(dopo.sunset - prima.sunset - 1) < 0.1, `Roma, cambio all'ora legale: tramonto ${hhmm(prima.sunset)} → ${hhmm(dopo.sunset)}`);

// un italiano in Australia: la lingua non c'entra, conta il fuso
const syd = scene('Australia/Sydney', new Date(Date.UTC(2026, 11, 21, 7))); // le 18 a Sydney
ok(syd.season === 'estate' && syd.period === 'afternoon' && syd.sun.sunset > 19.8, `Sydney a dicembre alle 18: estate, ancora pomeriggio (tramonto ${hhmm(syd.sun.sunset)})`);
const sydJun = scene('Australia/Sydney', new Date(Date.UTC(2026, 5, 21, 7))); // le 17 a Sydney
ok(sydJun.season === 'inverno' && sydJun.period === 'evening' && sydJun.dark, `Sydney a giugno alle 17: inverno, già sera (tramonto ${hhmm(sydJun.sun.sunset)})`);

// fascia equatoriale: giorno di 12 ore tutto l'anno, nessuna stagione fredda
const sg = resolveWhere('Asia/Singapore').place;
const sgD = sunTimes(new Date(2026, 11, 21, 12), sg);
const sgJ = sunTimes(new Date(2026, 5, 21, 12), sg);
ok(Math.abs(sgD.sunset - sgD.sunrise - 12) < 0.3 && Math.abs(sgJ.sunset - sgJ.sunrise - 12) < 0.3, `Singapore: giorno di ${(sgD.sunset - sgD.sunrise).toFixed(1)} h a dicembre e ${(sgJ.sunset - sgJ.sunrise).toFixed(1)} h a giugno`);

// poli: notte polare e sole di mezzanotte non rompono la giornata
const svalbard = resolveWhere('Arctic/Longyearbyen').place;
const pn = sunTimes(new Date(2026, 11, 21, 12), svalbard);
const pg = sunTimes(new Date(2026, 5, 21, 12), svalbard);
ok(pn.polar === 'notte' && pg.polar === 'giorno', 'Svalbard: notte polare a dicembre, sole di mezzanotte a giugno');
for (const [nome, sun] of [['notte polare', pn], ['sole di mezzanotte', pg]] as const) {
  const keys = keyframes(sun);
  let salto = 0;
  for (let h = 0; h < 24; h += 1 / 30) salto = Math.max(salto, Math.abs(atmosphereAt(h, sun).tokens.avBright - atmosphereAt((h + 1 / 30) % 24, sun).tokens.avBright));
  ok(keys.every((k, i) => i === 0 || k[0] >= keys[i - 1][0]) && salto < 0.03, `${nome}: momenti in ordine, nessun salto di luce (${salto.toFixed(3)})`);
}
ok(atmosphereAt(12, pn).tokens.dark && !atmosphereAt(12, pg).tokens.dark, 'a mezzogiorno: buio nella notte polare, luce col sole di mezzanotte');

// fusi non riconosciuti o senza luogo: ripieghi sicuri, mai un errore
const bad = resolveWhere('Pianeta/Marte', 'dispositivo', at);
ok(validZone('Pianeta/Marte') === null && bad.timeZone === null && bad.source === 'predefinito', 'fuso inesistente: riferimento predefinito con lo scarto dell’orologio');
const utc = resolveWhere('UTC', 'dispositivo', at);
ok(utc.timeZone === 'UTC' && utc.reference === 'scostamento' && Math.abs(utc.place.lon) < 0.01, 'UTC: nessun luogo, longitudine dallo scarto');
const gmt = resolveWhere('Etc/GMT-3', 'dispositivo', at);
ok(Math.abs(gmt.place.lon - 45) < 0.01 && localNow(at, gmt.place).hour === 22, 'Etc/GMT-3: tre ore avanti, sole centrato su 45° est');
ok(resolveWhere('Asia/Calcutta').reference === 'fuso' && resolveWhere('US/Eastern').place.lat > 40, 'alias storici (Asia/Calcutta, US/Eastern) riconosciuti');
const fixed = localNow(at, { name: 'x', lat: 42, lon: 30, timeZone: null, offset: 2 });
ok(fixed.hour === 21 && fixed.day === '2026-12-20', 'senza fuso: vale lo scarto fisso del dispositivo');

console.log(failures ? `\n${failures} test falliti` : '\nTutti i test superati');
process.exit(failures ? 1 : 0);
