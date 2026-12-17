# CLAUD-IA Roots — «Tutto nasce da una foglia»

Seconda proposta. È la **stessa esperienza della proposta approvata** (Command Center): stesso ingresso, stessi
testi nelle dieci lingue, stessa copertina su telefono, stessa conversazione, gli **stessi componenti**
(`../command-center/`). Cambiano solo l'ambiente e la pelle. Pagina: `/roots/`.

| Command Center | Roots |
| --- | --- |
| spazio e alba vista dall'orbita | uliveto nella luce del mattino |
| pianeta, dietro la cui curva sorge Claudia | nessun mondo: un banco di pietra dritto, quello della fotografia |
| foglia di luce | ramo d'olivo |
| stelle | foglie e pulviscolo nell'aria |
| rete delle lingue sul pianeta | una riga di dieci punti incisa sul fronte della pietra |
| vetro scuro e luce verde | carta avorio e verde Evergreen |
| — | confezione di OLife sul banco, fronde d'olivo sfocate in primo piano |

- `App.tsx` — come quello del Command Center, con `Scene` al posto dell'ambiente spaziale.
- `Scene.tsx` — la scenografia (usa le stesse quote: `--px`, `--hy`, `--k`). Claudia sta dietro il banco: la
  stessa fotografia, ritagliata dal bordo del banco in giù, le passa davanti.
- `skin.css` — caricato dopo `entrance.css` e `orbit.css`: ridefinisce solo materia e colori.

Tutto è dimostrativo, come nella prima proposta: accesso simulato (nulla viene salvato o inviato), risposte
simulate, dati fittizi. `assets/olife.webp` è la fotografia del prodotto fornita dal committente, scontornata;
`assets/uliveto.jpg` e `assets/ramo.webp` sono immagini generate con IA (ricostruzione artistica, non luoghi
dell'azienda). L'avatar e le sue animazioni sono quelli approvati.
