/**
 * Guardie dell'assetto da palco (?palco=1): piccoli imprevisti che in sala non si possono correggere a mano.
 * Ognuna è indipendente e non fa nulla fuori dal palco; per toglierla basta non chiamarla in `usePalcoGuardie`.
 *
 *  - schermo sempre acceso: il computer non spegne lo schermo né parte il salvaschermo a metà presentazione
 *    (Wake Lock, richiesto di nuovo ogni volta che la pagina torna visibile; dove non c'è, non succede nulla);
 *  - puntatore: sparisce dopo 3 secondi fermo e ricompare appena lo si muove (sul ledwall non resta la freccia);
 *  - tasto Indietro (o il gesto sul trackpad): non fa uscire dalla demo;
 *  - menu del tasto destro e della pressione lunga: non si apre sulla scena (resta nei campi di testo).
 */
import { useEffect, useState } from 'react';

type Blocco = { release: () => Promise<void>; addEventListener: (t: 'release', f: () => void) => void };

/** stato delle guardie, per la riga di controllo nel pannello di chi presenta */
export function usePalcoGuardie(attivo: boolean): { schermoAcceso: boolean | null } {
  // null: il browser non lo prevede; false: chiesto ma non (ancora) concesso; true: attivo
  const [schermoAcceso, setSchermoAcceso] = useState<boolean | null>(null);

  useEffect(() => {
    if (!attivo) return;
    const wl = (navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<Blocco> } }).wakeLock;
    if (!wl) return;
    let vivo = true;
    let blocco: Blocco | null = null;
    let inCorso = false;
    setSchermoAcceso(false);
    const chiedi = async () => {
      if (!vivo || blocco || inCorso || document.visibilityState !== 'visible') return;
      inCorso = true;
      try {
        const b = await wl.request('screen');
        if (!vivo) return void b.release().catch(() => undefined);
        blocco = b;
        setSchermoAcceso(true);
        b.addEventListener('release', () => {
          blocco = null;
          if (vivo) setSchermoAcceso(false);
        });
      } catch {
        /* negato (batteria scarica, pagina non in primo piano): si riprova al prossimo ritorno o al primo gesto */
      } finally {
        inCorso = false;
      }
    };
    void chiedi();
    document.addEventListener('visibilitychange', chiedi);
    window.addEventListener('pointerdown', chiedi);
    window.addEventListener('keydown', chiedi);
    return () => {
      vivo = false;
      document.removeEventListener('visibilitychange', chiedi);
      window.removeEventListener('pointerdown', chiedi);
      window.removeEventListener('keydown', chiedi);
      void blocco?.release().catch(() => undefined);
    };
  }, [attivo]);

  useEffect(() => {
    if (!attivo) return;
    const el = document.documentElement;
    let t = 0;
    const mosso = () => {
      delete el.dataset.puntatore;
      window.clearTimeout(t);
      t = window.setTimeout(() => (el.dataset.puntatore = 'nascosto'), 3000);
    };
    mosso();
    window.addEventListener('mousemove', mosso);
    window.addEventListener('mousedown', mosso);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('mousemove', mosso);
      window.removeEventListener('mousedown', mosso);
      delete el.dataset.puntatore;
    };
  }, [attivo]);

  useEffect(() => {
    if (!attivo) return;
    // una voce in più nella cronologia: «Indietro» consuma quella e la pagina resta dov'è
    const resta = () => {
      try {
        window.history.pushState({ palco: 1 }, '');
      } catch {
        /* cronologia non disponibile: nessuna guardia */
      }
    };
    resta();
    window.addEventListener('popstate', resta);
    // i browser possono saltare una voce aggiunta senza un gesto di chi usa la pagina: al primo tocco o tasto se ne
    // aggiunge una «vera», che il tasto Indietro rispetta
    const primoGesto = () => {
      window.removeEventListener('pointerdown', primoGesto, true);
      window.removeEventListener('keydown', primoGesto, true);
      resta();
    };
    window.addEventListener('pointerdown', primoGesto, true);
    window.addEventListener('keydown', primoGesto, true);
    const menu = (e: MouseEvent) => {
      if (!(e.target as Element | null)?.closest?.('input, textarea')) e.preventDefault();
    };
    window.addEventListener('contextmenu', menu);
    return () => {
      window.removeEventListener('popstate', resta);
      window.removeEventListener('pointerdown', primoGesto, true);
      window.removeEventListener('keydown', primoGesto, true);
      window.removeEventListener('contextmenu', menu);
    };
  }, [attivo]);

  return { schermoAcceso };
}
