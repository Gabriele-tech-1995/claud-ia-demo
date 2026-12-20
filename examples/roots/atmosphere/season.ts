/**
 * La stagione del luogo (emisfero dal riferimento geografico) e quanto pesa sull'ambiente vivo:
 * le lucciole ci sono solo nella bella stagione, la foschia dell'alba è più fitta nei mesi freddi,
 * gli uccelli si vedono meno d'inverno. Alba e tramonto cambiano già con la data (vedi `sun.ts`).
 */
import { PLACE } from './sun';

export const SEASONS = ['inverno', 'primavera', 'estate', 'autunno'] as const;
export type Season = (typeof SEASONS)[number];

/** Un giorno tipico per stagione: serve alla diagnostica. */
export const SEASON_DAY: Record<Season, readonly [number, number]> = { inverno: [1, 15], primavera: [4, 20], estate: [7, 10], autunno: [10, 20] };

export function seasonOf(date: Date, lat = PLACE.lat): Season {
  const m = date.getMonth(); // 0 = gennaio
  const north: Season = m <= 1 || m === 11 ? 'inverno' : m <= 4 ? 'primavera' : m <= 7 ? 'estate' : 'autunno';
  if (lat >= 0) return north;
  return ({ inverno: 'estate', primavera: 'autunno', estate: 'inverno', autunno: 'primavera' } as const)[north];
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
  const month = (date.getMonth() + (lat >= 0 ? 0 : 6)) % 12;
  // lucciole: da metà maggio a luglio, qualcuna ancora in agosto
  const flies = month === 5 || month === 6 ? 1 : month === 4 ? 0.7 : month === 7 ? 0.4 : 0;
  return {
    flies,
    fog: { inverno: 1, primavera: 0.75, estate: 0.5, autunno: 1 }[season],
    birds: { inverno: 0.45, primavera: 1, estate: 0.9, autunno: 0.7 }[season],
    breeze: { inverno: 0.85, primavera: 1, estate: 0.8, autunno: 1.1 }[season],
  };
}
