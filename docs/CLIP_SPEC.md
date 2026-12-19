# Specifiche delle clip di Claudia

Come produrre una nuova animazione compatibile con il player. Ogni nuova generazione a pagamento va approvata da
Gabriele con il costo dichiarato prima.

## 1. Regole che non si toccano

- **Una ripresa generata continua** per ogni gesto. Mai ricostruire un movimento ripetendo, invertendo o
  rimontando fotogrammi: si vede «a scatti» ed è stato bocciato.
- **Primo e ultimo fotogramma = posa di riposo** del personaggio definitivo
  ([`reference/master-definitivo.webp`](reference/master-definitivo.webp)): così ogni clip si raccorda con tutte le
  altre. Fa eccezione l'entrata, che finisce sulla posa di riposo ma non parte da lì.
- **Personaggio invariato:** volto, tailleur verde oliva, camicia avorio con ruches, coda bassa, orecchini a cerchio
  d'oro, orologio al polso sinistro, anello solo sull'anulare sinistro, tatuaggio solo sul dorso dell'anulare destro,
  nessuna spilla. Se il modello inventa anelli o segni, la clip si ripara o si scarta.
- **Niente labiale:** la bocca non simula il parlato. Labbra chiuse o quasi chiuse; nei sorrisi solo i denti superiori,
  regolari, senza gengive.
- Il **saluto** si fa con la mano destra, con le dita accostate a distanza leggera e uniforme.

## 2. Generazione (metodo usato per le clip attuali)

- Kling 4.0 (testo → video) tramite Figma Weave: Standard, 1080p, 9:16, 5 s, 24 fps.
- Immagine di partenza **e** di arrivo: la posa di riposo su fondo blu uniforme (per lo scontorno).
- Prompt: descrizione del gesto nel tempo, movimenti lenti e contenuti, mani anatomiche, bocca come sopra.
- Costo indicativo: 20 crediti al secondo (100 per una clip da 5 s).

## 3. Lavorazione

```bash
# 1. scontorno chroma key → MP4 stacked-alpha (HD e standard)
python tools/scontorno.py grezza.mp4 nome_hd 1080 14
python tools/scontorno.py grezza.mp4 nome 720 14
# HAND_BOX=x0,x1,y0 limita le correzioni delle dita a un riquadro (HAND_BOX=0,0,0 le disattiva)

# 2. raccordo: primi e ultimi fotogrammi sfumati sullo stesso fotogramma di riposo
python tools/raccordo.py nome_hd.mp4 src/assets/clips/hd/riposo.mp4 src/assets/clips/hd/nome.mp4 8 --anche-inizio

# 3. verifica di compatibilità
python tools/check_clip.py src/assets/clips/hd/nome.mp4 --hd --ref src/assets/clips/hd/riposo.mp4
python tools/check_clip.py src/assets/clips/nome.mp4 --ref src/assets/clips/riposo.mp4
```

Requisiti: Python 3 con `tools/requirements.txt`, ffmpeg nel PATH.

Prima di consegnare: controllo **visivo** fotogramma per fotogramma (volto, occhi, denti, mani ingrandite) sulla
ripresa originale e su quella scontornata, su fondo chiaro e scuro. I controlli automatici non bastano.

## 4. Formato

```
MP4 · H.264 High · yuv420p · 24 fps CFR · senza audio · faststart
standard: 720×2560 (fotogramma 720×1280)   HD: 1080×3840 (fotogramma 1080×1920)
metà alta  = colore premoltiplicato (fondo nero)
metà bassa = maschera alfa in scala di grigi (bianco = opaco)
composizione: colore + fondo × (1 − alfa)
```

Schema: [`reference/stacked_layout.png`](reference/stacked_layout.png).

## 5. Aggiungerla al personaggio

Copiare i due file in `src/assets/clips/` e `src/assets/clips/hd/`, aggiungere il nome a `CLAUDIA_CLIP_NAMES` e a
`META` in `src/config/claudia.ts`, e l'import in `src/config/bundled.ts`. Per richiamarla dalla chat, aggiungere
una regola a `CLAUDIA_CUE_RULES`.
