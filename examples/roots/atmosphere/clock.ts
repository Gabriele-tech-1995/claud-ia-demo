/**
 * L'ora che governa atmosfera e saluto: quella locale del fuso del dispositivo, oppure una simulata per le prove.
 *   ?fuso=Australia/Sydney un altro fuso orario IANA (ora, data, sole e stagione di quel fuso)
 *   ?ora=21:30          un orario qualsiasi (anche solo «21»)
 *   ?ora=alba | mattina | pomeriggio | tramonto | crepuscolo | notte   (anche «sera» = tramonto)
 *   ?data=2026-06-21    un altro giorno dell'anno (cambia alba, tramonto e stagione)
 *   ?palco=1            assetto da palco: senza `?ora=` l'atmosfera resta sul pomeriggio (presentation/palco.ts)
 *   ?atmosfera=prova    pannello di diagnostica: fusi, ore, momenti, stagioni, giornata intera in pochi secondi
 * Niente di tutto questo tocca l'orologio del dispositivo. Il contesto geografico è in `where.ts`.
 */
import { useEffect, useMemo, useState } from 'react';
import { sunTimes, type SunTimes } from './sun';
import { deviceZone, localNow, resolveWhere, validZone, type Where } from './where';
import { PALCO, palcoAttivo } from '../presentation/palco';

const param = (name: string): string | null => {
  try {
    return new URLSearchParams(window.location.search).get(name);
  } catch {
    return null;
  }
};

function simulatedDate(): Date | null {
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(param('data') ?? '');
  return m ? new Date(+m[1], +m[2] - 1, +m[3], 12) : null;
}

/** L'ora tipica di ogni momento, per un certo giorno. */
export function namedHours(sun: SunTimes): Record<string, number> {
  const wrap = (h: number) => ((h % 24) + 24) % 24;
  return {
    alba: wrap(sun.sunrise - 0.1),
    mattina: wrap(sun.sunrise + 2),
    pomeriggio: wrap(sun.noon + 1.6),
    tramonto: wrap(sun.sunset - 0.25),
    sera: wrap(sun.sunset - 0.25),
    crepuscolo: wrap(sun.sunset + 0.55),
    notte: 23,
  };
}

function parseHour(raw: string, sun: SunTimes): number | null {
  const v = raw.trim().toLowerCase();
  if (!v) return null;
  const named = namedHours(sun);
  if (v in named) return named[v];
  const m = /^(\d{1,2})(?:[:.](\d{1,2}))?$/.exec(v);
  if (!m) return null;
  return Math.min(23.99, +m[1] + +(m[2] ?? 0) / 60);
}

/** Il fuso richiesto da ?fuso= (se valido), altrimenti null. */
export function simulatedZone(): string | null {
  return validZone(param('fuso'));
}

export interface Clock {
  /** ora di orologio locale con decimali (21.5 = 21:30) */
  hour: number;
  sun: SunTimes;
  /** vero se l'ora è simulata */
  simulated: boolean;
  /** pannello di prova richiesto con ?atmosfera=prova */
  debug: boolean;
  /** imposta un'ora simulata (null = torna all'orologio vero) */
  simulate: (hour: number | null) => void;
  /** il giorno locale che decide alba, tramonto e stagione */
  date: Date;
  /** imposta un altro giorno (null = oggi nel fuso) */
  setDate: (date: Date | null) => void;
  /** fuso, riferimento geografico, emisfero */
  where: Where;
  /** simula un altro fuso (null = quello del dispositivo) */
  setZone: (zone: string | null) => void;
  /** scarto dal tempo universale in ore, adesso */
  offset: number;
}

export function useClock(): Clock {
  const [zone, setZone] = useState<string | null>(simulatedZone);
  const where = useMemo(() => (zone ? resolveWhere(zone, 'simulato') : resolveWhere(deviceZone(), 'dispositivo')), [zone]);
  const [chosen, setDate] = useState<Date | null>(simulatedDate);
  const [local, setLocal] = useState(() => localNow(new Date(), where.place));
  // il giorno cambia a mezzanotte locale: la chiave del giorno tiene fermi i calcoli finché non cambia davvero
  const day = chosen ? chosen.toDateString() : local.day;
  const date = useMemo(() => chosen ?? local.date, [day]); // eslint-disable-line react-hooks/exhaustive-deps
  const sun = useMemo(() => sunTimes(date, where.place), [date, where]);
  // sul palco l'ora non segue l'orologio del computer: senza `?ora=` resta sul momento fissato (presentation/palco.ts)
  const [forced, setForced] = useState<number | null>(() => parseHour(param('ora') ?? (palcoAttivo() ? PALCO.ora : ''), sun));
  useEffect(() => {
    const tick = () => setLocal(localNow(new Date(), where.place));
    tick();
    const id = window.setInterval(tick, 30_000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [where]);
  return {
    hour: forced ?? local.hour,
    sun,
    simulated: forced !== null || chosen !== null || zone !== null,
    debug: param('atmosfera') === 'prova',
    simulate: setForced,
    date,
    setDate,
    where,
    setZone,
    offset: local.offset,
  };
}
