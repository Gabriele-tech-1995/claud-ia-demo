# CLAUD-IA · Consegne per chi riprende il lavoro

Stato al 20 dicembre 2026 (notte): Roots con il personaggio definitivo, la regia delle sette animazioni, il repertorio di frasi in 10 lingue e la modalità presentazione per l'evento. Questo file riassume cosa c'è, come si lavora, cosa è stato deciso e cosa resta aperto.

## 0. Aggiornamento del 23 dicembre 2026: nuovo volto e nuove animazioni

Claudia ha il volto e le animazioni approvati da Gabriele il 22-23/12; il 23/12 Gabriele ha scelto di sostituire con questi la demo pubblicata, per provarli (la versione del 20/12 resta nella storia di git, commit 3537bac). Dove questo capitolo contraddice i successivi, vale questo.

- **Alone spento** (23/12): la luce di contorno e l'alone intorno a Claudia sono trasparenti (`atmosphere.css`, `skin.css`); il tipo di filtro resta lo stesso.
- **Clip** (`src/assets/clips/` 720×1280 e `hd/` 1080×1920; l'HD è la stessa ripresa a 720 ingrandita con cura, non una generazione a 1080: nei movimenti veloci restano i quadretti di compressione del sorgente): `entrata` (telefono), `entrata-computer`, `saluto` (dal 24/12: 4,3 s, corpo e mano del saluto approvato il 23/12 con la testa sorridente di una ripresa nuova, giunta sul collo, denti accorciati come nell'entrata; scelta di Gabriele, sorgente in `libreria-claudia/13-saluto-sorriso-entrata/` fuori dal repository), `gesto`, `riposo` (8 s), `riposo2` (guarda di lato, torna e sorride), `ascolto` (cenno del capo), `spiegazione` (8 s). Sorgenti su fondo blu e stato delle approvazioni: cartella di progetto `DEFINITIVI-CLAUDIA-22-12/` (fuori dal repository).
- **Entrata da destra**: sbircia con la testa dal bordo destro dello schermo, esce e cammina fino al suo posto. Due riprese della stessa entrata, scelte una volta all'apertura (`examples/roots/entrance/ripresa.ts`): verticale per il telefono, orizzontale per il computer (il fotogramma la segue, fa più strada). `walk.ts` sposta la figura con le tabelle `CLAUDIA_ENTRATA` (misurate con `tools/entrata.py`): mentre sbircia, il bordo destro del fotogramma coincide col bordo destro dello schermo.
- **Sequenza all'apertura**: entrata → **gesto** (apre le mani, palmi in su) e, 0,7 s dopo l'inizio del gesto, compaiono titolo e accesso → saluto → riposo (ordine invertito il 23/12 su richiesta di Gabriele: prima presenta l'accesso, poi saluta). Un tocco, un clic o Tab prima di allora fanno comparire subito l'accesso; «Salta» ed Esc come prima; rete di sicurezza a 16 s.
- **Riposo vivo**: `riposo`, `riposo2`, `riposo`, `ascolto` (cenno), con almeno 18 s tra due sguardi e tra due cenni.
- **Riposo** (decisione di Gabriele, 23/12): si alternano solo `riposo2` (guarda di lato, torna e sorride) e `ascolto` (cenno del capo). La clip `riposo` col respiro profondo non gli piace e non è più usata a riposo: resta nel pacchetto, scaricata per ultima.
- **Marchi e lingua** (23/12): fondo avorio pieno (#f3ecdd) dietro i due marchi e dietro la sigla della lingua, a ogni ora, su computer e telefono (in fondo ad `atmosphere.css`).
- **OLife in proporzione** (23/12): bottiglia alta 0,184 volte il riquadro di Claudia (25 cm contro 180 cm, +6% di prospettiva), su computer e telefono, all'ingresso e in chat.
- **Lingue in chat su telefono** (23/12): stessa foglia con la sigla e stesso rametto dell'ingresso (`LivingBranch` dentro `Chat`, sotto i comandi in alto a destra).
- **Comandi della chat** (24/12): torna «Nuova chat» (schermata pulita, i messaggi di prima restano nella cronologia). Su telefono i comandi sono una barra in fondo alla pagina, con il nome sotto ogni tasto: Nuova chat, Cronologia, iniziale e nome di chi è entrato (profilo ed Esci); la lingua sta in alto a destra sul ramo come all'accesso; stesso fondo della casella di scrittura; si ritira mentre si scrive. Su computer restano in alto a destra, con «+» accanto alla cronologia.
- **Ramo senza olive** (24/12, richiesta dell'azienda: Evergreen Life lavora gli estratti della FOGLIA, le olive confondono): `assets/ramo.webp` e `assets/ramo/ramo-base.webp` non hanno più le nove olive; dove coprivano una foglia c'è una foglia in più (ritagli `foglia-N.webp`). Nessuna oliva in nuove immagini.
- **Eventi**: `sorriso` ed `errore` non hanno ancora una clip col volto nuovo e usano il cenno del capo; nuovo evento `gesto`. Il «Parlato» approvato è a mezzo busto (940×940) e non è montato: quando CLAUD-IA risponde si usa `spiegazione`.
- **Denti**: quando il modello fa sorridere a bocca aperta inventa denti lunghi; si accorciano dopo la generazione con `tools/denti.py` (labbro superiore abbassato di poco, seguendo i punti del viso).
- **Verifiche passate il 23/12**: `roots`, `accoglienza` (aggiornata alla nuova sequenza), `caricamento`, `uscita`, `tastiera-roots`. **Non rilanciate**: `ramo-vivente`, `globale`, `offline`, `offline-conclusivo`. Safari su iPhone: da provare a mano.

## 0b. Aggiornamento del 25 dicembre 2026: consolidamento dopo l'audit

Dopo l'audit completo (voto 73/100) Gabriele ha autorizzato una fase di consolidamento: nessun cambio a volto, clip, marchi, sequenza d'ingresso. Ogni intervento è un commit a sé, annullabile con `git revert`.

- **Rete di sicurezza dell'avatar** (`src/engine/StackedAlphaPlayer.ts`, `src/react/ClaudiaAvatar.tsx`, `src/controller/StateDirector.ts`): se il contesto grafico si perde compare la posa ferma e la tela viene nascosta, al ripristino l'animazione riprende; una clip che non avanza viene spinta dopo 1,5 s e chiusa dopo 4 s; il riposo che fallisce non riprova a raffica.
- **Offline** (`examples/roots/offline/sw.ts`): le clip in arrivo dalla rete vengono presentate al video come risposta parziale (206). Prima, alla ricarica della pagina, il video si fermava a un terzo e la scena restava vuota.
- **Ingresso** (`entrance/Entrance.tsx`, `chat/Chat.tsx`): niente spostamento della pagina all'apertura; su rete lenta si rinuncia prima all'entrata; chi accede durante il saluto non lascia più Claudia ferma.
- **Regia** (`direction/Regia.ts`): un gesto la cui clip non è ancora scaricata aspetta fino a 1,8 s (`REGIA.attesaClipMs`), poi rinuncia invece di andare a scatti.
- **Input e leggibilità**: limiti di lunghezza, menu che si chiudono cliccando fuori, domande lunghe su tre righe, «Salta» e comandi leggibili di sera e di notte.
- **Grandi schermi** (`grandeSchermo.ts`, `grande-schermo.css`): oltre 1920×1080, in orizzontale, le parti in pixel crescono con la scena (`--z`). Fino al Full HD e su smartphone l'attributo `data-grande` non c'è e nulla cambia.
- **Assetto da palco** (`?palco=1`, `presentation/palco.ts`): pomeriggio fisso qualunque ora segni il computer, pannello nascosto (P lo mostra), tasto 0 «Rifai l'entrata», tasti 1–6 animazioni, copia offline che si completa da sola. `npm run pacchetto:evento` apre già questo indirizzo. Prova: `node tests/verifica/palco.cjs` (dopo il pacchetto).
- **Riposo attivo, in prova** (`?riposo=regia`, `direction/riposoAttivo.ts`): regia comportamentale del riposo (ascolta chi scrive, sorride dopo una risposta, pause variabili, attesa lunga più calma). Di default resta il riposo approvato il 23/12. NON renderla predefinita senza l'ok di Gabriele. Per una vera base calma serve una clip nuova (`RIPOSO.base`).
- **Prove**: le serie `tastiera-roots`, `ramo-vivente`, `offline`, `offline-conclusivo` erano rimaste alle versioni del 20/12; sono state riallineate alle decisioni successive (barra che rientra mentre si scrive, cambio lingua con conferma immediata, sei animazioni, entrata di 7,8 s). Nessuna aspettativa è stata allentata senza una decisione che la giustifichi; le prove nuove sono più severe (entrata camminata anche offline).
- **In attesa di Gabriele** (non nel repository): bozze prima/dopo di alba, sera, notte, luce su Claudia e riflesso sul banco, in `/mnt/project-files/consolidamento-25-12/bozze-estetiche/` con la patch pronta (`bozza.patch`).
- **Non provato**: Safari su iPhone e Mac veri, fluidità su scheda grafica vera, proiettore.

## 0d. Aggiornamento del 26 dicembre 2026: terza e ultima fase di consolidamento

Gabriele ha chiesto di chiudere il consolidamento prima di congelare l'identità grafica. Volto, clip approvate, marchi e master restano invariati. Dopo questa fase si passa, a parte, all'architettura della conversazione reale e alla sincronizzazione del parlato.

- **Entrata più leggera** (`src/assets/clips/entrata.mp4`, `entrata-computer.mp4`): copie derivate dalla serie HD (`src/assets/clips/hd/`, non toccata) con x264 veryslow CRF 22, stessi fotogrammi, durata e 24 fps. Telefono 1,17 → 0,70 MB, computer 1,56 → 0,95 MB. I file di prima sono in `/mnt/project-files/consolidamento-3/entrata/`. I «fotogrammi senza perdita» dei DEFINITIVI sono quelli su blu prima della pulizia: la clip approvata discende dalla serie HD, quindi la copia leggera è stata ricavata da lì.
- **Sera** (`atmosphere/phases.ts`, crepuscolo): via di mezzo tra la resa di prima e la bozza (`avBright 0.86, avSat 0.86, avGain [232,223,250]`). Attenzione: a dicembre `?ora=18` è già notte; la sera si guarda con `?ora=17` oppure `?ora=18&data=2027-02-15`.
- **Contrasti e testi** (`skin.css`, in fondo): fondi verdi scuri con testo avorio di sera e di notte, sigle delle lingue piene, anello del fuoco chiaro sulle foglie. Le regole usano `.th.th--roots` perché `atmosphere.css` è caricato dopo e a pari peso vinceva. Testi secondari su telefono a 11,5-12 px; nella pagina di accesso le dichiarazioni salgono a 12 px solo da 360×700 in su (sui telefoni piccoli toglievano spazio a Claudia).
- **Coerenza tra scena e saluto** (`atmosphere/sun.ts`, `greeting.ts`, `tests/unit/coerenza.test.ts`): corretto il mezzogiorno vicino alla linea del cambio di data (isole Chatham, Tonga, Samoa, Kiribati erano notte tutto il giorno) e «buonasera» sotto l'alba d'estate (`morningStart`). Nessuna geolocalizzazione: il luogo approssimato viene dal fuso orario del dispositivo. Limiti noti, lasciati: oltre il circolo polare e dove l'alba è prima delle 2 il saluto segue l'orologio; dove il tramonto cade dopo mezzanotte (Islanda, Alaska a giugno) la scena fa un salto a mezzanotte; d'inverno al mattino presto «Buongiorno» può stare su una scena ancora notturna.
- **Accessibilità** (`entrance/Entrance.tsx`, `AuthPanel.tsx`, `chat/Chat.tsx`): durante l'entrata la colonna del modulo è `inert`; chi salta con Tab, Esc, «Salta» o un tocco e poi preme Tab trova il modulo già al suo posto (`html[data-subito]`, funzione `subito()`); «Salta» non prende il fuoco quando il modulo è comparso; errore e tasto di invio portati in vista su schermi bassi; menu con nome; voce col fuoco sempre in vista nei menu.
- **Prove**: `tests/verifica/revisioni.cjs` (25 controlli, uno per ogni difetto trovato dai revisori indipendenti) e `tests/unit/coerenza.test.ts` (51.840 momenti). `tests/unit/atmosfere.test.ts`: soglia di continuità della luce da 0,03 a 0,04 perché l'alba approvata il 25/12 dà 0,036 ogni due minuti (la prova falliva dalla seconda fase, quando le prove unitarie non erano state rilanciate).
- **Bozza non applicata**: Claudia più grande su smartphone (+8% e +15%), confronto in `/mnt/project-files/consolidamento-3/claudia-piu-grande/`. Si ottiene cambiando 462px in 450px o 439px nella regola `--hy` di `atmosphere/atmosphere.css` (riga del `data-view='inside'`). Decide Gabriele.
- **Riposo calmo (28/12, richiesta di Gabriele)** (`src/config/claudia.ts`): a riposo niente più sguardi di lato, che davano fastidio; Claudia resta nella posa e fa un solo cenno del capo ogni 22-40 secondi (`lifeMinMs`, `lifeMaxMs`). Lo sguardo di lato resta soltanto nel cambio lingua. Il tasto «Riposo» di chi presenta la riporta ferma.
- **Aperti, da non rincorrere senza una sua richiesta**: semantica degli errori del modulo (quale campo), spaziatura del testo forzata su computer, placeholder della chat a 4,3:1 di giorno, menu del profilo traslucido su telefono, testi a 10-10,5 px con telefono in orizzontale. Nessuna prova su dispositivi veri: la fa Gabriele con il protocollo.

## 0c. Aggiornamento del 26 dicembre 2026: seconda fase di consolidamento

Gabriele ha approvato le bozze estetiche del 25/12 e chiesto di chiudere i residui. Volto, clip, marchi e master restano invariati. Ogni intervento è un commit a sé.

- **Atmosfere approvate** (`atmosphere/phases.ts`, `skin.css` `.rs-reflect`, `assets/atmosfere/uliveto-alba.webp`, `tools/atmosfere.py`): alba più calda, Claudia meno «da studio» di sera e di notte, riflesso sul banco a ellisse. La notte è più chiara della bozza per sua condizione esplicita: il volto deve restare leggibile (dopo la revisione indipendente è luminoso almeno quanto prima: 112 contro 109 su computer, 95 contro 95 su telefono, su 255; la bozza lo portava a 83). NON scurire Claudia di notte sotto questi valori.
- **Accessibilità e tastiera**: zoom con le dita libero (`demo/roots/index.html`; i campi sono a 16 px, quindi iPhone non ingrandisce da solo); il fuoco va sul saluto dopo l'accesso e sul titolo dopo l'uscita; nei menu della chat le frecce scorrono le voci e il fuoco entra nel menu solo se è stato aperto da tastiera (con dito o mouse resta nella casella); la finestra delle lingue su telefono trattiene il Tab; la descrizione di Claudia segue la lingua (`useAvatarLabel`). Da telefono il tasto di invio non toglie il fuoco alla casella (prima il secondo messaggio non partiva col dito); i menu della chat scorrono se non entrano nello schermo.
- **Schermi bassi** (`skin.css`, in fondo): quando il modulo scorre (`data-scroll`), il bordo basso sfuma. La composizione su smartphone non è stata toccata.
- **Palco** (`presentation/palcoGuardie.ts`): schermo tenuto acceso (Wake Lock), puntatore nascosto dopo 3 s, tasto Indietro e tasto destro senza effetto. Attive solo con `?palco=1`. Limiti noti: su Safari per Mac il puntatore potrebbe sparire solo al movimento successivo; la guardia del tasto Indietro vale dal primo tocco o tasto in poi. Usare Chrome sul computer dell'evento.
- **Entrata, solo studio**: una copia derivata più leggera (60% del peso, qualità indistinguibile) farebbe partire l'entrata da 3 Mbit/s invece di 4. NON è montata: aspetta l'ok di Gabriele. Lo scaricamento anticipato è stato provato e scartato (peggiora).
- **Protocollo di collaudo sui dispositivi reali**: documento a parte consegnato a Gabriele (iPhone, Mac, grande schermo).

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
- `examples/roots/chat/`: la vista dopo l'accesso (`Chat.tsx`, testi in 10 lingue in `testi.ts`): saluto, frase d'invito, casella per scrivere, lingua e account. **La chat non è ancora collegata**: CLAUD-IA risponde solo al saluto («ciao», «hello», «bonjour»… → «Ciao <nome>, sono l’assistente virtuale di Evergreen Life.» nella lingua scelta); a ogni altro messaggio compare l'avviso «La chat non è ancora attiva». C'è la cronologia (solo in questa finestra). Il collegamento parte dalla proprietà `onSend(text)` di `Chat`.
- `examples/roots/personality/`: le 52 frasi d'invito dopo il saluto (`frasi.ts`) e la scelta (`scegli.ts`): dall'ora e dalla visita (prima o ritorno), stabile nella sessione, senza ripetizioni tra le visite. In memoria del browser solo un contatore di visite e gli identificativi delle ultime frasi.
- `examples/roots/direction/`: la regia di Claudia (`Regia.ts`, `useRegia.ts`), vedi 2c.
- `examples/roots/atmosphere/moments.ts`: i momenti rari del paesaggio (stormo, folata, stella cadente).
- `examples/roots/presentation/`: la modalità presentazione per l'evento (`?presentazione=1`).
- `src/`: il componente avatar (motore, controller, configurazione di Claudia in `src/config/claudia.ts`).
- Per cambiare l'aspetto si lavora in `skin.css` con selettori `.th--roots …`; `entrance/entrance.css` e `chat/chat.css` danno struttura e geometria.

## 2b. Claudia: animazioni e come usarle

Personaggio definitivo approvato il 18/12/2026 (riferimento: `docs/reference/master-definitivo.webp`). Otto animazioni, tutte approvate da Gabriele tra il 18 e il 19 dicembre, in `src/assets/clips/` (720) e `src/assets/clips/hd/` (HD):

| Clip | Uso in Roots oggi |
| --- | --- |
| `entrata` | all'apertura: si affaccia dal bordo sinistro e cammina fino al banco (si salta con «Salta» o Esc) |
| `saluto` | appena arrivata, una sola volta |
| `riposo`, `riposo2` | sempre, anche in chat: alternati senza pause, il 2 non più di una volta ogni 18 s e mai due volte di fila; il 2 è anche lo «sguardo» del cambio lingua |
| `ascolto` | mentre si scrive (accesso e chat), una volta per frase |
| `spiegazione` | quando CLAUD-IA risponde |
| `sorriso` | all'accesso se ha appena salutato, dopo il cambio lingua, al congedo |
| `errore` | con l'avviso «chat non ancora attiva», una volta per accesso |

Decisione di Gabriele (20/12, incarico notturno, supera quella del 19/12): le sette animazioni sono coordinate dalla regia (2c). Il saluto non si ripete entrando in chat né all'uscita.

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

## 2c. La regia di Claudia

```
interfaccia ─┐                       ┌─ CueDirector (src/controller): precedenza, al massimo un evento in attesa,
paesaggio ───┼─▶ Regia ─ evento ───▶ │  scadenza, ritorno al riposo
lingua ──────┘    │                  └─ AvatarController ─▶ StateDirector: riposo vivo (riposo / riposo 2)
                  └─ momenti ─▶ paesaggio (moments.ts)
```

- Precedenza: errore 90 > spiegazione 75 > ascolto 70 > sguardo 60 > saluto 50 > sorriso 40 (dal 23/12 la spiegazione parte a OGNI risposta della chat, anche per l'avviso «chat non ancora attiva», e interrompe il cenno d'ascolto) (`CLAUDIA_CUE_RULES`). Un evento interrompe solo uno meno importante; al massimo uno in attesa, che scade.
- Ritmo (`REGIA` in `Regia.ts`, un solo posto dove regolarlo): ascolto dopo 2,5 s di silenzio e non prima di 14 s dal precedente; sorriso non prima di 25 s; errore non prima di 8 s. Niente gesti a pagina nascosta o con meno movimento.
- Cambio lingua: la foglia cade, Claudia la guarda (riposo 2: si volta a destra a 0,9 s, culmine a 1,9 s, frontale a 2,9 s, `CLAUDIA_SGUARDO`), la lingua cambia al culmine, poi sorride. Computer: la foglia è portata dal vento oltre Claudia, che la segue; telefono: lei guarda il ramo in alto a destra. Rete di sicurezza: la lingua cambia comunque entro 2,7 s; se la clip manca, lei è occupata o c'è meno movimento, tutto subito.
- Momenti: un calendario per tipo (stormo ogni 70–160 s di giorno, folata 55–140 s con brezza, stella cadente 200–420 s col buio vero), pesato da ora e stagione; quando Claudia a riposo guarda di lato, a volte (35%, al massimo ogni 75 s) uno stormo o una stella compaiono da quella parte.
- Diagnostica: `window.__regia.log` nella console.
- Modalità presentazione: `?presentazione=1` (sul palco: `?palco=1`, vedi 0b). Sei animazioni (tasti 1–6, 0 rifà l'entrata), cambio lingua, stormo, folata, stella, sei atmosfere e stagioni, percorso completo, azzeramento. Tasto P nasconde il pannello.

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
tests/verifica/con-anteprima.sh node tests/verifica/globale.cjs                  # CLAUD-IA Global: 8 città, fuso del dispositivo e ?fuso=
tests/verifica/con-anteprima.sh node tests/verifica/accoglienza.cjs              # accesso durante l'entrata, movimento ridotto a pagina aperta
node tests/verifica/offline.cjs                                                  # Roots offline (avvia da sé tools/evento.mjs), ~8 min
node tests/verifica/offline-conclusivo.cjs                                       # entrata + 7 animazioni senza rete (computer e telefono), aggiornamento con scheda aperta, ~15 min
```

**CLAUD-IA Global** (`examples/roots/atmosphere/where.ts`): lingua, fuso, data locale, riferimento geografico, emisfero, sole e stagione sono separati. Il luogo è un riferimento APPROSSIMATIVO ricavato dal fuso IANA del dispositivo (`zones.ts`, generato da `tools/fusi.py` dai dati tzdata), mai una posizione reale; niente geolocalizzazione, niente servizi esterni, niente meteo. Diagnostica: `?fuso=Australia/Sydney` (o il menu nel pannello delle atmosfere).

**Roots offline** (`examples/roots/offline/`): Service Worker `sw.js` generato in build (`tools/offline-vite.ts`) con il manifesto dei soli file della demo. Pagine prima dalla rete (3,5 s al massimo), file e clip dalla cache; le clip si salvano mentre il video le scarica (un solo download), solo intere, e si servono anche a pezzi (Range → 206). Nessun altro indirizzo viene toccato o salvato (servizi futuri: `richiestaServizio()` in `offline.ts`, che senza rete fallisce con `ReteAssente`). Per l'evento: «Prepara presentazione offline» nel pannello di `?presentazione=1`; copia locale indipendente da GitHub Pages con `npm run pacchetto:evento` (cartella `dist-evento/`, istruzioni in `LEGGIMI.txt`), oppure `npm run evento`.

Versioni della cache: ogni file del manifesto ha l'impronta SHA-256 del contenuto (`h`), e la versione è l'impronta dell'insieme: un file cambiato con lo stesso nome e la stessa dimensione viene riscaricato. Ogni copia in cache porta l'intestazione `X-Roots-Impronta`; «Prepara» ricalcola le impronte e scarta le copie rovinate. All'aggiornamento si conservano la versione nuova e la precedente, così una scheda rimasta aperta sulla vecchia continua a trovare i suoi file anche senza rete.

- Una verifica alla volta: usano la stessa porta.
- Le suite complete durano circa due minuti e mezzo.
- Nelle verifiche della tastiera, il controllo «il modulo resta fermo» confronta numeri esatti: uno scarto di 0,03 px è un falso allarme noto.
- **Safari su iPhone non è coperto**: va sempre provato a mano su un telefono vero.

Prestazioni (misurate il 20 dicembre con `Emulation.setCPUThrottlingRate` e grafica software, quindi più lente di un telefono vero; da rifare su dispositivi reali):

- Il lavoro più pesante è caricare il fotogramma del video di Claudia nella texture (`texImage2D`, circa il 70% del processore su telefono). Sfocature, velo delle stagioni, ambiente, foglie e rami pesano entro il rumore della misura (±1 fotogramma al secondo).
- Correzioni: (1) il fotogramma si carica solo quando il video ne ha uno nuovo (`requestVideoFrameCallback`, ripiego a passi di 1/30 s): su schermi a 60 o 120 Hz evita da 2,5 a 5 caricamenti inutili per ogni fotogramma del video; (2) clip HD solo dove lo schermo ha i pixel per mostrarle (`prefersHdClips`, soglia 1280 pixel reali: Retina sì, portatile 1080p no): computer rallentato da 3 a 4,7 fotogrammi al secondo; (3) modalità leggera automatica sui dispositivi lenti (`examples/roots/perf.ts`: sotto 25 fotogrammi al secondo toglie l'alone ricalcolato su Claudia, tiene la correzione di colore): computer con grafica software da 5,3 a 8,2. Prove: `?qualita=leggera` o `?qualita=piena`; esito in `window.__perf`.
- Ripieghi invariati: movimento ridotto, pagina nascosta (ambiente fermo), video bloccati (immagine di riserva), tastiera.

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
- 20 dicembre 2026, notte (online dal 20 dicembre mattina, dopo l'ok di Gabriele e le rifiniture sotto): regia delle sette animazioni (2c), cambio lingua cinematografico, momenti del paesaggio (stormo nello sguardo di Claudia, folata, stella cadente), 52 frasi d'invito in 10 lingue e vista interna tradotta, la vista fa spazio al primo messaggio, luce delle stagioni (`.rs-season`), modalità presentazione `?presentazione=1`, congedo con sorriso. Punto di ripristino: tag `checkpoint-20-12-prima-della-notte` (commit 0717cca, la versione online prima della notte). Non provato: Safari su iPhone vero.
- 20 dicembre 2026, online: rifinitura delle atmosfere. (1) Marchi dell'intestazione senza filtri, dentro una capsula uguale a quella della lingua (chiara di giorno, scura di sera): di sera CLAUD-IA usa il negativo ufficiale del committente, Evergreen Life resta nel suo verde (scelta di Gabriele dopo aver scartato chiarore sfumato e capsula chiara); il nome dentro il saluto dell'ingresso segue ancora il colore della frase (unica eccezione, da confermare con Gabriele). (2) Fotografie rifatte da `tools/atmosfere.py`: foschia a banchi e bagliore all'alba, sole più basso al tramonto, più profondità al crepuscolo, luci di case lontane la notte (`HOUSES`); lo stesso script produce `cielo.webp` (sagoma del cielo) e `nuvole.webp`. (3) Ambiente vivo in `atmosphere/Ambient.tsx` (parametri in `AMBIENT`, quantità nei token `cloud`, `fog`, `stars`, `breeze`, `birds`, `flies`): nuvole, stelle, stormi rari, lucciole, foschia, folate sui rami (`rsGust`); tutto dietro Claudia e i testi, fermo a pagina nascosta (`data-ambient`) e con movimento ridotto. (4) Stagioni in `atmosphere/season.ts`: lucciole solo da maggio ad agosto, foschia più fitta nei mesi freddi, meno uccelli d'inverno. (5) Diagnostica `?atmosfera=prova`: momenti, stagioni, «Giornata» (24 ore in 48 secondi), «stormo». (6) Telefono: il marmo sfuma verso il basso, campo di scrittura con bordo e stati più leggibili di notte. Non provato: Safari su iPhone vero.
- La dichiarazione IA è sempre visibile, senza riquadri. Su telefono, in copertina: titolo, frase di presentazione, pulsante, dichiarazione.
- 20 dicembre 2026, rifiniture approvate da Gabriele prima della pubblicazione (sostituiscono la regola dei marchi del punto precedente):
  - **Marchi sempre originali** a ogni ora, stagione e atmosfera: niente negativi, niente filtri, colori e proporzioni intatti (`App.tsx`, distintivo delle risposte in `Chat.tsx`). Il contrasto lo dà solo il contenitore: vetro satinato avorio (`.rs-lockup::before`, token `plate` e `plateBlur` in `phases.ts`), quasi trasparente di giorno, più pieno al tramonto e al crepuscolo, abbastanza chiaro di notte per leggere i colori originali. Forma, misura e posizione non cambiano mai. Il nome CLAUD-IA dentro le frasi può seguire il colore del testo (non è una riproduzione del marchio).
  - Le foglie in volo (`.rs-air`) non attraversano mai il volto di Claudia: maschera ovale morbida calcolata da `--px`, `--hy`, `--fh`, `--vis` (`skin.css`).
  - Momento nello sguardo: lo stormo nasce già in volo e sfuma dalla foschia nel punto dove lei guarda al culmine dello sguardo; la stella parte 0,35 s dopo l'inizio del voltarsi (`REGIA.momentoSguardo`, `gazeFraction` in `Ambient.tsx`). Nessun nuovo movimento, stessa frequenza.
  - Cambio lingua: scena invariata, ma la scelta si vede subito (foglia o sigla evidenziata, conferma nella nuova lingua al clic). Su telefono, dentro, le lingue sono nel menu dell'account (`.acc-langs`), cambio immediato come su computer.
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
5. Quando la chat sarà collegata: `regia.risposta()` all'inizio di ogni risposta, `regia.errore()` con i messaggi d'errore veri, `regia.positivo()` per i momenti positivi (ringraziamenti). Oggi lo fa `Chat.tsx` per il saluto e per l'avviso.
6. Traduzioni delle frasi e della vista interna (ro, ru, lv, bg soprattutto): dimostrative, da far validare da madrelingua.
7. Offline su Safari (iPhone, iPad, Mac): il Service Worker risponde alle richieste parziali dei video con 206, ma è provato solo su Chromium. Va provato a mano: prima visita, seconda visita, modalità aereo e riapertura, «Prepara presentazione offline». Safari può cancellare i dati di un sito non usato per 7 giorni: preparare la copia offline il giorno prima, non una settimana prima.
