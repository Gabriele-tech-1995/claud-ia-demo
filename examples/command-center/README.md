# CLAUD-IA — Command Center (prototipo 1)

Concept navigabile: **accesso dimostrativo → esperienza immersiva** senza sidebar. Il personaggio animato è il componente
`<ClaudiaAvatar>` di questo pacchetto; attorno a lei l'orbita delle capacità, a destra il palcoscenico delle risposte,
in basso la barra comandi.

- **Login**: qualsiasi credenziale funziona (nessun backend). Profili demo: Pubblico, Cliente, IV (incaricato di vendita).
- **Scenario principale**: «Dov’è il mio ordine 45821?» → tracking, stato ordine, consegna stimata, ultimo aggiornamento, contatto umano, anteprima del prodotto nell'ordine.
- **Mondo prodotto**: «Cosa contiene OLife?» / «Come si usa OLife?» / «Da quali fonti…?» → scheda con ingredienti, modalità d'uso e fonti.
- **Altro**: contatto con un operatore (con riepilogo), multilingua (roadmap), domanda fuori ambito (non risponde senza fonte).
- Il profilo si cambia dal badge in alto a destra; il pulsante di uscita fa salutare il personaggio e torna al login.

## Dati
`data.ts`. Ordini, tracking, nomi e codici sono **fittizi**. Gli ingredienti di OLife sono quelli dell'etichetta secondo la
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
