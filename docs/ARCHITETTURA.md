# Architettura

```
┌────────────────────── applicazione ospite ──────────────────────┐
│  chat, voce, API (NON fanno parte del pacchetto)                 │
│        │ setState('IDLE') · cues.trigger('sorriso') · play('saluto')  │
└────────┼─────────────────────────────────────────────────────────┘
         ▼
┌ react/ ───────────────────────┐   crea il canvas, attach/detach, fallback <img>,
│ <ClaudiaAvatar>, hook         │   prefers-reduced-motion, props → eventi
└────────┬──────────────────────┘
         ▼
┌ controller/ ──────────────────┐   API pubblica, configurazione clip, precaricamento
│ AvatarController              │   eager/lazy, eventi tipizzati, comandi in coda
│   ├ StateDirector             │   prima di attach
│   │  stato → sequenza di clip │   regia semantica (riposo vivo, entrata, saluto)
│   └ CueDirector               │   eventi dell'interfaccia → clip, con priorità
└────────┬──────────────────────┘
         ▼
┌ engine/ ──────────────────────┐   <video> nascosti + WebGL: caricamento (anche lazy),
│ StackedAlphaPlayer + shaders  │   play/loop/stop, dissolvenza incrociata, fade globale,
└───────────────────────────────┘   perdita di contesto, autoplay bloccato, rilascio risorse
```

Ogni livello dipende solo da quello sotto: `engine/` non conosce stati né React, `controller/` non conosce React.

## Motore (engine/StackedAlphaPlayer.ts)

- Per ogni clip esiste un `<video muted playsinline>` **fuori dal DOM**, creato al primo `load(name)`. I caricamenti sono idempotenti e condivisi.
- Ci sono due texture, **A** (fotogramma corrente) e **B** (fotogramma precedente durante una dissolvenza). Lo shader campiona colore e maschera di ciascuna e calcola `mix(B, A, smoothstep(k))`, poi moltiplica per `fade`.
- **Upload solo dei fotogrammi nuovi:** confronta `video.currentTime` con l'ultimo caricato e non aggiorna la texture se il video è in pausa o in seek. **Ridisegno solo se cambia qualcosa:** fotogramma, dissolvenza o `fade`.
- **Dissolvenza** solo se la clip precedente è a metà (fuori dagli ultimi e primi 0,08 s). L'inizio della dissolvenza attende il primo fotogramma valido della nuova clip, dopo `seeked`, così non compare mai un fotogramma vecchio.
- **Loop manuale:** a fine clip si torna a `currentTime = 0`. In questo modo si contano le iterazioni (`onLoop`) e il loop si interrompe in modo pulito.
- **Robustezza:**
  - timeout di caricamento di 4 s: iOS può ignorare `preload`;
  - `data:` convertiti in blob URL, per la build a file unico;
  - autoplay bloccato: la clip "dura" comunque e si riprova al tocco;
  - pausa quando la pagina è in background;
  - `webglcontextlost` e `webglcontextrestored`;
  - errori del media notificati con il nome della clip.

## Controller (controller/)

- `play` / `loop` / `sequence` / `stop` sono comandi diretti e annullano le routine della regia.
- `setState` passa per `StateDirector`, che usa la `Choreography` (stato → nomi di clip, dissolvenze, tempi). Per cambiare la regia basta la configurazione.
- **Precaricamento:** le clip `eager` sono scaricate in parallelo all'`attach` e generano `progress` e poi `ready`. Le clip `lazy` sono scaricate in sequenza con `requestIdleCallback`; le `manual` al primo uso.
- **Comandi prima che il motore sia pronto:** si conserva solo l'ultimo (stato o clip), che viene applicato a `ready`.

## Componente (react/)

- Il canvas è **creato dal componente** in `useEffect`, così il contesto WebGL può essere rilasciato con `WEBGL_lose_context` allo smontaggio senza rischi. Con `StrictMode` il doppio montaggio crea due canvas distinti.
- L'immagine di fallback è un `<img>` assoluto, mostrato per `forceFallback`, all'evento `fallback` e, salvo `posterWhileLoading={false}`, finché non c'è il primo fotogramma.
- Il contenitore ha `role="img"` e un `aria-label` che dichiara l'assistente virtuale AI. Il canvas è `aria-hidden`.
