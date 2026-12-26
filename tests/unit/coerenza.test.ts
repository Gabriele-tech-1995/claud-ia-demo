/* Coerenza tra scena e saluto, in tutto il mondo e in ogni stagione (26/12).
   Per 30 fusi (emisferi, equatore, circoli polari, mezz'ore, ora legale), il 15 di ogni mese, ogni 10 minuti
   della giornata locale: il saluto non deve mai contraddire quello che si vede.
   Nessuna geolocalizzazione: tutto parte dal fuso del dispositivo. Avvio: npm run test:unit */
import { atmosphereAt, sunsetPhaseStart } from '../../examples/roots/atmosphere/phases';
import { sunTimes } from '../../examples/roots/atmosphere/sun';
import { localNow, resolveWhere } from '../../examples/roots/atmosphere/where';
import { seasonOf } from '../../examples/roots/atmosphere/season';
import { morningStart, periodOf } from '../../examples/roots/greeting';

let failures = 0;
const ok = (cond: boolean, msg: string) => {
  console.log(`${cond ? 'ok  ' : 'FAIL'} ${msg}`);
  if (!cond) failures++;
};

const ZONES = [
  'Europe/Rome', 'Europe/London', 'Europe/Riga', 'Europe/Sofia', 'Europe/Bucharest', 'Europe/Moscow', 'Europe/Lisbon', 'Europe/Madrid', 'Europe/Paris', 'Europe/Berlin',
  'Atlantic/Reykjavik', 'Europe/Helsinki', 'America/New_York', 'America/Los_Angeles', 'America/Anchorage', 'America/Sao_Paulo', 'America/Argentina/Buenos_Aires', 'America/Bogota',
  'Africa/Nairobi', 'Africa/Johannesburg', 'Asia/Dubai', 'Asia/Kolkata', 'Asia/Kathmandu', 'Asia/Singapore', 'Asia/Tokyo', 'Australia/Sydney', 'Pacific/Auckland', 'Pacific/Chatham',
  'Arctic/Longyearbyen', 'Antarctica/Troll',
];

const bad: Record<string, string[]> = { pomeriggioAlBuio: [], seraInPienoGiorno: [], mattinoAlTramonto: [], seraAllAlba: [], stagione: [] };
const hhmm = (h: number) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60) % 60).padStart(2, '0')}`;
let casi = 0;
for (const zone of ZONES) {
  for (let month = 0; month < 12; month++) {
    // mezzogiorno UTC del 15: da lì la giornata locale intera, a passi di 10 minuti
    const base = Date.UTC(2027, month, 15, 0, 0);
    for (let step = 0; step < 144; step++) {
      const instant = new Date(base + step * 600_000);
      const where = resolveWhere(zone, 'simulato', instant);
      const local = localNow(instant, where.place);
      const sun = sunTimes(local.date, where.place);
      const atm = atmosphereAt(local.hour, sun);
      const phase = atm.mix < 0.5 ? atm.from : atm.to;
      const period = periodOf(local.hour, sunsetPhaseStart(sun), morningStart(sun));
      const tag = `${zone} ${local.day} ${hhmm(local.hour)} (${phase}, ${period})`;
      // oltre i circoli polari e nei giorni con meno di 4 ore di luce il saluto segue l'orologio, non il sole: lì
      // «buon pomeriggio» al buio è quello che si dice davvero
      const estremo = !!sun.polar || sun.sunset - sun.sunrise < 4;
      casi++;
      // «buon pomeriggio» con la scena già notturna
      if (period === 'afternoon' && phase === 'notte' && !estremo) bad.pomeriggioAlBuio.push(tag);
      // «buonasera» in pieno giorno prima delle 22 (oltre, col sole di mezzanotte, si dice comunque buonasera)
      if (period === 'evening' && (phase === 'mattina' || phase === 'pomeriggio') && local.hour >= 5 && local.hour < 22 && !estremo) bad.seraInPienoGiorno.push(tag);
      // «buongiorno» mentre la scena è al tramonto o al crepuscolo (fuori dai poli)
      if (period === 'morning' && (phase === 'tramonto' || phase === 'crepuscolo') && !estremo) bad.mattinoAlTramonto.push(tag);
      // «buonasera» con l'alba o il mattino già in scena prima delle 5
      if (period === 'evening' && local.hour < 5 && (phase === 'alba' || phase === 'mattina') && !estremo) bad.seraAllAlba.push(tag);
      // stagione: a sud dell'equatore è l'opposta, vicino all'equatore non ce n'è
      const season = seasonOf(local.date, where.place.lat);
      const m = local.date.getMonth();
      const nord = m <= 1 || m === 11 ? 'inverno' : m <= 4 ? 'primavera' : m <= 7 ? 'estate' : 'autunno';
      const lat = where.place.lat;
      const attesa = Math.abs(lat) < 10 ? 'equatoriale' : lat >= 0 ? nord : ({ inverno: 'estate', primavera: 'autunno', estate: 'inverno', autunno: 'primavera' } as const)[nord];
      if (season !== attesa) bad.stagione.push(`${tag} ${season} ≠ ${attesa}`);
    }
  }
}
const mostra = (l: string[]) => (l.length ? ` · ${l.length} casi, es. ${l.slice(0, 3).join(' | ')}` : '');
ok(bad.pomeriggioAlBuio.length === 0, `mai «buon pomeriggio» con la scena notturna${mostra(bad.pomeriggioAlBuio)}`);
ok(bad.seraInPienoGiorno.length === 0, `mai «buonasera» in pieno giorno prima delle 22${mostra(bad.seraInPienoGiorno)}`);
ok(bad.mattinoAlTramonto.length === 0, `mai «buongiorno» con la scena al tramonto${mostra(bad.mattinoAlTramonto)}`);
ok(bad.seraAllAlba.length === 0, `mai «buonasera» quando in scena è già l'alba${mostra(bad.seraAllAlba)}`);
ok(bad.stagione.length === 0, `stagione giusta per emisfero e fascia equatoriale${mostra(bad.stagione)}`);
console.log(`\ncoerenza: ${casi} momenti controllati in ${ZONES.length} fusi, ${failures} falliti`);
process.exit(failures ? 1 : 0);
