/**
 * Sessione dimostrativa di Roots: profilo e nome di cortesia ricavati dall'email inserita.
 * Nessun dato reale: nulla viene salvato o inviato. Nella versione reale chi è l'utente lo stabilisce il backend.
 */

export type Profile = 'pubblico' | 'cliente' | 'iv';

export interface Session {
  name: string;
  profile: Profile;
  email: string;
}

/**
 * Account simulati. Nella versione reale è il backend a stabilire chi è l'utente e cosa può vedere:
 * qui l'interfaccia non offre alcun selettore di ruolo, il profilo deriva solo dall'account con cui si entra.
 *  - iv@evergreen.demo (o un indirizzo che inizia per "iv." / contiene "marco") → Incaricato di vendita
 *  - qualsiasi altro indirizzo → Cliente
 *  - "Entra come ospite" → Pubblico
 */
export const NAME_MAX = 24;
export function signIn(login: string): Session {
  const email = login.trim().toLowerCase();
  const local = email.split('@')[0] ?? '';
  if (/^iv([._\-0-9]|$)/.test(local) || local.includes('marco')) return { name: 'Marco', profile: 'iv', email };
  // il nome di cortesia resta corto: un indirizzo lunghissimo non deve allargare il saluto né il tasto del profilo
  const raw = (local.split(/[._\-\s0-9]+/)[0] ?? '').slice(0, NAME_MAX);
  const clean = raw.replace(/[^a-zà-ÿ]/g, '');
  const name = clean.length >= 2 && clean !== 'cliente' && clean !== 'demo' ? clean[0].toUpperCase() + clean.slice(1) : 'Giulia';
  return { name, profile: 'cliente', email: email || 'cliente@evergreen.demo' };
}
export const GUEST: Session = { name: '', profile: 'pubblico', email: '' };

