/**
 * Il saluto di CLAUD-IA in base all'ora locale del dispositivo. Tutta la logica è qui.
 *   05:00–11:59 → mattino · 12:00–17:59 → pomeriggio · 18:00–04:59 → sera
 * Per ogni lingua la formula che si usa davvero in quella fascia (in francese, per esempio, di pomeriggio si dice
 * ancora «Bonjour»; in tedesco, russo, lettone, bulgaro e rumeno «buona giornata» vale per il pomeriggio).
 * La seconda riga («sono CLAUD-IA.») resta quella del dizionario dell'ingresso.
 */
import { useEffect, useState } from 'react';
import type { Lang } from './entrance/locales';

export type Period = 'morning' | 'afternoon' | 'evening';

/** la fascia dell'ora (0–23) */
export function periodOf(hour: number): Period {
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 18) return 'afternoon';
  return 'evening';
}

export const GREETINGS: Record<Lang, Record<Period, string>> = {
  it: { morning: 'Buongiorno,', afternoon: 'Buon pomeriggio,', evening: 'Buonasera,' },
  en: { morning: 'Good morning,', afternoon: 'Good afternoon,', evening: 'Good evening,' },
  fr: { morning: 'Bonjour,', afternoon: 'Bonjour,', evening: 'Bonsoir,' },
  de: { morning: 'Guten Morgen,', afternoon: 'Guten Tag,', evening: 'Guten Abend,' },
  es: { morning: 'Buenos días,', afternoon: 'Buenas tardes,', evening: 'Buenas noches,' },
  pt: { morning: 'Bom dia,', afternoon: 'Boa tarde,', evening: 'Boa noite,' },
  ro: { morning: 'Bună dimineața,', afternoon: 'Bună ziua,', evening: 'Bună seara,' },
  ru: { morning: 'Доброе утро,', afternoon: 'Добрый день,', evening: 'Добрый вечер,' },
  lv: { morning: 'Labrīt,', afternoon: 'Labdien,', evening: 'Labvakar,' },
  bg: { morning: 'Добро утро,', afternoon: 'Добър ден,', evening: 'Добър вечер,' },
};

export const greetingFor = (lang: Lang, date: Date = new Date()) => GREETINGS[lang][periodOf(date.getHours())];

/**
 * La fascia attuale, aggiornata da sola al cambio d'ora senza ricaricare la pagina. Cambia solo il testo:
 * nient'altro viene rimontato (l'avatar continua la sua animazione).
 */
/**
 * La luce dell'uliveto ha una fascia in più del saluto: la notte. Il saluto resta «Buonasera» fino alle 5,
 * ma dopo le 21 il tramonto lascia il posto a una luce notturna calma.
 *   06–11 mattina · 12–17 pomeriggio · 18–20 tramonto · 21–05 notte
 */
export type Light = Period | 'night';
export function lightOf(hour: number): Light {
  if (hour >= 6 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 18) return 'afternoon';
  if (hour >= 18 && hour < 21) return 'evening';
  return 'night';
}

/** per provare le luci senza aspettare l'ora: ?ora=mattina | pomeriggio | sera | notte */
const FORCED: Record<string, Light> = { mattina: 'morning', pomeriggio: 'afternoon', sera: 'evening', notte: 'night' };
const forcedLight = (): Light | undefined => {
  try {
    return FORCED[new URLSearchParams(window.location.search).get('ora') ?? ''];
  } catch {
    return undefined;
  }
};

const forced = (): Period | undefined => {
  const l = forcedLight();
  return l === 'night' ? 'evening' : l;
};

export const usePeriod = (): Period => useHourly(() => forced() ?? periodOf(new Date().getHours()), !!forced());
export const useLight = (): Light => useHourly(() => forcedLight() ?? lightOf(new Date().getHours()), !!forcedLight());

function useHourly<T>(read: () => T, fixed: boolean): T {
  const [period, setPeriod] = useState<T>(read);
  useEffect(() => {
    if (fixed) return;
    const check = () => setPeriod(read());
    const id = window.setInterval(check, 20_000);
    document.addEventListener('visibilitychange', check);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', check);
    };
  }, [fixed]); // eslint-disable-line react-hooks/exhaustive-deps
  return period;
}
