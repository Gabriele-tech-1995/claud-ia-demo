# CLAUD-IA · Consegne per chi riprende il lavoro

Stato al 19 dicembre 2026: repository ripulito, Roots con il personaggio definitivo e le sue nuove animazioni. Questo file riassume cosa c'è, come si lavora, cosa è stato deciso e cosa resta aperto.

## 1. Cosa c'è

CLAUD-IA è l'assistente virtuale con avatar per Evergreen Life. Questo repository è il **prototipo solo frontend**: tutto è simulato, non c'è backend.

| Pagina | Percorso | Stato |
| --- | --- | --- |
| **Roots** (uliveto, banco di pietra, OLife) | `/roots/` | **Proposta scelta, l'unica.** La radice del sito rimanda qui. |

Il 19 dicembre 2026, su decisione di Gabriele, sono stati tolti il Command Center, la pagina «Come è stato fatto», le pagine di prova (aura, banco, collaudo, anteprima dell'ingresso, esempio di chat), le clip e i documenti del vecchio avatar. Restano nella storia di git.

Sito pubblicato: https://gabriele-tech-1995.github.io/claud-ia-demo/

## 2. Come è costruita Roots

- `examples/roots/`: `App.tsx`, `Scene.tsx`, `skin.css`, `assets/`, il ramo delle lingue e il saluto per orario.
- `examples/roots/entrance/`: ingresso (entrata di Claudia, accesso simulato, lingue). `walk.ts` sposta la figura durante l'entrata.
- `examples/roots/chat/`: la vista dopo l'accesso (`Chat.tsx`): saluto, casella per scrivere, lingua e account. **La chat non è ancora collegata**: CLAUD-IA risponde solo al saluto («ciao…» → «Ciao <nome>, sono l’assistente virtuale di Evergreen Life.», con il marchio al posto dell’etichetta); a ogni altro messaggio compare l'avviso «La chat non è ancora attiva». Nessuna scheda, nessuna reazione di Claudia. C'è la cronologia (solo in questa finestra). Il collegamento parte dalla proprietà `onSend(text)` di `Chat`.
- `src/`: il componente avatar (motore, controller, configurazione di Claudia in `src/config/claudia.ts`).
- Per cambiare l'aspetto si lavora in `skin.css` con selettori `.th--roots …`; `entrance/entrance.css` e `chat/chat.css` danno struttura e geometria.

## 2b. Claudia: animazioni e come usarle

Personaggio definitivo approvato il 18/12/2026 (riferimento: `docs/reference/master-definitivo.webp`). Otto animazioni, tutte approvate da Gabriele tra il 18 e il 19 dicembre, in `src/assets/clips/` (720) e `src/assets/clips/hd/` (HD):

| Clip | Uso in Roots oggi |
| --- | --- |
| `entrata` | all'apertura: si affaccia dal bordo sinistro e cammina fino al banco (si salta con «Salta» o Esc) |
| `saluto` | appena arrivata, una sola volta |
| `riposo`, `riposo2` | sempre, anche in chat: alternati senza pause, il 2 ogni tanto e mai due volte di fila |
| `ascolto`, `spiegazione`, `sorriso`, `errore` | **non usate**: pronte per la chat vera |

Decisione di Gabriele (19/12): in Roots si usano solo entrata, saluto e riposo. Tutti gli stati della conversazione restano sul riposo (`CLAUDIA_CHOREOGRAPHY` in `src/config/claudia.ts`). Il saluto non si ripete entrando in chat né all'uscita.

**Per chi sviluppa la chat.** Le altre quattro animazioni si richiamano con gli eventi, senza scegliere clip a mano:

```ts
const cues = useAvatarCues(avatar, CLAUDIA_CUE_RULES);
cues.trigger('ascolto' | 'spiegazione' | 'sorriso' | 'errore');
```

Priorità, attese e ritorno al riposo sono già gestiti (vedi README, «Eventi dell'interfaccia»). Oggi la chat non chiama nessuna animazione: Claudia resta nel riposo. Chi collega la chat sceglie quando richiamare ascolto, spiegazione, sorriso ed errore in base a ciò che si scrive, partendo da `onSend` in `examples/roots/chat/Chat.tsx`. Nessuna clip ha labiale: la bocca non simula il parlato.

**Produrre nuove clip.** Ogni gesto è UNA ripresa generata continua (mai rimontata ripetendo o invertendo fotogrammi), con primo e ultimo fotogramma sulla posa di riposo. Procedura in `docs/CLIP_SPEC.md`. Ogni generazione a pagamento va approvata da Gabriele con il costo dichiarato prima.

Concetti da conoscere prima di toccare il CSS:

- Un solo contenitore `.th`; lo stato della vista arriva come attributi `data-*` (`data-clear`, `data-open`, `data-stage`, `data-view`, …).
- Geometria della scena in variabili: `--px` (posizione orizzontale di Claudia), `--hy` (altezza del bordo del banco), `--fh` (altezza della figura), `--S` (altezza della foto).
- La foto `uliveto.jpg` è ancorata così che il bordo posteriore del banco (70,75% dell'altezza) cada su `--hy`. La stessa foto, ritagliata, passa davanti a Claudia.
- Ingresso: Claudia entra con la sua clip `entrata`; la figura (`.th-figure`) sta sempre al suo posto e durante l'entrata si sposta solo il livello interno `.rs-walk`, seguendo il tempo del video. Testi, bottiglia e lingue restano nascosti finché `data-clear='1'` (quando lei arriva al banco), poi scorrono da sinistra.
- Telefono, vista dopo l'accesso: toccando la barra dopo un messaggio la colonna si accorcia sopra la tastiera (`.cc--writing` in chat.css) e la barra resta sotto ai messaggi. In chat c'è solo Claudia (per febbraio niente altri personaggi).
- Avatar: non cambiare il **tipo** di filtro CSS sulla figura (in alcuni browser taglia la testa); si modifica solo l'intensità.
- Tastiera su iPhone: nessun codice che insegue la tastiera; i campi stanno sopra la linea stimata (altezza visibile − 255 px).

## 3. Lavorare e verificare

```bash
npm install
npm ci                              # in una sessione nuova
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
- Stessa struttura e stessi testi della prima proposta (Command Center, poi tolta), con scena diversa. Niente pianeta: banco di pietra dritto e fronde.
- Titolo con saluto in base all'ora del dispositivo (17 dicembre 2026, sostituisce «Ciao»): 05:00–11:59 «Buongiorno», 12:00–17:59 «Buon pomeriggio», 18:00–04:59 «Buonasera», adattato alle abitudini di ogni lingua (`examples/roots/greeting.ts`). Il nome CLAUD-IA nel titolo è il lettering vettoriale originale del marchio, senza simbolo (`Lettering.tsx`).
- Ingresso: entrata camminando (approvata il 18/12), poi saluto, poi riposo vivo (19/12).
- Lingue: «il ramo vivente» (17 dicembre 2026). Su computer dieci foglie vere del ramo in alto sono i pulsanti; al clic la lingua cambia subito, la foglia cade dietro Claudia e ricresce, conferma nella nuova lingua. Su telefono e tablet un'etichetta in alto a destra apre un rametto con cinque foglie per parte. Le foglie sono ritagliate da `ramo.webp` (`assets/ramo/`).
- Luce chiara e calda del mattino sul lato del testo.
- Barra della chat sotto i messaggi.
- All'uscita Claudia resta al suo posto, nel riposo.
- «Prima volta? Crea un account» di nuovo visibile, anche su computer (17 dicembre 2026). Nessun accesso ospite in Roots, nemmeno con `?ospite=1`.
- 19 dicembre 2026: tolte dalla chat risposte simulate, schede (prodotto, ordine, marketing), specialisti e voce sintetica; poi, su richiesta, rimessa la cronologia e una sola risposta al «ciao». La pagina mostra solo grafica; la chat la collega lo sviluppatore senior.
- 19 dicembre 2026 (sera): vista interna rifinita per il lancio: luce dell'uliveto secondo l'ora locale (mattina 6–11, pomeriggio 12–17, tramonto 18–20, notte 21–5; il saluto resta «Buonasera» fino alle 5; forzabile con `?ora=mattina|pomeriggio|sera|notte`; su telefono solo velo sopra la foto, niente filtri per Safari), lento avanzamento della scena verso Claudia dopo l'accesso, riflesso satinato di Claudia e della bottiglia sul banco, nome del saluto scritto a mano con sottolineatura.
- 20 dicembre 2026, approvate e online: atmosfere realistiche (`examples/roots/atmosphere/`). Sei momenti (alba, mattina, pomeriggio, tramonto, crepuscolo, notte) agganciati ad alba e tramonto veri per data e luogo di riferimento (`sun.ts`, `PLACE`, nessuna geolocalizzazione); la fotografia è riilluminata zona per zona da `tools/atmosfere.py` (cielo, monti, uliveto, banco: stessa inquadratura) e due versioni alla volta sfumano tra loro; colori di interfaccia, Claudia e oggetti in `phases.ts` → variabili CSS `--a-…` (`atmosphere.css`). Via la patina bianca su computer, marchi in negativo di sera, su telefono la pietra continua sotto il banco. Prove: `?ora=21:30` (o alba, mattina, pomeriggio, tramonto, crepuscolo, notte), `?data=2026-06-21`, `?atmosfera=prova` per il cursore delle 24 ore. Anche l'ingresso segue l'ora: di giorno resta com'era (velo chiaro), di sera passa ai colori scuri (`data-tone='scuro'`). Saluti dopo l'accesso a notte fonda, senza genere: 23–1 «Non si dorme stasera, Nome?», 1–5 «Anche tu fai le ore piccole, Nome?» (`helloAt` in `greeting.ts`). Su telefono il banco resta scoperto (piano, spigolo, fronte) e le parole stanno sotto. Di Evergreen Life manca il marchio in negativo ufficiale: di sera è reso in bianco via CSS.
- 20 dicembre 2026, IN PROVA sul ramo di lavoro (non ancora su main): rifinitura delle atmosfere. (1) Marchi dell'intestazione senza filtri, dentro una capsula uguale a quella della lingua (chiara di giorno, scura di sera): di sera CLAUD-IA usa il negativo ufficiale del committente, Evergreen Life resta nel suo verde (scelta di Gabriele dopo aver scartato chiarore sfumato e capsula chiara); il nome dentro il saluto dell'ingresso segue ancora il colore della frase (unica eccezione, da confermare con Gabriele). (2) Fotografie rifatte da `tools/atmosfere.py`: foschia a banchi e bagliore all'alba, sole più basso al tramonto, più profondità al crepuscolo, luci di case lontane la notte (`HOUSES`); lo stesso script produce `cielo.webp` (sagoma del cielo) e `nuvole.webp`. (3) Ambiente vivo in `atmosphere/Ambient.tsx` (parametri in `AMBIENT`, quantità nei token `cloud`, `fog`, `stars`, `breeze`, `birds`, `flies`): nuvole, stelle, stormi rari, lucciole, foschia, folate sui rami (`rsGust`); tutto dietro Claudia e i testi, fermo a pagina nascosta (`data-ambient`) e con movimento ridotto. (4) Stagioni in `atmosphere/season.ts`: lucciole solo da maggio ad agosto, foschia più fitta nei mesi freddi, meno uccelli d'inverno. (5) Diagnostica `?atmosfera=prova`: momenti, stagioni, «Giornata» (24 ore in 48 secondi), «stormo». (6) Telefono: il marmo sfuma verso il basso, campo di scrittura con bordo e stati più leggibili di notte. Non provato: Safari su iPhone vero.
- La dichiarazione IA è sempre visibile, senza riquadri. Su telefono, in copertina: titolo, frase di presentazione, pulsante, dichiarazione.
- Testata: logo Evergreen Life (dal sito ufficiale) | marchio CLAUD-IA (SVG «piccole dimensioni» del committente), maiuscole allineate otticamente; favicon CLAUD-IA solo su Roots. Dentro, su telefono, resta solo Evergreen Life (a destra ci sono gli strumenti).
- Si lavora per fasi, ognuna approvata da Gabriele: login e marchio (approvata 17/12), avatar e animazioni (approvate 18-19/12). Prossima: esperienza interna e chat (la chat la sviluppa il senior).
- Al movimento del mouse si muovono solo i rami d'ulivo.

Soluzioni provate e scartate: pagine editoriali con Claudia piccola, disco di pietra rotondo, parete a intonaco, versione scura «ombra dell'ulivo», ramo fotografico o disegnato per le lingue, velo bianco uniforme.

## 5. Regole fisse

- Solo frontend, tutto simulato. Nessuna credenziale o dato personale raccolto, salvato o inviato; l'accesso accetta qualsiasi valore non vuoto e la pagina dichiara di essere una demo.
- Dichiarare sempre che CLAUD-IA è un'assistente virtuale e che il personaggio è generato con IA.
- Avatar e animazioni sono approvati e congelati: non modificarli né rigenerarli senza richiesta esplicita di Gabriele.
- Non inventare informazioni commerciali, scientifiche o salutistiche, né confezioni, loghi o sedi presentati come ufficiali.
- Distinguere le ricostruzioni artistiche dalle fotografie autentiche (vedi `docs/CREDITI.md`).
- Le fotografie originali non entrano mai nel repository né nei pacchetti.
- Qualsiasi servizio esterno a pagamento o generazione di immagini e video richiede un'autorizzazione esplicita, con il costo dichiarato prima.
- Rispettare le attribuzioni obbligatorie.

## 6. Punti aperti

1. Asset ufficiali mancanti: logo Evergreen Life in vettoriale (oggi PNG dal sito ufficiale), eventuali indicazioni d'uso dei due marchi, packshot ufficiali ad alta risoluzione di OLife e degli altri prodotti. Non si inventano né si generano.
2. Idee grafiche proposte e non ancora richieste: bottiglia che viene avanti nelle risposte sui prodotti; transizione «movimento di camera» tra accesso e chat; foto di sfondo verticale dedicata al telefono; immagine della bottiglia ad alta risoluzione.
3. Confine con il backend: la chat non è collegata (`onSend` in `examples/roots/chat/Chat.tsx`). Va concordato con chi sviluppa il backend il contratto tra le due parti (accesso, conversazione, lingua, stato dell'avatar).
4. Safari su iPhone: entrata, saluto e riposo con le clip nuove vanno provati a mano su un telefono vero.
5. Le animazioni ascolto, spiegazione, sorriso ed errore non sono ancora collegate: le collega chi sviluppa la chat.
