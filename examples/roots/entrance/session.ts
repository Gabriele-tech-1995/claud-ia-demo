/**
 * Sessione DIMOSTRATIVA: semplice stato locale del frontend.
 * Email e password non vengono inviate, registrate né conservate: dall'email si ricava solo un nome di cortesia
 * e la sessione vive in memoria (si azzera ricaricando la pagina). Il contesto Cliente/IV serve a mostrare
 * le due esperienze e non rappresenta un'autorizzazione reale.
 */
import { GUEST, NAME_MAX, signIn, type Session } from '../chat/data';

export type DemoContext = 'cliente' | 'iv';

export function demoSession(email: string, context: DemoContext, name?: string): Session {
  const base = signIn(email);
  const nice = name?.trim().split(/\s+/)[0]?.slice(0, NAME_MAX);
  return { ...base, profile: context, name: nice ? nice[0].toUpperCase() + nice.slice(1) : base.name };
}
export const guestSession = (): Session => GUEST;
/** suggerisce il contesto IV per l'account dimostrativo iv@… */
export const suggestedContext = (email: string): DemoContext => (signIn(email).profile === 'iv' ? 'iv' : 'cliente');

export const INTRO_SEEN = 'claudia-entrance-seen';
const SEEN = INTRO_SEEN;
/** l'introduzione si vede una volta per scheda: non viene riproposta a ogni ritorno */
export const introSeen = () => {
  try {
    return sessionStorage.getItem(SEEN) === '1';
  } catch {
    return false;
  }
};
export const markIntroSeen = () => {
  try {
    sessionStorage.setItem(SEEN, '1');
  } catch {
    /* modalità privata: l'introduzione verrà semplicemente riproposta */
  }
};
