/**
 * Dove e quando si trova chi guarda, senza chiederlo: tutto parte dal fuso orario IANA del dispositivo.
 * Qui, in un solo posto, si distinguono le cose che prima erano confuse:
 *   lingua            la sceglie l'utente (entrance/locales): non dice nulla del luogo
 *   fuso orario       dal dispositivo (Intl), o simulato con ?fuso=Australia/Sydney
 *   data e ora locali nel fuso, ora legale compresa (`localNow`)
 *   riferimento       la città principale del fuso (zones.ts): APPROSSIMATIVO, non è la posizione dell'utente
 *   emisfero          nord, sud o fascia equatoriale, dal riferimento
 *   ciclo solare      alba e tramonto del riferimento (sun.ts)
 *   stagione          dall'emisfero e dalla data locale (season.ts)
 * Nessun permesso di geolocalizzazione, nessun servizio esterno, nessun dato meteo.
 */
import { PLACE, zoneOffsetAt, type Place } from './sun';
import { zoneReference } from './zones';

export type Hemisphere = 'nord' | 'sud' | 'equatoriale';

export interface Where {
  /** fuso IANA in uso, o null se il dispositivo non ne dà uno riconosciuto */
  timeZone: string | null;
  /** da dove viene il fuso */
  source: 'dispositivo' | 'simulato' | 'predefinito';
  /** come è stato stimato il riferimento geografico */
  reference: 'fuso' | 'continente' | 'scostamento' | 'predefinito';
  /** il riferimento usato per il sole (approssimativo) */
  place: Place;
  hemisphere: Hemisphere;
}

/** Sotto questa latitudine (gradi, nord o sud) le stagioni di inverno ed estate non hanno senso. */
export const EQUATORIAL_LAT = 10;

/** Il fuso del dispositivo, se il browser lo dà ed è valido. */
export function deviceZone(): string | null {
  try {
    return validZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
  } catch {
    return null;
  }
}

/** Il fuso se il browser lo riconosce, altrimenti null. */
export function validZone(zone: string | null | undefined): string | null {
  if (!zone) return null;
  try {
    new Intl.DateTimeFormat('en', { timeZone: zone }).format(0);
    return zone;
  } catch {
    return null;
  }
}

// fusi validi ma senza città nel database (fusi nuovi, nomi insoliti): latitudine tipica della regione
const REGION_LAT: Record<string, number> = { Europe: 48, Africa: 5, America: 35, Asia: 30, Australia: -30, Pacific: -15, Atlantic: 35, Indian: -10, Antarctica: -75, Arctic: 78 };
const SOUTH_AMERICA = /Argentina|Buenos_Aires|Sao_Paulo|Santiago|Montevideo|Asuncion|Punta_Arenas|Lima|La_Paz/;

const hemisphereOf = (lat: number): Hemisphere => (Math.abs(lat) < EQUATORIAL_LAT ? 'equatoriale' : lat > 0 ? 'nord' : 'sud');

/** Il contesto geografico per un fuso (null = quello del dispositivo non è disponibile). */
export function resolveWhere(zone: string | null, source: Where['source'] = 'dispositivo', at: Date = new Date()): Where {
  const tz = validZone(zone);
  if (tz) {
    const ref = zoneReference(tz);
    if (ref) return { timeZone: tz, source, reference: 'fuso', place: { name: tz, lat: ref[0], lon: ref[1], timeZone: tz }, hemisphere: hemisphereOf(ref[0]) };
    // valido ma senza luogo (UTC, Etc/GMT+5, un fuso nuovo): longitudine dallo scarto, latitudine dalla regione
    const offset = zoneOffsetAt(at, tz);
    const region = tz.split('/')[0];
    const lat = SOUTH_AMERICA.test(tz) ? -30 : (REGION_LAT[region] ?? PLACE.lat);
    return { timeZone: tz, source, reference: region in REGION_LAT ? 'continente' : 'scostamento', place: { name: tz, lat, lon: offset * 15, timeZone: tz }, hemisphere: hemisphereOf(lat) };
  }
  // nessun fuso riconosciuto: l'ora del dispositivo vale comunque (scarto fisso), il resto dal riferimento predefinito
  const offset = -at.getTimezoneOffset() / 60;
  return {
    timeZone: null,
    source: 'predefinito',
    reference: 'predefinito',
    place: { name: 'predefinito', lat: PLACE.lat, lon: offset * 15, timeZone: null, offset },
    hemisphere: hemisphereOf(PLACE.lat),
  };
}

export interface LocalTime {
  /** il giorno locale (conta solo anno, mese, giorno; ore 12 per non scivolare sul giorno prima) */
  date: Date;
  /** ora di orologio locale con decimali */
  hour: number;
  /** scarto dal tempo universale in ore, in quell'istante */
  offset: number;
  /** chiave del giorno, AAAA-MM-GG */
  day: string;
}

/** Data e ora locali nel fuso del riferimento, in un certo istante. Il cambio di data e l'ora legale vengono da qui. */
export function localNow(instant: Date, place: Place): LocalTime {
  let offset = place.offset ?? 0;
  if (place.timeZone) {
    try {
      offset = zoneOffsetAt(instant, place.timeZone);
    } catch {
      /* resta lo scarto fisso */
    }
  }
  const t = new Date(instant.getTime() + offset * 3_600_000);
  const y = t.getUTCFullYear();
  const m = t.getUTCMonth();
  const d = t.getUTCDate();
  const hour = t.getUTCHours() + t.getUTCMinutes() / 60 + t.getUTCSeconds() / 3600;
  return { date: new Date(y, m, d, 12), hour, offset, day: `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}` };
}

/** Le città della diagnostica e dei collaudi. */
export const TEST_ZONES: ReadonlyArray<readonly [string, string]> = [
  ['Roma', 'Europe/Rome'],
  ['Londra', 'Europe/London'],
  ['New York', 'America/New_York'],
  ['Los Angeles', 'America/Los_Angeles'],
  ['Tokyo', 'Asia/Tokyo'],
  ['Sydney', 'Australia/Sydney'],
  ['Buenos Aires', 'America/Argentina/Buenos_Aires'],
  ['Singapore', 'Asia/Singapore'],
];
