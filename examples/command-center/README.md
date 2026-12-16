# CLAUD-IA — Command Center «In orbita»

Un solo mondo, due viste. La scena — lo spazio, il pianeta Evergreen all'alba, la foglia di luce, Claudia dietro
la curvatura del pianeta — è unica e permanente (`App.tsx` + `entrance/Environment.tsx`). Sopra ci sono:

- **l'ingresso** (`entrance/`): titolo, accesso dimostrativo, lingue. Vedi [`entrance/README.md`](entrance/README.md).
- **l'interno** (`CommandCenter.tsx` + `orbit.css`): la conversazione. Entrando non cambia nulla dietro: escono
  i campi, la scena fa un passo indietro e compare la barra per scrivere.

All'interno non ci sono pannelli, menu o domande suggerite: ogni richiesta compone una disposizione diversa di
moduli (Generative UI) in vetro scuro, tema «orbita» di `../shared-ui/blocks.css`. La scena reagisce: gli impulsi
della foglia accelerano quando Claudia pensa, e quando interviene uno specialista lei arretra e lui sorge accanto.
Controlli: voce, cronologia, nuova conversazione, lingua, account (con impostazioni ed Esci).

Su smartphone Claudia sta in alto, la conversazione sotto e la barra per scrivere in fondo, sempre sopra la
tastiera; la pagina non scorre mai (scorre solo l'area delle risposte).

Paradigma, account dimostrativi ed esempi di richieste: vedi [`../shared-ui/README.md`](../shared-ui/README.md).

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
