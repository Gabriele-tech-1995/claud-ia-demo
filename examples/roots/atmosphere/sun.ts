/**
 * Alba e tramonto per una data e un luogo, senza chiedere la posizione a nessuno.
 * Il luogo è un riferimento fisso e configurabile (`PLACE`): l'uliveto «sta» lì. Chi apre la pagina da un altro
 * fuso vede il momento della giornata che corrisponde al proprio orologio (le 19 sono le 19 ovunque).
 * Formule NOAA semplificate: precisione di un paio di minuti, più che sufficiente per la luce.
 */
export interface Place {
  /** solo descrittivo */
  name: string;
  lat: number;
  lon: number;
  /** fuso del luogo (IANA): serve per l'ora legale */
  timeZone: string;
}

/** Riferimento geografico dell'uliveto: Italia centrale. Si cambia qui. */
export const PLACE: Place = { name: 'Italia centrale', lat: 42.4, lon: 12.9, timeZone: 'Europe/Rome' };

export interface SunTimes {
  /** ore di orologio del luogo, con decimali (7.5 = 07:30) */
  sunrise: number;
  sunset: number;
  noon: number;
}

const RAD = Math.PI / 180;

/** scarto dal tempo universale, in ore, del fuso `timeZone` in quel giorno */
function zoneOffsetHours(date: Date, timeZone: string): number {
  try {
    const noonUtc = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 12));
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone, hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(noonUtc);
    const num = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
    return num('hour') + num('minute') / 60 - 12;
  } catch {
    return 1;
  }
}

export function sunTimes(date: Date, place: Place = PLACE): SunTimes {
  const start = Date.UTC(date.getFullYear(), 0, 0);
  const day = Math.floor((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - start) / 86_400_000);
  const g = ((2 * Math.PI) / 365) * (day - 1);
  const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const cosH = Math.cos(90.833 * RAD) / (Math.cos(place.lat * RAD) * Math.cos(decl)) - Math.tan(place.lat * RAD) * Math.tan(decl);
  const half = Math.acos(Math.max(-1, Math.min(1, cosH))) / RAD; // mezzo arco diurno, in gradi
  const zone = zoneOffsetHours(date, place.timeZone);
  const noon = (720 - 4 * place.lon - eq) / 60 + zone;
  const arc = (4 * half) / 60;
  // ai poli il giorno o la notte non finiscono: teniamo comunque un'alba e un tramonto ragionevoli
  return { noon, sunrise: Math.max(3, Math.min(10, noon - arc)), sunset: Math.max(15, Math.min(22.5, noon + arc)) };
}
