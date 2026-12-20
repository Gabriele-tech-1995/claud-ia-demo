/**
 * La stagione del riferimento geografico (emisfero da `where.ts`) e quanto pesa sull'ambiente vivo:
 * le lucciole ci sono solo nella bella stagione, la foschia dell'alba è più fitta nei mesi freddi,
 * gli uccelli si vedono meno d'inverno. Alba e tramonto cambiano già con la data (vedi `sun.ts`).
 * Emisfero sud: stagioni invertite (dicembre a Sydney è estate). Fascia equatoriale: niente inverno né estate,
 * la stagione è «equatoriale» e l'ambiente resta neutro tutto l'anno. Stagioni meteorologiche (per mesi interi).
 */
import { EQUATORIAL_LAT } from './where';
import { PLACE } from './sun';

export const SEASONS = ['inverno', 'primavera', 'estate', 'autunno'] as const;
export type Season = (typeof SEASONS)[number] | 'equatoriale';

/** Un giorno tipico per stagione, nell'emisfero nord: serve alla diagnostica. */
export const SEASON_DAY: Record<(typeof SEASONS)[number], readonly [number, number]> = { inverno: [1, 15], primavera: [4, 20], estate: [7, 10], autunno: [10, 20] };

const FLIP = { inverno: 'estate', primavera: 'autunno', estate: 'inverno', autunno: 'primavera' } as const;

export function seasonOf(date: Date, lat = PLACE.lat): Season {
  if (Math.abs(lat) < EQUATORIAL_LAT) return 'equatoriale';
  const m = date.getMonth(); // 0 = gennaio
  const north = m <= 1 || m === 11 ? 'inverno' : m <= 4 ? 'primavera' : m <= 7 ? 'estate' : 'autunno';
  return lat >= 0 ? north : FLIP[north];
}

/** Il giorno tipico di una stagione nell'emisfero di `lat` (a sud, sei mesi dopo). */
export function seasonDay(season: (typeof SEASONS)[number], year: number, lat = PLACE.lat): Date {
  const [m, d] = SEASON_DAY[lat >= 0 ? season : FLIP[season]];
  return new Date(year, m - 1, d, 12);
}

/** Moltiplicatori dell'ambiente vivo per stagione (0–1,x). Un solo posto dove regolarli. */
export interface SeasonMood {
  flies: number;
  fog: number;
  birds: number;
  breeze: number;
}

export function seasonMood(date: Date, lat = PLACE.lat): SeasonMood {
  const season = seasonOf(date, lat);
  if (season === 'equatoriale') return { flies: 0.5, fog: 0.6, birds: 1, breeze: 0.9 };
  const month = (date.getMonth() + (lat >= 0 ? 0 : 6)) % 12;
  // lucciole: da metà maggio a luglio, qualcuna ancora in agosto (mesi dell'emisfero nord equivalenti)
  const flies = month === 5 || month === 6 ? 1 : month === 4 ? 0.7 : month === 7 ? 0.4 : 0;
  return {
    flies,
    fog: { inverno: 1, primavera: 0.75, estate: 0.5, autunno: 1 }[season],
    birds: { inverno: 0.45, primavera: 1, estate: 0.9, autunno: 0.7 }[season],
    breeze: { inverno: 0.85, primavera: 1, estate: 0.8, autunno: 1.1 }[season],
  };
}
