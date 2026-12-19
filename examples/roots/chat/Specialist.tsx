/** Nome di chi parla. Oggi risponde solo Claudia; gli specialisti restano nei dati per un eventuale ritorno. */
import { SPECIALISTS, type SpeakerId } from './data';

export function speakerName(who: SpeakerId) {
  return who === 'claudia' ? 'CLAUD-IA' : SPECIALISTS[who].name;
}
