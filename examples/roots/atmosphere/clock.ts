/**
 * L'ora che governa atmosfera e saluto: quella del dispositivo, oppure una simulata per le prove.
 *   ?ora=21:30          un orario qualsiasi (anche solo «21»)
 *   ?ora=alba | mattina | pomeriggio | tramonto | crepuscolo | notte   (anche «sera» = tramonto)
 *   ?data=2026-06-21    un altro giorno dell'anno (cambia alba e tramonto)
 *   ?atmosfera=prova    pannello di diagnostica: ore, momenti, stagioni, giornata intera in pochi secondi
 * Niente di tutto questo tocca l'orologio del dispositivo.
 */
import { useEffect, useMemo, useState } from 'react';
import { sunTimes, type SunTimes } from './sun';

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
  return {
    alba: sun.sunrise - 0.1,
    mattina: sun.sunrise + 2,
    pomeriggio: sun.noon + 1.6,
    tramonto: sun.sunset - 0.25,
    sera: sun.sunset - 0.25,
    crepuscolo: sun.sunset + 0.55,
    notte: 23,
  };
}

function simulatedHour(sun: SunTimes): number | null {
  const raw = (param('ora') ?? '').trim().toLowerCase();
  if (!raw) return null;
  const named = namedHours(sun);
  if (raw in named) return named[raw];
  const m = /^(\d{1,2})(?:[:.](\d{1,2}))?$/.exec(raw);
  if (!m) return null;
  return Math.min(23.99, +m[1] + +(m[2] ?? 0) / 60);
}

export interface Clock {
  /** ora di orologio con decimali (21.5 = 21:30) */
  hour: number;
  sun: SunTimes;
  /** vero se l'ora è simulata */
  simulated: boolean;
  /** pannello di prova richiesto con ?atmosfera=prova */
  debug: boolean;
  /** imposta un'ora simulata (null = torna all'orologio vero) */
  simulate: (hour: number | null) => void;
  /** il giorno che decide alba, tramonto e stagione */
  date: Date;
  /** imposta un altro giorno (null = oggi) */
  setDate: (date: Date | null) => void;
}

const now = () => {
  const d = new Date();
  return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
};

export function useClock(): Clock {
  const [chosen, setDate] = useState<Date | null>(simulatedDate);
  const date = useMemo(() => chosen ?? new Date(), [chosen]);
  const sun = useMemo(() => sunTimes(date), [date]);
  const [forced, setForced] = useState<number | null>(() => simulatedHour(sun));
  const [real, setReal] = useState(now);
  useEffect(() => {
    if (forced !== null) return;
    const tick = () => setReal(now());
    tick();
    const id = window.setInterval(tick, 30_000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [forced]);
  return { hour: forced ?? real, sun, simulated: forced !== null, debug: param('atmosfera') === 'prova', simulate: setForced, date, setDate };
}
