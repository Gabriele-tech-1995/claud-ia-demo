/**
 * Alba e tramonto per una data e un riferimento geografico, senza chiedere la posizione a nessuno.
 * Il riferimento arriva da `where.ts` (fuso orario del dispositivo → città principale del fuso): è approssimativo
 * e serve solo alla luce della scena. Formule NOAA semplificate: un paio di minuti di precisione.
 * Oltre i circoli polari il sole può non sorgere o non tramontare: `polar` lo dice e le ore restano sensate.
 */
export interface Place {
  /** solo descrittivo (il fuso, o «predefinito») */
  name: string;
  lat: number;
  lon: number;
  /** fuso IANA che dà l'ora legale; null = fuso non riconosciuto, vale `offset` */
  timeZone: string | null;
  /** scarto fisso dal tempo universale in ore, quando il fuso non è riconosciuto */
  offset?: number;
}

/** Riferimento predefinito (Italia centrale, la casa dell'uliveto): vale se il dispositivo non dice dove si trova. */
export const PLACE: Place = { name: 'Italia centrale', lat: 42.4, lon: 12.9, timeZone: 'Europe/Rome' };

export interface SunTimes {
  /** ore di orologio locali, con decimali (7.5 = 07:30) */
  sunrise: number;
  sunset: number;
  noon: number;
  /** 'giorno' = sole di mezzanotte, 'notte' = notte polare; assente nei giorni normali */
  polar?: 'giorno' | 'notte';
  /** nella notte polare: c'è almeno il chiarore del crepuscolo civile intorno a mezzogiorno */
  twilight?: boolean;
}

const RAD = Math.PI / 180;
const formatters = new Map<string, Intl.DateTimeFormat>();

/** Scarto dal tempo universale (ore) del fuso in un certo istante, ora legale compresa. */
export function zoneOffsetAt(instant: Date, timeZone: string): number {
  let f = formatters.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-GB', { timeZone, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23' });
    formatters.set(timeZone, f);
  }
  const p: Record<string, number> = {};
  for (const part of f.formatToParts(instant)) if (part.type !== 'literal') p[part.type] = Number(part.value);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return Math.round((asUtc - Math.floor(instant.getTime() / 1000) * 1000) / 60_000) / 60;
}

function offsetOn(date: Date, place: Place): number {
  if (!place.timeZone) return place.offset ?? 0;
  try {
    // mezzogiorno locale di quel giorno, stimato: l'ora legale cambia di notte, quindi basta
    return zoneOffsetAt(new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 12)), place.timeZone);
  } catch {
    return place.offset ?? 0;
  }
}

/** Alba, mezzogiorno e tramonto del giorno `date` (conta solo anno, mese, giorno) nel riferimento `place`. */
export function sunTimes(date: Date, place: Place = PLACE): SunTimes {
  const start = Date.UTC(date.getFullYear(), 0, 0);
  const day = Math.floor((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - start) / 86_400_000);
  const g = ((2 * Math.PI) / 365) * (day - 1);
  const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const lat = place.lat * RAD;
  const hourAngle = (elev: number) => (Math.sin(elev * RAD) - Math.sin(lat) * Math.sin(decl)) / (Math.cos(lat) * Math.cos(decl));
  // vicino alla linea del cambio di data (isole Chatham, Tonga, Samoa, Kiribati) longitudine e fuso stanno ai due
  // lati della linea: il mezzogiorno va riportato dentro la giornata, altrimenti lì era notte a metà giornata
  const noon = ((((720 - 4 * place.lon - eq) / 60 + offsetOn(date, place)) % 24) + 24) % 24;
  const cosH = hourAngle(-0.833);
  if (cosH > 1) {
    // notte polare: il sole non sorge. «Tramonto» a mezzogiorno, così la sera (e il saluto) cominciano presto
    return { noon, sunrise: noon, sunset: noon, polar: 'notte', twilight: hourAngle(-6) <= 1 };
  }
  if (cosH < -1) {
    // sole di mezzanotte: non tramonta. Il saluto della sera arriva comunque, a tarda sera
    return { noon, sunrise: noon - 11.5, sunset: noon + 10.5, polar: 'giorno' };
  }
  const arc = (4 * (Math.acos(cosH) / RAD)) / 60;
  return { noon, sunrise: noon - arc, sunset: noon + arc };
}
