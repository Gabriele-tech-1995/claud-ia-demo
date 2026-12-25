/**
 * Assetto da palco (?palco=1): la demo com'è, messa al riparo da ciò che sul palco non si controlla.
 *  - l'atmosfera non segue l'orologio del computer: resta sul pomeriggio (o su `?ora=…`, se indicata), anche
 *    dopo «Rifai l'entrata» e «Azzera»;
 *  - il pannello di chi presenta c'è ma parte nascosto: in sala si vede solo la scena (P lo mostra);
 *  - l'entrata di Claudia si aspetta più a lungo prima di rinunciarvi: sul palco la demo gira dalla copia
 *    locale o da quella salvata nel browser, quindi la clip arriva sempre;
 *  - il salvataggio offline si attiva subito, come in presentazione.
 * Tutto il resto (animazioni, regia, chat, lingue) è identico al sito normale, che senza il parametro non cambia.
 */
export const palcoAttivo = (): boolean => {
  try {
    return new URLSearchParams(window.location.search).get('palco') === '1';
  } catch {
    return false;
  }
};

export const PALCO = {
  /** momento della giornata fissato quando l'indirizzo non indica `ora` (vedi atmosphere/clock.ts) */
  ora: 'pomeriggio',
  /** quanto si aspetta l'entrata prima di far comparire Claudia ferma (ms) */
  attesaEntrataMs: 20000,
} as const;
