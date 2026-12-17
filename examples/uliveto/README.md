# CLAUD-IA — «L'Uliveto» (seconda proposta)

Di giorno, sulla terra: Claudia accoglie in un uliveto disegnato in vettoriale. Ogni ulivo è la casa di uno
specialista virtuale (Prodotti, Ordini, Crescita): quando la domanda lo richiede, il suo albero si accende e lui
prende la parola. Su telefono la stessa scena diventa una chiamata: Claudia in primo piano, sottotitoli sotto la
casella, comandi in basso.

- `App.tsx` — scena, vista d'ingresso (`Welcome`) e conversazione (`Talk`).
- `Grove.tsx` — colline, filari, ulivi e foglie al vento, generati in modo deterministico.
- `uliveto.css` — stile; il blocco finale è la vista «in chiamata» per il telefono.

Tutto è dimostrativo: l'accesso accetta qualunque valore e non salva né invia nulla, le risposte sono simulate
(`../shared-ui/brain.ts`), i dati sono fittizi. L'avatar e le sue animazioni sono quelli approvati, invariati.
Su telefono le caselle stanno sopra la linea della tastiera (altezza visibile − 255 px), così al tocco non si
muove nulla.
