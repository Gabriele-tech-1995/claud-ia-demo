/**
 * Modalità presentazione · «Prepara presentazione offline»: scarica tutto ciò che serve alla demo (pagine, codice,
 * caratteri, paesaggi di ogni ora, loghi, tutte le clip di Claudia per computer e telefono), mostra l'avanzamento,
 * verifica ogni file salvato e dice quando la presentazione è pronta anche senza rete. Mostra anche se la rete c'è.
 * Non promette nulla che non abbia verificato: lo stato viene sempre dal Service Worker, file per file.
 */
import { useCallback, useEffect, useState } from 'react';
import { mb } from '../offline/regole';
import { offlineNonDisponibile, preparaOffline, spazio, statoOffline, type Avanzamento, type StatoOffline } from '../offline/offline';

export function OfflinePanel() {
  const [stato, setStato] = useState<StatoOffline | null>(null);
  const [motivo, setMotivo] = useState<string | null>(() => offlineNonDisponibile());
  const [av, setAv] = useState<Avanzamento | null>(null);
  const [disco, setDisco] = useState<{ usato: number; quota: number; persistente: boolean } | null>(null);
  const [online, setOnline] = useState(() => navigator.onLine);
  const lavoro = av?.fase === 'scarico' || av?.fase === 'verifica';

  const aggiorna = useCallback(async () => {
    if (offlineNonDisponibile()) return;
    try {
      const s = await statoOffline();
      if (!s) setMotivo('il salvataggio offline si attiva qualche secondo dopo l’apertura: riprova tra poco');
      else {
        setMotivo(s.archiviazione ? null : 'archiviazione non disponibile in questo browser (es. navigazione privata)');
        setStato(s);
      }
    } catch (e) {
      setMotivo((e as Error).message);
    }
    setDisco(await spazio());
  }, []);

  useEffect(() => {
    void aggiorna();
    const id = window.setInterval(() => !lavoro && void aggiorna(), 5000);
    const on = () => setOnline(navigator.onLine);
    window.addEventListener('online', on);
    window.addEventListener('offline', on);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('online', on);
      window.removeEventListener('offline', on);
    };
  }, [aggiorna, lavoro]);

  const prepara = async () => {
    setAv({ fase: 'scarico', fatti: 0, totale: stato?.totale ?? 0, byte: 0, byteTotali: stato?.byteTotali ?? 0 });
    const fine = await preparaOffline(setAv).catch((e: Error) => ({ fase: 'errore', errore: e.message }) as Avanzamento);
    setAv(fine);
    if (fine.fase === 'fine') setStato(fine.stato);
    setDisco(await spazio());
  };

  const pronta = !!stato && stato.archiviazione && stato.presenti === stato.totale;
  let riga: string;
  if (av?.fase === 'scarico') riga = `Scarico ${av.fatti}/${av.totale} file · ${mb(av.byte)} di ${mb(av.byteTotali)}`;
  else if (av?.fase === 'verifica') riga = 'Verifico ogni file salvato…';
  else if (av?.fase === 'errore') riga = `Non riuscito: ${av.errore}`;
  else if (av?.fase === 'fine' && av.errori.length) riga = `Incompleta: ${av.stato.presenti}/${av.stato.totale} file. ${av.errori.length} non salvati (${av.errori[0]}${av.errori.length > 1 ? '…' : ''}). Riprova.`;
  else if (motivo) riga = `Offline non disponibile: ${motivo}.`;
  else if (pronta) riga = `Pronta anche senza rete: ${stato!.totale}/${stato!.totale} file verificati (${mb(stato!.byteTotali)}).`;
  else if (stato) riga = `Sul dispositivo: ${stato.presenti}/${stato.totale} file (${mb(stato.byteSalvati)} di ${mb(stato.byteTotali)}). Senza rete funzionerebbe solo in parte.`;
  else riga = 'Controllo la copia sul dispositivo…';

  return (
    <>
      <p className="pres-label">Offline · rete {online ? 'presente' : 'assente'}</p>
      <div className="pres-set">
        <button type="button" className={pronta ? undefined : 'pres-go'} onClick={prepara} disabled={lavoro || !!offlineNonDisponibile()}>
          {lavoro ? 'Preparo…' : pronta ? 'Verifica di nuovo' : 'Prepara presentazione offline'}
        </button>
      </div>
      <p className="pres-status pres-offline" role="status" data-pronta={pronta ? '1' : '0'}>
        {riga}
        {av?.fase === 'scarico' && av.byteTotali > 0 && (
          <span className="pres-bar" aria-hidden="true">
            <span style={{ width: `${Math.round((av.byte / av.byteTotali) * 100)}%` }} />
          </span>
        )}
        {disco && disco.quota > 0 && (
          <small>
            {' '}
            Spazio del sito: {mb(disco.usato)} usati di {mb(disco.quota)} concessi{disco.persistente ? ', protetti dalla pulizia automatica' : ''}.
          </small>
        )}
      </p>
    </>
  );
}
