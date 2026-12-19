# CLAUD-IA Roots — «Tutto nasce da una foglia»

L'esperienza scelta dall'azienda: uliveto nella luce del mattino, banco di pietra, ramo d'olivo, confezione OLife,
carta avorio e verde Evergreen. Pagina: `/roots/` (la radice del sito rimanda qui).

| Cartella / file | Ruolo |
| --- | --- |
| `App.tsx` | monta scena, Claudia, testata e la vista corrente (ingresso o chat) |
| `Scene.tsx` | la scenografia, nessuna logica. Claudia sta dietro il banco: la stessa fotografia, ritagliata dal bordo del banco in giù, le passa davanti |
| `entrance/` | ingresso: entrata di Claudia, saluto per orario, lingue, accesso simulato |
| `entrance/walk.ts` | lo spostamento della figura durante l'entrata, agganciato al tempo del video |
| `chat/` | la conversazione simulata e le schede (vedi `chat/README.md`): è la parte da collegare al backend |
| `LivingBranch.tsx` | il «ramo vivente»: le dieci lingue sono foglie del ramo |
| `greeting.ts`, `Lettering.tsx` | saluto in base all'ora, nome CLAUD-IA col lettering originale del marchio |
| `skin.css` | la pelle di Roots, caricata dopo `entrance/entrance.css` e `chat/chat.css` |

**Claudia in Roots.** All'apertura entra (si affaccia dal bordo sinistro, cammina fino al banco), appena arrivata
saluta con la mano una volta, poi resta nel suo riposo per sempre: due clip che si alternano senza scatti, anche
durante la chat. L'entrata si salta con «Salta l'introduzione» o con Esc: lei va subito al suo posto e saluta.
Le altre animazioni (ascolto, spiegazione, sorriso, errore) sono pronte ma non ancora usate: vedi `docs/CONSEGNE.md`.

Tutto è dimostrativo: accesso simulato (nulla viene salvato o inviato), risposte simulate, dati fittizi.
`assets/olife.webp` è la fotografia del prodotto fornita dal committente, scontornata; `assets/uliveto.jpg` e
`assets/ramo.webp` sono immagini generate con IA (ricostruzione artistica, non luoghi dell'azienda).
