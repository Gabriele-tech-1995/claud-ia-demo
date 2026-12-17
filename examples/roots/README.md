# CLAUD-IA Roots — «Tutto nasce da una foglia»

Seconda proposta, autonoma dalla prima (Command Center, che resta invariata). Racconta le origini: luce del
mattino, uliveto, pietra, carta avorio, tipografia editoriale. Pagina: `/roots/`.

## Com'è fatta

- **Claudia al centro, sempre.** Una sola fotografia (uliveto, banco in pietra): all'ingresso sta in una
  finestra ad arco accanto al titolo, all'interno si apre a tutto schermo. Claudia sta dietro il banco: la
  stessa fotografia, ritagliata dal bordo del banco in giù, le passa davanti e ne nasconde la parte inferiore.
- **Le risposte succedono intorno a lei.** La confezione di OLife arriva sul banco, lo specialista entra in
  scena (medaglione provvisorio, dichiarato «personaggio in progettazione»), i sottotitoli stanno sulla
  pietra; accanto, un pannello leggero con l'essenziale. `answers.ts` stabilisce il tipo di risposta e
  `Compose.tsx` la impagina: prodotto, ordine (un viaggio in sei tappe), percorso dell'incaricato, fonti,
  comitato scientifico e i casi in cui si passa a una persona.
- **Effetti di scena.** Raggi di luce, foglie nell'aria, profondità che segue il puntatore, la scena che
  «respira» mentre Claudia pensa e un alone quando parla. Tutto si ferma con «riduci movimento».
- **Dieci lingue** lungo una nervatura, prima e dopo l'accesso (`strings.ts`, traduzioni dimostrative).
- **Telefono.** Copertina e poi campi in alto; all'interno la scena occupa la parte alta, la casella sta
  sempre sopra la linea della tastiera (altezza visibile − 255 px) e sotto scorre il foglio della risposta,
  che si apre a tutta altezza con un tocco.

## Cosa è vero e cosa è dimostrativo

- Accesso simulato: va bene qualunque valore non vuoto; nulla viene salvato o inviato.
- Risposte simulate con regole fisse (`../shared-ui/brain.ts` + `answers.ts`); nessun motore AI.
- Ordini, volumi, livelli, persone e contatti sono fittizi e dichiarati tali in pagina.
- Ingredienti di OLife: dalla scheda pubblica Open Food Facts, da validare con l'etichetta ufficiale.
- `assets/olife.webp`: fotografia del prodotto fornita dal committente, scontornata.
- `assets/uliveto.jpg`, `assets/ramo.webp`: immagini generate con IA (ricostruzione artistica, non sono
  fotografie di luoghi aziendali).
- L'avatar e le sue animazioni sono quelli approvati, invariati.
