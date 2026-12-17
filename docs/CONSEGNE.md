# CLAUD-IA · Consegne per chi riprende il lavoro

Stato al 17 dicembre 2026 (fase di rifinitura finale di Roots). Questo file riassume cosa c'è, come si lavora, cosa è stato deciso e cosa resta aperto.

## 1. Cosa c'è

CLAUD-IA è l'assistente virtuale con avatar per Evergreen Life. Questo repository è il **prototipo solo frontend**: tutto è simulato, non c'è backend.

| Pagina | Percorso | Stato |
| --- | --- | --- |
| **Roots** (uliveto, banco di pietra, OLife) | `/roots/` | **Proposta scelta.** Da qui in avanti si lavora su questa. |
| Command Center (pianeta e stelle) | `/command-center/` | Prima proposta, approvata e conclusa. Non modificarla. |
| Come è stato fatto l'avatar | `/processo/` | Pagina esplicativa. |
| Prove precedenti | `/aura/`, `/banco/` | Non più in uso. |

Sito pubblicato: https://gabriele-tech-1995.github.io/claud-ia-demo/

## 2. Come è costruita Roots

Roots **riusa gli stessi componenti** del Command Center e cambia solo scena e pelle grafica.

- Componenti condivisi (in `examples/command-center/` e `examples/shared-ui/`): `Entrance`, `AuthPanel`, `LanguageHorizon`, `CommandCenter`, `useConversation`. **Ogni modifica qui tocca entrambe le pagine.**
- Solo di Roots (in `examples/roots/`): `App.tsx`, `Scene.tsx`, `skin.css`, `assets/`.
- Regola pratica: per cambiare l'aspetto di Roots si lavora in `skin.css` con selettori `.th--roots …`, così il Command Center resta identico.

Concetti da conoscere prima di toccare il CSS:

- Un solo contenitore `.th`; lo stato della vista arriva come attributi `data-*` (`data-at`, `data-clear`, `data-open`, `data-stage`, `data-view`, …).
- Geometria della scena in variabili: `--px` (posizione orizzontale di Claudia), `--hy` (altezza del bordo del banco), `--fh` (altezza della figura), `--S` (altezza della foto).
- La foto `uliveto.jpg` è ancorata così che il bordo posteriore del banco (70,75% dell'altezza) cada su `--hy`. La stessa foto, ritagliata, passa davanti a Claudia.
- Ingresso: Claudia entra con la sua clip `intro` (sbuca dal bordo sinistro e va al centro); testi, bottiglia e lingue restano nascosti finché `data-clear='1'`, poi scorrono da sinistra.
- Schede (moduli): `CommandCenter` ha la proprietà `modules`. Roots la attiva e le veste in `skin.css` (variabili `--b-*` su `.th--roots.blk-scope--light`); il Command Center resta solo voce e testo. Con le schede attive la conversazione si ferma all'inizio della risposta (dello specialista, se c'è), non in fondo.
- Avatar: non cambiare il **tipo** di filtro CSS sulla figura (in alcuni browser taglia la testa); si modifica solo l'intensità.
- Tastiera su iPhone: nessun codice che insegue la tastiera; i campi stanno sopra la linea stimata (altezza visibile − 255 px).

## 3. Lavorare e verificare

```bash
npm install
npx vite build                      # produce dist-demo
npx vite preview --port 4174        # anteprima locale
```

Verifiche automatiche (cartella `tests/verifica/`, usano Playwright con Chromium):

```bash
npx vite build
tests/verifica/con-anteprima.sh node tests/verifica/roots.cjs                    # funzioni di Roots
tests/verifica/con-anteprima.sh node tests/verifica/tastiera-roots.cjs           # stabilità con tastiera, telefono
tests/verifica/con-anteprima.sh node tests/verifica/caricamento.cjs              # al caricamento si vede solo Claudia
tests/verifica/con-anteprima.sh node tests/verifica/uscita.cjs                   # uscita dalla chat
tests/verifica/con-anteprima.sh node tests/verifica/command-center.cjs           # funzioni del Command Center
tests/verifica/con-anteprima.sh node tests/verifica/tastiera-command-center.cjs
tests/verifica/con-anteprima.sh node tests/verifica/ramo-vivente.cjs             # selettore lingue (ramo) e saluto per orario, ~9 min
```

- Una verifica alla volta: usano la stessa porta.
- Le suite complete durano circa due minuti e mezzo.
- Nelle verifiche della tastiera, il controllo «il modulo resta fermo» confronta numeri esatti: uno scarto di 0,03 px è un falso allarme noto.
- **Safari su iPhone non è coperto**: va sempre provato a mano su un telefono vero.

Pubblicazione: ogni push su `main` avvia «Pagina dimostrativa». A volte fallisce con «No artifacts named github-pages»: è transitorio, basta rilanciare l'intera esecuzione (`gh run rerun <id>`).

Ultimo esito noto: vedi il messaggio del commit più recente che tocca Roots. Le verifiche salvano le immagini in `tests/out/` (ignorata da git).

## 4. Decisioni prese (da non rimettere in discussione senza motivo)

Roots, nell'ordine in cui sono state fissate:

- Claudia e gli effetti sono al centro; niente pagine di testo sulla storia aziendale.
- Stessa struttura e stessi testi del Command Center, con scena diversa. Niente pianeta: banco di pietra dritto e fronde.
- Titolo con saluto in base all'ora del dispositivo (17 dicembre 2026, sostituisce «Ciao»): 05:00–11:59 «Buongiorno», 12:00–17:59 «Buon pomeriggio», 18:00–04:59 «Buonasera», adattato alle abitudini di ogni lingua (`examples/roots/greeting.ts`). Il nome CLAUD-IA nel titolo è il lettering vettoriale originale del marchio, senza simbolo (`Lettering.tsx`).
- Ingresso lento con la clip originale di Claudia; il passo verso il centro del banco dura 3,8 s.
- Lingue: «il ramo vivente» (17 dicembre 2026). Su computer dieci foglie vere del ramo in alto sono i pulsanti; al clic la lingua cambia subito, la foglia cade dietro Claudia e ricresce, conferma nella nuova lingua. Su telefono e tablet un'etichetta in alto a destra apre un rametto con cinque foglie per parte. Le foglie sono ritagliate da `ramo.webp` (`assets/ramo/`).
- Luce chiara e calda del mattino sul lato del testo.
- Barra della chat sotto i messaggi.
- All'uscita Claudia resta ferma e saluta.
- «Prima volta? Crea un account» di nuovo visibile, anche su computer (17 dicembre 2026). Nessun accesso ospite in Roots, nemmeno con `?ospite=1`.
- Le risposte su prodotto, ordine e marketing mostrano le schede, solo in Roots (17 dicembre 2026). La scheda prodotto usa la fotografia OLife fornita dal committente.
- La dichiarazione IA è sempre visibile, senza riquadri. Su telefono, in copertina: titolo, frase di presentazione, pulsante, dichiarazione.
- Testata: logo Evergreen Life (dal sito ufficiale) | marchio CLAUD-IA (SVG «piccole dimensioni» del committente), maiuscole allineate otticamente; favicon CLAUD-IA solo su Roots. Dentro, su telefono, resta solo Evergreen Life (a destra ci sono gli strumenti).
- Fase in corso: login e marchio (consegna «perfezionamento definitivo» del 17 dicembre 2026, in attesa di approvazione). Poi avatar (somiglianza, espressioni, gesti), poi esperienza interna, una fase alla volta con approvazione.
- Al movimento del mouse si muovono solo i rami d'ulivo.

Soluzioni provate e scartate: pagine editoriali con Claudia piccola, disco di pietra rotondo, parete a intonaco, versione scura «ombra dell'ulivo», ramo fotografico o disegnato per le lingue, velo bianco uniforme.

## 5. Regole fisse

- Solo frontend, tutto simulato. Nessuna credenziale o dato personale raccolto, salvato o inviato; l'accesso accetta qualsiasi valore non vuoto e la pagina dichiara di essere una demo.
- Dichiarare sempre che CLAUD-IA è un'assistente virtuale e che il personaggio è generato con IA.
- L'avatar è approvato: non modificarlo, non rigenerarlo, non sostituirlo; si riusano le animazioni esistenti.
- Non inventare informazioni commerciali, scientifiche o salutistiche, né confezioni, loghi o sedi presentati come ufficiali.
- Distinguere le ricostruzioni artistiche dalle fotografie autentiche (vedi `docs/CREDITI.md`).
- Le fotografie originali non entrano mai nel repository né nei pacchetti.
- Qualsiasi servizio esterno a pagamento o generazione di immagini e video richiede un'autorizzazione esplicita, con il costo dichiarato prima.
- Rispettare le attribuzioni obbligatorie.

## 6. Punti aperti

1. Asset ufficiali mancanti: logo Evergreen Life in vettoriale (oggi PNG dal sito ufficiale), eventuali indicazioni d'uso dei due marchi, packshot ufficiali ad alta risoluzione di OLife e degli altri prodotti. Non si inventano né si generano.
2. Idee grafiche proposte e non ancora richieste: bottiglia che viene avanti nelle risposte sui prodotti; transizione «movimento di camera» tra accesso e chat; foto di sfondo verticale dedicata al telefono; immagine della bottiglia ad alta risoluzione.
3. Confine con il backend: l'interfaccia oggi usa risposte simulate (`examples/shared-ui/useConversation.ts`). Va concordato con chi sviluppa il backend il contratto tra le due parti (accesso, conversazione, lingua, stato dell'avatar).
4. Sul Command Center restano il bottone «Crea un account» e la velocità d'ingresso precedente: è voluto, quella pagina è conclusa.
