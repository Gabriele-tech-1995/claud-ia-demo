# Specifiche tecniche delle clip

Ogni nuova animazione deve rispettare queste specifiche per essere riprodotta dal player esistente (`StackedAlphaPlayer`) con la stessa resa, la stessa trasparenza e raccordi invisibili.

Verifica automatica:

```bash
pip install -r tools/requirements.txt
python tools/check_clip.py nuova.mp4                 # clip "da riposo a riposo"
python tools/check_clip.py nuova_intro.mp4 --end-only   # clip d'ingresso (solo l'ultimo fotogramma = posa master)
python tools/check_clip.py nuova_uscita.mp4 --start-only # clip d'uscita (solo il primo fotogramma = posa master)
```

---

## 1. File consegnato al player

| Parametro | Valore richiesto | Note |
|---|---|---|
| Contenitore | **MP4** (ISO BMFF) con `moov` all'inizio | `-movflags +faststart`: la riproduzione parte prima del download completo |
| Codec video | **H.264 / AVC**, profilo **High** (accettati Main e Baseline) | Livello ≤ 5.1. Le clip attuali sono livello 5.0 |
| Pixel format | **yuv420p**, 8 bit, range limitato (TV) | Niente 10 bit e niente 4:4:4: non sono decodificati in hardware su mobile |
| Risoluzione del file | **720 × 2560** px (standard) e **1080 × 3840** px (HD) | Due metà sovrapposte da 720 × 1280 / 1080 × 1920 (vedi §2). Ogni clip esiste in entrambe le serie: `src/assets/clips/` e `src/assets/clips/hd/` |
| Frame rate | **24 fps costanti** (CFR) | Uguale a tutte le altre clip |
| Durata | **3–6 s** (attuali: 5,04–5,08 s = 121–122 fotogrammi) | Più lunga = più memoria e più attesa prima di poter dissolvere a fine clip |
| Audio | **Nessuna traccia** (`-an`) | Il video è sempre `muted`; una traccia audio aumenta il peso e può bloccare l'autoplay |
| Qualità | `libx264 -preset slow -crf 16` | Standard circa 0,5–1,7 MB per clip, HD circa 1–3,4 MB |
| Peso indicativo | ≤ 2 MB standard, ≤ 3,5 MB HD | Le clip `eager` incidono sul tempo di avvio. La serie HD si usa solo su schermi ≥ 1024 px |
| Metadati colore | BT.709 | Non usare HDR/PQ/HLG |

Comando di riferimento (lo applica già `tools/a_key.py`):

```bash
ffmpeg -f rawvideo -pix_fmt rgb24 -s 720x2560 -r 24 -i - \
  -c:v libx264 -preset slow -crf 20 -pix_fmt yuv420p -profile:v high -movflags +faststart -an out.mp4
```

> **Android e decodificatori più vecchi.** Alcuni decodificatori hardware rifiutano altezze oltre 2304 px (limite di livello 4.x). Gli SoC moderni (2018 e successivi) supportano 2560. Se un dispositivo di destinazione non riproduce le clip, l'alternativa compatibile è 576 × 2048 (metà da 576 × 1024). In quel caso:
> - impostare `frameWidth: 576, frameHeight: 1024` nella configurazione;
> - rigenerare **tutte** le clip alla stessa dimensione, con `python tools/a_key.py in.mp4 out 576`.

## 2. Disposizione della maschera alpha ("stacked alpha")

![layout](reference/stacked_layout.png)

| Area del fotogramma | Righe | Contenuto |
|---|---|---|
| **Metà superiore** | 0 – 1279 | **Colore premoltiplicato**: RGB × alfa. Dove il personaggio non c'è, il colore è **nero puro** (0,0,0) |
| **Metà inferiore** | 1280 – 2559 | **Maschera alfa** in scala di grigi (R = G = B): 255 = opaco, 0 = trasparente. Lo shader legge il canale **R** |

Regole:

- Le due metà sono **allineate pixel per pixel**: il pixel (x, y) del colore corrisponde al pixel (x, y + 1280) della maschera.
- Il colore **deve** essere premoltiplicato (RGB ≤ alfa in ogni pixel). Il canvas WebGL compone in modalità premoltiplicata: un colore non premoltiplicato produce aloni chiari sui bordi.
- La maschera ha bordi morbidi: blur gaussiano σ 0,8 px e una leggera contrazione (*choke*) del 6 % contro l'alone blu. Capelli e dita devono restare definiti, senza buchi.
- **Sfondo:** il bordo alto e i lati devono essere completamente trasparenti, tranne quando il personaggio entra o esce di scena. Il bordo basso può essere tagliato dalla figura.
- **Despill:** nessun riflesso blu residuo sul soggetto. Il blu viene limitato a max(R, G) × 1,02 nei pixel di bordo.

## 3. Inquadratura e posa iniziale e finale

Il player passa da una clip all'altra **senza dissolvenza** quando la precedente è finita. Il raccordo è invisibile solo se:

1. **Il primo e l'ultimo fotogramma** di ogni clip sono la **posa master di riposo**, identica in tutte le clip.
   - Riferimento: [`reference/master_rest_blue.png`](reference/master_rest_blue.png), 1530 × 2720 su blu.
   - La posa: in piedi, frontale, peso centrato, mani giunte davanti alla vita (orologio al polso sinistro), sguardo in camera, sorriso leggero a bocca chiusa, capelli sulle spalle.
   - Tolleranza misurata da `check_clip.py`: differenza media ≤ 3 (su 0–255) rispetto al primo fotogramma di `idle.mp4`. Le clip attuali stanno tra 0,6 e 1,3.
2. **Inquadratura e scala identiche:** stessa posizione della testa e dei piedi, stessa altezza del personaggio, camera fissa. Niente zoom, carrellate o movimenti di camera. Il personaggio non deve uscire dal fotogramma, tranne che nelle clip d'ingresso e d'uscita.
3. **Luce e colore identici:** stessa luce morbida frontale, stessa temperatura colore, nessuna variazione di esposizione.
4. **Abbigliamento e aspetto immutati:** abito verde oliva con foglie ricamate, cintura annodata, orecchini a cerchio, orologio.

Eccezioni ammesse:

| Tipo di clip | Primo fotogramma | Ultimo fotogramma |
|---|---|---|
| Da riposo a riposo (idle, greet, listen, think, talk, uncertain, foglia, nuovi gesti) | posa master | posa master |
| Ingresso (`intro`) | affaccio dal bordo: [`reference/intro_peek_blue.png`](reference/intro_peek_blue.png) | posa master |
| Uscita (`goodbye`) | posa master | fotogramma vuoto: il personaggio è uscito di scena (poi il player azzera l’opacità) |

**Affaccio dell'intro.** Nel primo fotogramma il personaggio si sporge da un bordo verticale posto a **x = 102 px su 1080** (`PEEK_EDGE = 0.0944` della larghezza). Una nuova clip d'ingresso deve mantenere quel bordo, oppure va aggiornato `PEEK_EDGE` nell'integrazione.

**Labiale.** Nelle clip di parlato la bocca si muove in modo generico, non sincronizzato ai fonemi. Le clip devono iniziare e finire a bocca chiusa.

## 4. Produzione (pipeline usata per le clip attuali)

1. **Generazione** con un modello video image-to-video *First & Last Frame*. Per le clip attuali è stato usato Kling tramite Figma Weave.
   - Primo e ultimo fotogramma: `master_rest_blue.png`; per l'intro, primo `intro_peek_blue.png`.
   - Uscita: **1080 × 1920, 24 fps, 5 s**.
   - Prompt: descrivere solo il gesto, con «camera fissa, sfondo blu uniforme, luce invariata».
2. **Sfondo per il chroma key:** **blu piatto uniforme ≈ RGB(0, 67, 250)** (#0043FA), senza ombre né sfumature. Evitare abiti o accessori blu. Il verde non va usato: l'abito è verde.
3. **Controllo dei fotogrammi:** scartare o riparare i fotogrammi con artefatti (sbavature, mani deformate), sostituendoli con il fotogramma adiacente. Esempio: nell'intro attuale il fotogramma 41 è stato sostituito con il 40.
4. **Scontorno e codifica:**
   ```bash
   python tools/a_key.py grezza_1080x1920.mp4 src/assets/clips/nome 720      # serie standard
   python tools/a_key.py grezza_1080x1920.mp4 src/assets/clips/hd/nome 1080  # serie HD
   # → nome.mp4 (stacked alpha) + nome_poster.webp (primo fotogramma trasparente)
   ```
   Algoritmo:
   - denoise temporale leggero sul sorgente (`hqdn3d=1:1:3:3`): toglie la grana di compressione di Kling;
   - spill = B − max(R, G);
   - alfa = 1 − clamp((spill − 25) / 105);
   - despill;
   - sottrazione dello sfondo sui bordi;
   - blur σ 0,8 e choke 10 % (elimina l'alone chiaro che Kling disegna attorno ai capelli);
   - colore dei bordi semitrasparenti ricostruito dai pixel pieni vicini (niente frange verdi o blu);
   - colore × alfa;
   - ridimensionamento INTER_AREA (solo per la serie standard), impilamento della maschera, crf 16.
5. **Verifica:** `python tools/check_clip.py src/assets/clips/nome.mp4` (serie HD: aggiungere `--hd` e `--ref src/assets/clips/hd/idle.mp4`), poi controllo visivo nella pagina dimostrativa:
   - sfondi scacchiera, scuro, chiaro e verde;
   - test «Raccordi a fine clip» e «Interruzioni a metà».
6. **Registrazione:** aggiungere la voce in configurazione (`{ name, src, preload, label }`). Vedi il README, sezione «Aggiungere una nuova animazione».

## 5. Riepilogo

```
MP4 · H.264 High · yuv420p · 720×2560 (HD 1080×3840) · 24 fps CFR · 3–6 s · senza audio · faststart · crf 16
metà alta  = colore premoltiplicato 720×1280 / 1080×1920 (fondo nero)
metà bassa = maschera in scala di grigi, stessa dimensione (255 = opaco)
primo e ultimo fotogramma = posa master di riposo (Δ ≤ 3), camera e inquadratura fisse
sorgente per il chroma key: blu piatto ≈ #0043FA, 1080×1920
```
