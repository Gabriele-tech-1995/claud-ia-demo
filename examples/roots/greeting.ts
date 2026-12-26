/**
 * Il saluto di CLAUD-IA in base all'ora locale del dispositivo. Tutta la logica è qui.
 *   05:00–11:59 → mattino · 12:00–inizio del tramonto → pomeriggio · dal tramonto alle 04:59 → sera
 * Per ogni lingua la formula che si usa davvero in quella fascia (in francese, per esempio, di pomeriggio si dice
 * ancora «Bonjour»; in tedesco, russo, lettone, bulgaro e rumeno «buona giornata» vale per il pomeriggio).
 * La seconda riga («sono CLAUD-IA.») resta quella del dizionario dell'ingresso.
 * L'ora arriva da `atmosphere/clock.ts` (quella del dispositivo, o simulata per le prove).
 */
import type { Lang } from './entrance/locales';
import { CHAT } from './chat/testi';

export type Period = 'morning' | 'afternoon' | 'evening';

/**
 * La fascia dell'ora (anche con decimali). `evening` è l'ora da cui si dice «buonasera»: segue il sole, non
 * l'orologio. È l'inizio della fase del tramonto della scena (atmosphere/phases.ts, `sunsetPhaseStart`): d'inverno
 * a Roma verso le 16:25, d'estate verso le 20:35. Solo un limite di sicurezza per latitudini estreme (12:30–22:00).
 */
export function periodOf(hour: number, evening = 18, morning = 5): Period {
  if (hour >= morning && hour < 12) return 'morning';
  if (hour >= 12 && hour < Math.min(22, Math.max(12.5, evening))) return 'afternoon';
  return 'evening';
}

/**
 * L'ora da cui si dice «buongiorno»: le 5, oppure l'alba quando d'estate arriva prima (a Riga in giugno il cielo
 * schiarisce verso le 3:40: «buonasera» sotto l'alba stonerebbe). Segue il momento in cui la scena è più alba che
 * notte (atmosphere/phases.ts). Mai prima delle 2.
 */
export const morningStart = (sun: { sunrise: number; polar?: unknown }): number => (sun.polar ? 5 : Math.min(5, Math.max(2, sun.sunrise - 0.8)));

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
 * A notte fonda il saluto dopo l'accesso cambia tono, senza maschile né femminile:
 *   23:00–00:59 «Non si dorme stasera, Laura?» · 01:00–04:59 «Anche tu fai le ore piccole, Laura?»
 * Prima delle 23 resta il saluto della fascia. `before` va prima del nome, `after` chiude la frase.
 * Le altre lingue: chat/testi.ts (`late`, `small`).
 */
export interface Hello {
  before: string;
  after: string;
}
export function helloAt(hour: number, period: Period, lang: Lang = 'it'): Hello {
  if (hour >= 23) return CHAT[lang].late;
  if (hour < 5) return CHAT[lang].small;
  return { before: GREETINGS[lang][period].replace(/,$/, ''), after: CHAT[lang].dot };
}
