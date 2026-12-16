# CLAUD-IA — Command Center (proposta A)

Luce, avorio, editoriale. Claudia a sinistra, in uno spazio vuoto e luminoso; a destra la conversazione e la
**composizione** che nasce da ogni richiesta, impaginata in una griglia a moduli. Quando entra uno specialista,
Claudia fa un passo di lato e la sua presenza compare accanto a lei; poi riprende la parola.

L'ingresso è «Orizzonte»: vedi [`entrance/README.md`](entrance/README.md).

Paradigma, account dimostrativi ed esempi di richieste: vedi [`../shared-ui/README.md`](../shared-ui/README.md).
Controlli presenti: voce, cronologia, nuova conversazione, lingua, account (con impostazioni ed Esci). Nessuna domanda
suggerita, nessun pulsante che simula una domanda.

## Dati
`../shared-ui/data.ts`. Ordini, tracking, nomi e codici sono **fittizi**. Gli ingredienti di OLife sono quelli dell'etichetta secondo la
scheda pubblica Open Food Facts (EAN 8032668660007) e vanno **validati** con la scheda ufficiale. Modalità d'uso, prezzi
e indicazioni salutistiche **non** sono inventati: la demo mostra dove collegare i testi ufficiali.
Il marchio è una firma tipografica con una foglia d'olivo originale: nessun logo ufficiale è riprodotto.

## Avvio
```bash
npm ci
npm run dev            # http://localhost:5174/command-center/
npm run build:demo     # build statica in dist-demo/command-center/
```
La build è statica (HTML/JS/MP4): si pubblica su qualsiasi hosting (GitHub Pages, Netlify, server aziendale) e si apre
con un normale link, anche da smartphone.
