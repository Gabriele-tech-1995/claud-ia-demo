# Making of: come è stato creato CLAUD-IA (direzione A «Cinema»)

Versione illustrata: pagina «Come è stato fatto» del sito (`demo/processo/`). Prompt completi: [PROMPTS.md](PROMPTS.md). Specifiche tecniche delle clip: [CLIP_SPEC.md](CLIP_SPEC.md).

Immagini e video sono **generati con intelligenza artificiale** (Figma Weave). Il lavoro è stato svolto con l'assistenza di strumenti di intelligenza artificiale, anche per lo sviluppo del software e per le revisioni.

---

## Panoramica

| Fase | Strumento | Input | Uscita | Crediti Weave (circa) |
|---|---|---|---|---|
| 0. Brief e studio | — | brief, 4 foto (con consenso) | bibbia del personaggio | 0 |
| 1. Concept | Nano Banana 3 | 3 foto | 12 concept | 120 |
| 2. Due direzioni | Nano Banana 3 | concept scelti + foto | 6 affinamenti | 60 |
| 3. Schede | Nano Banana 3 | personaggio + foto | turnaround, espressioni, pose, costume (A); 7 tavole B | 110 |
| 4. Posa master e affaccio | Nano Banana 3 | personaggio + foto | posa su blu, affaccio | 20 |
| 5. Animazione | Kling O1 Pro (primo/ultimo fotogramma) | posa master | 10 clip da 5 s | 550 |
| 6. Tecnica | Python, OpenCV, ffmpeg, React, WebGL | clip | componente `ClaudiaAvatar` | 0 |
| 7. Revisioni, seconda tornata | Nano Banana 3 + Kling | difetti emersi | nuovo volto, nuovo affaccio, 10 clip rigenerate | 580 |
| 8. Terza tornata (prompt v2) | Kling O1 Pro | posa master | 10 clip con gesti scanditi nel tempo (2 varianti ciascuna), 4 clip nuove (parlato ×2, riposo 2, conferma); serie HD e scontorno senza aloni | 1.485 |
| **Totale** | | | | **≈ 2.915** |

Il totale è quello effettivamente consumato; la ripartizione per fase è indicativa.

## 0. Brief e studio della persona

- **Materiale di partenza:** il brief di Evergreen Life e 4 fotografie di Claudia Pesle.
  - Il consenso è stato comunicato dal committente.
  - Le foto sono state caricate **solo** su Figma Weave, come riferimento, e non sono pubblicate.
- **Tratti da preservare:**
  - sopracciglia scure, piene e arcuate (tratto chiave);
  - sorriso ampio e aperto;
  - volto ovale lungo, zigomi alti, mento definito;
  - capelli castano scuro mossi, con riga centrale.
- **Personalità:** calda e autorevole; movimenti misurati, mai iperattivi.
- **Gesti firma:**
  - la foglia d'ulivo tenuta tra pollice e indice e poi offerta;
  - il saluto con la mano dell'orologio;
  - le mani giunte a riposo.

## 1. Concept (12 stili)

- **Strumento:** Nano Banana 3 su Figma Weave, risoluzione 2K, 3 foto in input.
- **Prompt:** uguale per tutti i concept, cambia solo il blocco `STYLE`. Gli stili esplorati:
  - 3D cinematografico;
  - stop-motion;
  - 3D pittorico;
  - designer toy;
  - editoriale moda;
  - modernismo anni '50;
  - ligne claire;
  - Art Déco;
  - cel dipinta;
  - collage di carta;
  - linea continua;
  - maiolica.
- **Valutazione:** ogni concept ha ricevuto un voto e un verdetto su somiglianza, design, originalità e brand.
  - Si è partiti dal C01 (3D cinematografico) per la direzione A e dal C06 + C10 per la B.
  - Dall'Art Déco si è recuperato il ricamo di foglie dell'abito.

## 2. Due direzioni

- **Prompt di affinamento:** contengono le correzioni richieste dalla revisione: proporzioni adulte, volto più fedele, abito a portafoglio verde oliva con foglie ricamate.
- **Varianti A:**
  - abito a portafoglio;
  - versione «palco»;
  - più stilizzata.

  Scelta: A1, con dettagli presi dalle altre.

## 3. Schede del personaggio

- **Turnaround:** 5 viste + silhouette.
- **8 espressioni:** sorriso, sorriso aperto, ascolto, pensiero, sorpresa, dubbio, scuse, occhiolino.
- **8 pose:** riposo, saluto, foglia, spiegazione, pensiero, alzata di spalle, offerta, congedo.
- **Costume:** seta oliva, ricamo dorato, cerchi, orologio d'acciaio, sandali, palette.

## 4. Posa master e affaccio

È la base di tutto il sistema.

- **Formato:** 9:16, figura intera, centrata, mani giunte, sguardo in camera, bocca chiusa.
- **Sfondo:** blu pieno **#0047FF**, senza ombre. Il verde non si può usare perché l'abito è verde.
- **Revisione del volto:** si è rigenerato solo il volto, tenendo tutto il resto allineato al pixel, con le foto come riferimento.
- **Affaccio:** stessa scena; si vedono solo testa, spalla e mano che si tiene al bordo sinistro. È il primo fotogramma dell'ingresso.

## 5. Animazione

- **Modello:** Kling O1 Pro in modalità «primo e ultimo fotogramma», durata 5 s, `cfg_scale 0.5`.
- **Uscita:** 1080×1920, 24 fps, 122 fotogrammi.
- **Fotogrammi fissati:** primo = posa master e ultimo = posa master. È così che le clip si concatenano senza stacchi. Eccezioni:
  - ingresso: dall'affaccio alla posa master;
  - congedo: solo il primo fotogramma, e lei esce di scena.
- **Prompt:** descrivono solo il gesto, con tempi espliciti, per esempio «entro il primo secondo… TIENE la posa per circa tre secondi… nell'ultimo secondo torna alla posa di riposo». Contengono sempre:
  - «Static locked-off camera»;
  - «flat pure blue background stays perfectly uniform»;
  - «Her face stays exactly the same throughout».
- **Prompt negativo:** movimenti di camera, zoom, cambi di sfondo, mani deformate, dita in più, volto che cambia, sfarfallio.
- **Le clip (14 dalla terza tornata):** ingresso, saluto, riposo ×2, ascolto, conferma, riflessione, parlato ×4, incertezza, foglia, congedo.
- **Controllo qualità:** fotogramma per fotogramma. Esempio: nell'ingresso il fotogramma 41, con una sbavatura sulla mano, è stato sostituito dal 40.

## 6. Tecnica

1. **Scontorno** con `tools/a_key.py`:
   - riconosce il blu (spill = B − max(R,G));
   - calcola la trasparenza con soglie morbide;
   - toglie i riflessi blu dai bordi;
   - leggera sfocatura e contrazione della maschera.
2. **Formato «stacked alpha»:** H.264 720×2560, con il colore (premoltiplicato) nella metà alta e la trasparenza nella metà bassa. Funziona su tutti i browser, iPhone compreso, perché non serve un codec con canale alfa.
3. **Verifica** con `tools/check_clip.py`: formato, frame rate, e inizio e fine uguali alla posa master.
4. **Riproduzione:** componente React `ClaudiaAvatar`.
   - Uno shader WebGL ricompone colore e trasparenza.
   - Dissolvenze tra clip interrotte a metà.
   - Precaricamento delle clip principali, caricamento differito delle altre.
   - Immagine statica di fallback.
5. **Regia:** la chat comunica lo stato (ascolto, riflessione, parlato…) e il componente sceglie la clip. Vedi `examples/chat/avatarBridge.ts`.

## 7. Revisioni

- **Prima tornata:** revisioni separate per ruolo (character design, art direction, animazione, ingegneria), con voti e liste di difetti. Correzioni al codice: caricamento su iOS, perdita del contesto grafico, messaggi persi, sovrapposizioni.
- **Seconda tornata (≈ 580 crediti):**
  - volto della posa master ridisegnato per una maggiore somiglianza;
  - nuovo affaccio;
  - tutte le 10 clip rigenerate con prompt dai tempi più leggibili.
- **Scelta finale:** direzione A «Cinema». La B «Carta» è archiviata.

## Come rifarlo o modificarlo

1. **Nuova posa master:** Nano Banana 3, 9:16, 2K. Si parte dalla posa attuale (`docs/reference/master_rest_blue.png`) e si chiede solo la modifica, mantenendo inquadratura, posa, scala e sfondo #0047FF. Va approvata; se cambia il viso, serve anche il consenso di Claudia.
2. **Nuovo affaccio:** prompt in [PROMPTS.md](PROMPTS.md).
3. **10 clip:** Kling O1 Pro, primo/ultimo fotogramma = nuova posa master, 5 s, stessi prompt di [PROMPTS.md](PROMPTS.md).
4. **Controllo** fotogramma per fotogramma.
5. **Scontorno:**
   ```bash
   python tools/a_key.py clip.mp4 src/assets/clips/nome 720
   ```
6. **Verifica:** il comando seguente deve rispondere «COMPATIBILE».
   ```bash
   python tools/check_clip.py src/assets/clips/nome.mp4
   ```
7. **Prova e pubblicazione:** si prova con `npm run dev`, pagina «Banco di prova». Per pubblicare: `npm run build:site`, poi commit e push.

Costi indicativi: per rifare l'aspetto circa **600 crediti**; per un gesto nuovo circa **55 crediti**.
