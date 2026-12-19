# CLAUD-IA · demo Roots e componente avatar React

`@evergreen/claudia-avatar` · v3.0.0 · React 18+ · TypeScript · WebGL 1

Questo repository contiene due cose:

- la **demo Roots** (`examples/roots/`, pagina `/roots/`): l'esperienza di CLAUD-IA scelta dall'azienda, solo frontend, tutto simulato;
- il **componente avatar** (`src/`): Claudia come componente React autonomo con trasparenza WebGL, senza dipendenze da chat, API o voce.

Chi riprende il lavoro parte da [`docs/CONSEGNE.md`](docs/CONSEGNE.md): stato, decisioni, come collegare la chat alle animazioni.

> CLAUD-IA è un **assistente virtuale basato su intelligenza artificiale** e il personaggio è **generato con AI**.
> Chi integra il componente deve mantenere questa dichiarazione visibile nell'interfaccia (AI Act, art. 50). Vedi [`docs/CREDITI.md`](docs/CREDITI.md).

---

## Contenuto

```
├─ src/                          ← il componente avatar
│  ├─ engine/                    motore video (nessun React): WebGL + <video>, trasparenza "stacked alpha"
│  ├─ controller/                API TypeScript: play / loop / setState / eventi, regia degli stati, eventi dell'interfaccia (CueDirector)
│  ├─ config/claudia.ts          le animazioni di Claudia, la regia di Roots, le regole degli eventi per la chat
│  ├─ config/bundled.ts          stessa configurazione con le clip importate come asset
│  ├─ react/                     <ClaudiaAvatar>, useAvatarController, useAvatarCues
│  ├─ assets/clips/*.mp4         8 animazioni stacked-alpha 720×1280 (telefono)
│  ├─ assets/clips/hd/*.mp4      le stesse 8 in HD 1080×1920 (schermi ≥ 1024 px)
│  └─ assets/fallback.webp       immagine statica di riserva (posa di riposo, trasparente)
├─ examples/roots/               la demo Roots: ingresso (entrance/), vista dopo l'accesso, chat da collegare (chat/), scena, pelle
├─ demo/                         pagine HTML: roots/ e la radice, che rimanda a roots/
├─ docs/                         consegne, architettura, specifiche delle clip, crediti, posa di riferimento
├─ tools/                        scontorno.py, raccordo.py, check_clip.py: per produrre nuove clip compatibili
├─ tests/                        verifiche nel browser (tests/verifica/) e test della regia degli eventi (tests/unit/)
└─ .github/workflows/            CI (typecheck, build, test) e pubblicazione della demo su GitHub Pages a ogni push su main
```

## Le animazioni

Ogni animazione è **una ripresa generata continua**. Tutte, tranne l'entrata, partono e finiscono sulla stessa posa
di riposo: si concatenano in qualunque ordine senza scatti.

| Clip | Cosa fa | Durata | In Roots |
| --- | --- | --- | --- |
| `entrata` | si affaccia dal bordo sinistro, cammina fino al banco, si ferma a riposo | 7,9 s | all'apertura |
| `saluto` | saluta con la mano destra | 5 s | appena arrivata, una volta |
| `riposo` | respiro, ciglia, sorriso accennato | 5 s | sempre (quasi sempre questa) |
| `riposo2` | sguardo di lato e ritorno | 5 s | sempre (ogni tanto, mai due volte di fila) |
| `ascolto` | si sporge, inclina la testa, annuisce | 5 s | pronta per la chat |
| `spiegazione` | gesti delle mani, labbra quasi chiuse | 5 s | pronta per la chat |
| `sorriso` | sorriso aperto | 5 s | pronta per la chat |
| `errore` | dispiaciuta e comprensiva, poi rassicura | 5 s | pronta per la chat |

## Avvio rapido

Requisiti: Node.js 18 o superiore (consigliato 22).

```bash
npm install
npm run dev          # http://localhost:5174/roots/
npm run build        # typecheck + libreria (dist/) + demo statica (dist-demo/)
```

---

## Integrazione in un'altra applicazione React

Il pacchetto richiede `react` e `react-dom` 18 o superiori. Non ha altre dipendenze di runtime.

### Opzione A: sorgenti in un progetto con bundler (Vite, webpack 5, Next.js)

È la via più semplice: le clip sono importate come asset e il bundler le copia nel build con un nome con hash.

1. Copiare la cartella del pacchetto nel monorepo (es. `packages/claudia-avatar`), oppure aggiungerla come dipendenza locale:
   ```bash
   npm install ../claudia-avatar          # oppure "file:../claudia-avatar" nel package.json
   ```
2. Usare l'ingresso `bundled`:
   ```tsx
   import { ClaudiaAvatar, CLAUDIA_FALLBACK_SRC, claudiaBundledConfig } from '@evergreen/claudia-avatar/bundled';

   export function Assistant() {
     return (
       <ClaudiaAvatar
         config={claudiaBundledConfig}
         initialState="IDLE"
         fallbackSrc={CLAUDIA_FALLBACK_SRC}
         style={{ height: '80vh' }}
       />
     );
   }
   ```
   - **TypeScript:** se il progetto non dichiara i moduli `*.mp4` e `*.webp`, aggiungere `/// <reference path="…/claudia-avatar/src/assets.d.ts" />` oppure includere quel file nel `tsconfig`.
   - **Next.js:** con App Router il componente va usato in un file con `'use client'`. Per i `.mp4` serve una regola webpack `asset/resource`, oppure si usa l'opzione B.

### Opzione B: libreria compilata e clip come file statici (qualsiasi bundler e CDN)

```bash
npm run build:lib     # → dist/claudia-avatar.js, dist/types/*.d.ts, dist/clips/*.mp4, dist/fallback.webp
```

1. Copiare `dist/clips/` e `dist/fallback.webp` nella cartella pubblica dell'applicazione (es. `public/claudia/`), oppure su una CDN.
2. Costruire la configurazione dalla cartella base:
   ```tsx
   import { ClaudiaAvatar, claudiaClipsFromBase, createClaudiaConfig } from '@evergreen/claudia-avatar';

   const config = createClaudiaConfig(claudiaClipsFromBase('/claudia/clips'));

   <ClaudiaAvatar config={config} fallbackSrc="/claudia/fallback.webp" initialState="IDLE" />;
   ```
   L'ingresso principale non importa asset e non tocca `window` durante l'import, quindi è sicuro anche con il rendering lato server.

**CDN su un altro dominio:** le clip sono caricate con `crossOrigin="anonymous"`. Il server deve quindi rispondere con `Access-Control-Allow-Origin`; senza questa intestazione WebGL non può leggere i fotogrammi. Deve inoltre supportare le richieste `Range`, come qualsiasi server statico moderno.

### Dimensioni e posizionamento

- Il componente occupa la larghezza del contenitore con rapporto **9:16** (`aspect-ratio`): basta dargli un'altezza o una larghezza.
- Il canvas ha `pointer-events: none`: le zone trasparenti non bloccano i clic sugli elementi sottostanti.
- Nella clip `entrata` il corpo, finché lei si affaccia, è nascosto dietro un bordo verticale del fotogramma. Le misure sono in `CLAUDIA_ENTRATA`; l'uso completo è in `examples/roots/entrance/walk.ts`.
- `posterWhileLoading={false}` evita che la posa di riposo compaia al suo posto prima dell'entrata.

---

## Controller TypeScript

```tsx
import {
  ClaudiaAvatar,
  useAvatarController,
  useAvatarEvent,
  claudiaBundledConfig,
  CLAUDIA_FALLBACK_SRC,
} from '@evergreen/claudia-avatar/bundled';

function Assistant() {
  const avatar = useAvatarController(claudiaBundledConfig, { lazyStrategy: 'idle' });

  useAvatarEvent(avatar, 'clipend', (e) => console.log(e.name, e.outcome));
  useAvatarEvent(avatar, 'error', (e) => reportToMonitoring(e.error));

  return (
    <>
      <ClaudiaAvatar controller={avatar} fallbackSrc={CLAUDIA_FALLBACK_SRC} initialState="IDLE" />
      <button onClick={() => avatar.play('saluto')}>Saluta</button>
      <button onClick={() => avatar.loop('riposo')}>Riposo in loop</button>
      <button onClick={() => avatar.setState('THINKING')}>Pensa</button>
    </>
  );
}
```

Il controller si può ottenere anche con `ref`, cioè `<ClaudiaAvatar ref={ref} config={…} />`, dove `ref.current` è l'`AvatarController`.

### Riproduzione diretta

| Metodo | Descrizione |
|---|---|
| `play(name, { loop?, crossfade?, rate? })` | Riproduce una clip **una volta**. Restituisce `Promise<'ended' \| 'interrupted' \| 'stopped' \| 'error'>`. |
| `loop(name, opts?)` | Riproduce **in loop** finché un altro comando non la interrompe. Emette `cliploop` a ogni giro. |
| `sequence([a, b, c], opts?)` | Riproduce le clip in successione. Si ferma al primo esito diverso da `ended`. |
| `stop()` | Ferma sul fotogramma corrente. |
| `setVisible(visible, ms?)` | Entrata o uscita di scena con dissolvenza. |
| `preload(names?)` / `unload(name)` | Scarica subito le clip indicate, oppure libera la memoria di una clip. |
| `addClip(clipConfig)` | Aggiunge o sostituisce una clip a runtime. |
| `currentClip`, `isLooping`, `progress`, `ready`, `isLoaded(name)`, `clipNames` | Proprietà di sola lettura. |

**Transizioni:** se una clip interrompe un'altra **a metà**, il motore esegue una dissolvenza incrociata smoothstep di `crossfade` ms (default 250). La dissolvenza parte dal fotogramma corrente e arriva al primo fotogramma **valido** della nuova clip. Se la clip precedente è al primo o all'ultimo fotogramma, cioè sulla posa master, il passaggio è un taglio invisibile.

**Comandi diretti e regia:** `play()`, `loop()` e `stop()` sospendono la regia semantica, cioè il parlato alternato e la micro-vita.

### Regia semantica (stati)

`setState(state)` traduce uno stato nella sequenza di clip, con la stessa logica del prototipo:

| Stato | Comportamento (regia di Roots, `CLAUDIA_CHOREOGRAPHY`) |
|---|---|
| `INTRO` | Clip `entrata`. |
| `GREETING` | Clip `saluto`. |
| `IDLE` | Riposo senza pause: `riposo` quasi sempre, `riposo2` ogni tanto (mai due volte di fila). |
| `LISTENING`, `THINKING`, `SPEAKING`, `UNCERTAIN`, `ERROR`, `GOODBYE` | Per ora restano sul riposo: la chat vera userà gli eventi (sotto) oppure `setChoreography({ listen: 'ascolto', … })`. |
| `OFFSTAGE` | Ferma e nasconde. |

Le clip non hanno labiale. Per collegare una sintesi vocale:

```ts
utterance.onstart = () => { avatar.setState('SPEAKING'); avatar.setSpeaking(true); };
utterance.onend   = () => { avatar.setSpeaking(false); avatar.setState('IDLE'); };
```

`reset()` riporta il personaggio fuori scena. `setChoreography({...})` cambia l'associazione tra stati e clip.

### Eventi

```ts
const off = avatar.on('clipstart', ({ name, loop, state }) => {});
off(); // rimuove l'ascoltatore
```

| Evento | Dati |
|---|---|
| `clipstart` | `{ name, loop, state }`: `state` è `null` per i comandi diretti |
| `clipend` | `{ name, outcome: 'ended' \| 'interrupted' \| 'stopped' \| 'error', state }` |
| `cliploop` | `{ name, iteration }` |
| `error` | `{ name \| null, error, fatal }`: se `fatal`, il componente mostra il fallback |
| `ready` | `{ loaded, failed }`: clip `eager` pronte |
| `progress` | `{ loaded, total, name }`: precaricamento `eager` |
| `load` | `{ name }`: qualsiasi clip scaricata, anche in differita |
| `statechange` | `{ state, prev }` |
| `visibility` | `{ visible }` |
| `blocked` | `{ name }`: autoplay bloccato; si riprova al primo tocco |
| `firstframe` | primo fotogramma disegnato |
| `frame` | `{ name, time }`: a ogni fotogramma nuovo (usato per sincronizzare l'entrata) |
| `fallback` | `{ reason, error? }` |

Le stesse informazioni sono disponibili come props del componente: `onReady`, `onClipStart`, `onClipEnd`, `onError`, `onStateChange`, `onFallback`.

### Props di `<ClaudiaAvatar>`

| Prop | Tipo | Default |
|---|---|---|
| `config` | `AvatarConfig` | obbligatoria se manca `controller` |
| `controller` | `AvatarController` | creato internamente |
| `initialState` | `AvatarState` | nessuno |
| `fallbackSrc` | `string` | nessuna immagine |
| `posterWhileLoading` | `boolean` | `true`: il poster copre il canvas finché non c'è il primo fotogramma |
| `forceFallback` | `boolean` | `false` |
| `reducedMotion` | `boolean \| 'auto'` | `'auto'`: segue `prefers-reduced-motion` |
| `lazyStrategy` | `'idle' \| 'on-demand'` | `'idle'` |
| `ariaLabel` | `string` | dichiarazione «assistente virtuale AI… generato con intelligenza artificiale» |
| `className`, `style` | | |

---

## Eventi dell'interfaccia (cue): come la chat comanda Claudia

L'interfaccia non sceglie le clip: invia **eventi** e il `CueDirector` decide cosa suonare. A fine clip si torna al
riposo. Le regole sono in `src/config/claudia.ts` (`CLAUDIA_CUE_RULES`).

```tsx
import { useAvatarCues, CLAUDIA_CUE_RULES } from '../../src/index';

const cues = useAvatarCues(avatar, CLAUDIA_CUE_RULES);
cues.trigger('ascolto');      // l'utente sta scrivendo
cues.trigger('spiegazione');  // risposta articolata
cues.trigger('sorriso');      // conferma, cosa fatta
cues.trigger('errore');       // non ho capito / qualcosa è andato storto
```

| Regola | Comportamento |
|---|---|
| Priorità | Un evento interrompe quello in corso solo se ha priorità maggiore: errore 90 > ascolto 70 > saluto 50 > sorriso 40 > spiegazione 30. |
| Niente code obsolete | Al massimo un evento in attesa: l'ultimo vince, uno meno importante viene scartato, e dopo `ttlMs` è obsoleto. |
| Saluto | `oncePerEntry`: una sola volta per ingresso; `enterExperience()` lo riattiva. |
| Labiale | Nessuna clip muove la bocca come se parlasse: il parlato vero arriverà con la voce. |

Test della regia degli eventi: `npm run test:unit`.

## Aggiungere una nuova animazione

1. Produrre la clip secondo [`docs/CLIP_SPEC.md`](docs/CLIP_SPEC.md) e verificarla:
   ```bash
   python tools/check_clip.py src/assets/clips/applauso.mp4 --ref src/assets/clips/riposo.mp4
   ```
2. Aggiungerla alla configurazione. Non serve modificare codice:
   ```ts
   const config = createClaudiaConfig([
     ...claudiaClipsFromBase('/claudia/clips'),
     { name: 'applauso', src: '/claudia/clips/applauso.mp4', preload: 'manual', label: 'Applauso' },
   ]);
   ```
   In alternativa, a runtime: `avatar.addClip({...})`.
3. Riprodurla con `avatar.play('applauso')`, oppure legarla a uno stato con `avatar.setChoreography({ listen: 'applauso' })`. 

Valori di `preload`:

- `eager`: scaricata subito; `ready` la attende;
- `lazy` (default): scaricata in differita nei momenti di inattività dopo `ready`;
- `manual`: scaricata solo al primo `play()` o con `preload()`.

Una clip non ancora scaricata parte comunque: il fotogramma corrente resta a schermo finché la clip non è pronta, poi segue la dissolvenza.

---

## Precaricamento, memoria, desktop e mobile

- **Caricamento:** all'avvio si scaricano in parallelo le 3 clip `eager` (entrata, riposo, saluto); le altre seguono una alla volta quando il browser è inattivo (`requestIdleCallback`). Con `lazyStrategy: 'on-demand'` si scaricano solo quando servono. Serie 720: circa 5 MB in tutto; serie HD: circa 18 MB.
- **Rendering:** il canvas lavora alla risoluzione della clip (720×1280, oppure 1080×1920 con la serie HD) e il CSS lo scala. `claudiaBundledConfig` sceglie da solo la serie HD sugli schermi larghi almeno 1024 px senza risparmio dati (`CLAUDIA_HD_MEDIA_QUERY`) e quella standard altrove; per forzarla usare `createClaudiaBundledConfig(true | false)`. La texture si aggiorna **solo quando c'è un fotogramma nuovo** (24 fps contro 60 Hz) e non si ridisegna nulla quando l'immagine non cambia. Il consumo è quindi basso anche sui telefoni.
- **Mobile:** i video sono `muted` e `playsinline` (riproduzione automatica su iOS e Android). Se il browser blocca la riproduzione (risparmio energetico), viene emesso `blocked`, la clip "dura" comunque il suo tempo e si riprova al primo tocco. Con la pagina in background il video si mette in pausa e riprende al ritorno.
- **Perdita del contesto WebGL** (iOS, pressione di memoria): il motore attende il ripristino e ricostruisce le risorse. Se non ci riesce, emette `error` fatale e il componente mostra l'immagine statica.
- **Fallback:** l'immagine statica viene mostrata in questi casi:
  - WebGL non disponibile;
  - nessuna clip principale caricata;
  - contesto non ripristinabile;
  - `forceFallback`.
- **Rilascio:** allo smontaggio il componente chiama `detach()`, che rilascia:
  - i video, con `pause`, rimozione di `src` e `load()`, che interrompe il download e libera il decoder;
  - i blob URL, le texture, il programma e il buffer;
  - il contesto WebGL, con `WEBGL_lose_context`, perché il canvas è creato dal componente e non viene riutilizzato.

  Annulla inoltre timer, `requestAnimationFrame` e ascoltatori. Il componente è compatibile con `React.StrictMode` (doppio montaggio). Per usare il controller fuori da React: `attach(canvas)`, poi `detach()` oppure `dispose()`.
- **Compatibilità:** Chrome, Edge, Firefox e Safari recenti (desktop, iOS 15 o successivo, Android). Il formato stacked-alpha usa solo H.264 e WebGL 1, senza codec con canale alfa.

## Uso del motore senza React

```ts
import { StackedAlphaPlayer } from '@evergreen/claudia-avatar';

const player = new StackedAlphaPlayer(canvas, 720, 1280, { onEnd: (n, o) => console.log(n, o) });
player.register([{ name: 'riposo', src: '/claudia/clips/riposo.mp4' }]);
await player.load('riposo');
await player.play('riposo', { loop: false, crossfade: 250 });
player.dispose();
```

## Verifica

```bash
npm run typecheck
npm run test:unit                         # regia degli eventi
npx playwright install chromium           # una volta
npx vite build
tests/verifica/con-anteprima.sh node tests/verifica/roots.cjs          # funzioni di Roots (= npm run test:e2e)
```

Le altre verifiche di `tests/verifica/` sono elencate in [`docs/CONSEGNE.md`](docs/CONSEGNE.md). La CI le esegue a ogni push.
Demo online: https://gabriele-tech-1995.github.io/claud-ia-demo/ (pubblicata da `.github/workflows/pages.yml` a ogni push su `main`).
Safari su iPhone non è coperto dalle verifiche automatiche: va provato a mano.

## Licenza

Uso riservato a Evergreen Life (`UNLICENSED`). I materiali del personaggio sono soggetti alle condizioni descritte in [`docs/CREDITI.md`](docs/CREDITI.md).
