# Changelog

## 1.0.0 — 2026-12-16
Prima versione di produzione del personaggio CLAUD-IA, direzione A «Cinema».

### Componente e API
- Componente `<ClaudiaAvatar>` autonomo, con hook `useAvatarController`, `useAvatarStatus` e `useAvatarEvent`.
- Motore video `StackedAlphaPlayer`, separato dall'interfaccia. Riprende lo stesso sistema di trasparenza WebGL «stacked alpha» del prototipo.
- Controller `AvatarController` con queste funzioni:
  - `play`, `loop`, `sequence`, `stop`, `setVisible`;
  - `setState` e `setSpeaking` (regia semantica);
  - `preload`, `unload`, `addClip`.
- Eventi `clipstart`, `clipend`, `cliploop`, `error`, `ready`, `progress`, `load`, `statechange`, `visibility`, `blocked`, `firstframe`, `fallback`.

### Riproduzione
- Dissolvenze incrociate configurabili quando una clip ne interrompe un'altra a metà.
- Precaricamento `eager`, `lazy` (nei momenti di inattività) e `manual`. Le nuove animazioni si aggiungono tramite configurazione.
- Immagine statica di fallback, mostrata quando WebGL manca, quando le clip non si caricano o quando il contesto non si può ripristinare.
- Rilascio completo di video, blob URL, texture e contesto WebGL. Compatibile con StrictMode.

### Strumenti e documentazione
- Pagina dimostrativa con un comando per ogni animazione e per ogni stato, test delle transizioni e registro degli eventi.
- Specifiche delle clip (`docs/CLIP_SPEC.md`) e strumenti `tools/a_key.py` e `tools/check_clip.py`.

## 1.1.0 — 2026-12-16
- Abito del personaggio ricolorato da verde oliva a **giallo** in tutte le 10 clip e nell'immagine di fallback, senza nuove generazioni AI (`tools/recolor_dress.py`: maschera dell'abito per tinta + gradient map sulla luminosità; pieghe, riflessi e ricamo conservati).
- Le tavole di riferimento in `docs/reference/` restano quelle originali (abito verde) usate per generare le clip.

## 1.2.0 — 2026-12-16
- Nuova clip **greet** (saluto) generata con i prompt v2 ([`docs/PROMPTS_CLIP_V2.md`](docs/PROMPTS_CLIP_V2.md)): mano aperta all'altezza del viso e saluto ampio e leggibile. Pipeline: Kling First & Last Frame → `a_key.py` → `recolor_dress.py` → `check_clip.py` (Δ posa 0.81 / 1.10, COMPATIBILE).

## 2.0.0 — 2026-12-16
- **Tutte le clip rigenerate** con i prompt v2 ([`docs/PROMPTS_CLIP_V2.md`](docs/PROMPTS_CLIP_V2.md)): gesti più ampi e leggibili, 2 varianti per clip, tenuta la migliore.
- **Abito di nuovo verde oliva** (originale); `tools/recolor_dress.py` resta disponibile per altri colori.
- **Serie HD 1080×1920** (`src/assets/clips/hd/`) accanto alla standard 720×1280: `claudiaBundledConfig` usa l'HD sugli schermi ≥ 1024 px. Nuovi export: `CLAUDIA_CLIP_URLS_HD`, `CLAUDIA_HD_MEDIA_QUERY`, `createClaudiaBundledConfig`, `prefersHdClips`.
- **Scontorno migliorato** (`tools/a_key.py`): denoise temporale, niente alone verde/blu sui capelli, crf 16 invece di 20.
- `tools/check_clip.py --hd` per verificare la serie HD.

## 2.1.0 — 2026-12-16
- **4 clip nuove** (Kling, 2 varianti ciascuna, tenuta la migliore): `talk3`, `talk4` (parlato), `idle2` (riposo con sguardo), `nod` (cenno di conferma). Tutte in serie standard e HD.
- **Regia meno ripetitiva:** il parlato sceglie a caso tra 4 clip, la micro-vita tra `idle` e `idle2`, l'ascolto tra `listen` e `nod`; mai la stessa clip due volte di fila.
- `Choreography`: nuovo campo `life?: string[]`; `listen` accetta anche un elenco di clip.
