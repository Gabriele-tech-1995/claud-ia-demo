# CLAUD-IA · componente avatar React

`@evergreen/claudia-avatar` · v1.0.0 · React 18+ · TypeScript · WebGL 1

Il personaggio **CLAUD-IA, direzione A "Cinema"** come componente React + TypeScript autonomo e riutilizzabile.

- **Resa:** stessa resa, stesse clip, stessa trasparenza WebGL e stesse transizioni del prototipo approvato.
- **Indipendenza:** nessuna dipendenza da chat, API, voce o risposte simulate.

> CLAUD-IA è un **assistente virtuale basato su intelligenza artificiale** e il personaggio è **generato con AI**.
> Chi integra il componente deve mantenere questa dichiarazione visibile nell'interfaccia (AI Act, art. 50). Vedi [`docs/CREDITI.md`](docs/CREDITI.md).

---

## Contenuto

```
claudia-avatar/
├─ src/                          ← il pacchetto
│  ├─ engine/                    motore video (nessun React)
│  │  ├─ StackedAlphaPlayer.ts     WebGL + <video>: carica, riproduce, dissolve, rilascia
│  │  ├─ shaders.ts                shader della trasparenza "stacked alpha"
│  │  └─ types.ts
│  ├─ controller/                API TypeScript (nessun React)
│  │  ├─ AvatarController.ts       play / loop / stop / setState / preload / eventi
│  │  ├─ StateDirector.ts          regia semantica: stato → sequenza di clip
│  │  ├─ emitter.ts, types.ts
│  ├─ config/
│  │  ├─ types.ts                  ClipConfig, Choreography, AvatarConfig
│  │  ├─ claudia.ts                configurazione del personaggio (senza import di file)
│  │  └─ bundled.ts                stessa configurazione con le clip importate come asset
│  ├─ react/
│  │  ├─ ClaudiaAvatar.tsx         il componente
│  │  └─ useAvatarController.ts    hook
│  ├─ assets/clips/*.mp4         14 clip stacked-alpha 720×1280 (serie standard)
│  ├─ assets/clips/hd/*.mp4      le stesse 14 clip in HD 1080×1920 (schermi ≥ 1024 px)
│  ├─ assets/fallback.webp       immagine statica di fallback (posa master, trasparente)
│  ├─ index.ts                   ingresso pubblico (SSR-safe, nessun asset)
│  └─ bundled.ts                 ingresso con asset inclusi
├─ demo/                         pagine dimostrative: index = esempio con chat, banco/ = pulsanti e test delle transizioni,
│                                processo/ = «come è stato fatto» (making of)
├─ examples/chat/                ESEMPIO di integrazione con una chat (risposte simulate): NON fa parte del pacchetto
│  └─ avatarBridge.ts            ← il punto in cui la chat comanda l'avatar (modello da seguire)
├─ docs/README.md                indice della documentazione
├─ docs/CLIP_SPEC.md             specifiche per produrre nuove clip compatibili
├─ docs/ARCHITETTURA.md          come funzionano motore, controller e componente
├─ docs/CREDITI.md               provenienza, consenso, dichiarazioni obbligatorie
├─ tools/a_key.py                scontorno chroma key → MP4 stacked-alpha
├─ tools/check_clip.py           verifica di compatibilità di una clip
├─ tests/demo.e2e.mjs            verifica automatica nel browser (desktop + mobile)
├─ .github/workflows/            CI (typecheck, build, test e2e) e pubblicazione della demo su Pages
├─ site/ + index.html            copia generata della demo servita da GitHub Pages (npm run build:site)
└─ CHANGELOG.md
```

## Avvio rapido (pagina dimostrativa)

Requisiti: Node.js 18 o superiore (consigliato 22).

```bash
npm install
npm run dev          # http://localhost:5174 = esempio con chat · /banco/ = banco di prova
npm run build        # typecheck + libreria (dist/) + demo statica (dist-demo/)
```

La pagina dimostrativa offre questi strumenti:

- un pulsante per ogni animazione, con l'opzione **in loop**, la durata della dissolvenza e la velocità;
- un pulsante per ogni **stato** semantico, con un interruttore per il parlato;
- tre **test delle transizioni**:
  - **Raccordi a fine clip:** tutte le clip in sequenza;
  - **Interruzioni a metà:** le 90 coppie A → B, con B che interrompe A a metà;
  - **Percorso degli stati:** tutti gli stati in successione;
- quattro sfondi (scacchiera, scuro, chiaro, verde) per controllare la trasparenza;
- l'immagine di fallback forzata;
- il registro degli eventi (start, end, loop, errori, stati).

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
         initialState="INTRO"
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

   <ClaudiaAvatar config={config} fallbackSrc="/claudia/fallback.webp" initialState="INTRO" />;
   ```
   L'ingresso principale non importa asset e non tocca `window` durante l'import, quindi è sicuro anche con il rendering lato server.

**CDN su un altro dominio:** le clip sono caricate con `crossOrigin="anonymous"`. Il server deve quindi rispondere con `Access-Control-Allow-Origin`; senza questa intestazione WebGL non può leggere i fotogrammi. Deve inoltre supportare le richieste `Range`, come qualsiasi server statico moderno.

### Dimensioni e posizionamento

- Il componente occupa la larghezza del contenitore con rapporto **9:16** (`aspect-ratio`): basta dargli un'altezza o una larghezza.
- Il canvas ha `pointer-events: none`: le zone trasparenti non bloccano i clic sugli elementi sottostanti.
- Nella clip d'ingresso il personaggio si affaccia da un bordo verticale che si trova a `PEEK_EDGE = 0.0944` della larghezza del fotogramma. Per farlo "uscire" da dietro un pannello, allineare quel punto al bordo del pannello:
  ```ts
  import { PEEK_EDGE } from '@evergreen/claudia-avatar';
  const h = 0.97 * window.innerHeight, w = (h * 9) / 16;
  const left = panel.getBoundingClientRect().right - PEEK_EDGE * w;   // desktop
  // mobile (prototipo): h = 0.64 * innerHeight, left = -PEEK_EDGE * w
  ```
  Il pannello va posto sopra l'avatar (`z-index` maggiore), così il resto del corpo resta nascosto finché lei non esce.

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
      <ClaudiaAvatar controller={avatar} fallbackSrc={CLAUDIA_FALLBACK_SRC} initialState="INTRO" />
      <button onClick={() => avatar.play('greet')}>Saluta</button>
      <button onClick={() => avatar.loop('talk')}>Parla in loop</button>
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

| Stato | Comportamento |
|---|---|
| `INTRO` | Clip `intro`: si affaccia. Con *reduced motion*: `idle` a velocità 4. |
| `GREETING` | Clip `greet`; poi il parlato prosegue se `setSpeaking(true)`. |
| `IDLE` | Primo riposo dopo intro o saluto: gesto firma `foglia` (una sola volta). Dopo parlato o ascolto: `idle`. Poi una micro-vita ogni 10–16 s, scelta a caso tra `idle` e `idle2` (`life`). Se una clip di parlato ha meno di 1,6 s residui, la lascia finire. |
| `LISTENING` | A caso tra `listen` e `nod` (cenno di conferma), senza ripetere la precedente. |
| `THINKING` | `think` |
| `SPEAKING` | Sceglie a caso tra `talk`, `talk2`, `talk3` e `talk4` (mai la stessa due volte di fila) finché è attivo il parlato. `setSpeaking(false)` sospende l'alternanza; lo stato non cambia. |
| `UNCERTAIN` / `ERROR` | `uncertain` a 1,15× |
| `GOODBYE` | `goodbye`, poi esce di scena. |
| `OFFSTAGE` | Ferma e nasconde. |

Il labiale delle clip è **generico**, non sincronizzato con i fonemi. Per collegarlo a una sintesi vocale:

```ts
utterance.onstart = () => { avatar.setState('SPEAKING'); avatar.setSpeaking(true); };
utterance.onend   = () => { avatar.setSpeaking(false); avatar.setState('IDLE'); };
```

`reset()` riporta il personaggio fuori scena e rende di nuovo disponibile il gesto firma. `setChoreography({...})` cambia l'associazione tra stati e clip.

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
| `fallback` | `{ reason, error? }` |

Le stesse informazioni sono disponibili come props del componente: `onReady`, `onClipStart`, `onClipEnd`, `onError`, `onStateChange`, `onFallback`.

### Props di `<ClaudiaAvatar>`

| Prop | Tipo | Default |
|---|---|---|
| `config` | `AvatarConfig` | obbligatoria se manca `controller` |
| `controller` | `AvatarController` | creato internamente |
| `initialState` | `AvatarState` | nessuno |
| `fallbackSrc` | `string` | nessuna immagine |
| `forceFallback` | `boolean` | `false` |
| `reducedMotion` | `boolean \| 'auto'` | `'auto'`: segue `prefers-reduced-motion` |
| `lazyStrategy` | `'idle' \| 'on-demand'` | `'idle'` |
| `ariaLabel` | `string` | dichiarazione «assistente virtuale AI… generato con intelligenza artificiale» |
| `className`, `style` | | |

---

## Eventi dell'interfaccia (cue) e personaggio master

Per il personaggio master (fase 2.4) ogni gesto è una clip indipendente da 5 s, che parte e finisce sulla stessa
posa di riposo. L'interfaccia non sceglie le clip: invia **eventi** e il `CueDirector` decide cosa suonare.

```tsx
import { ClaudiaAvatar, AvatarDebugPanel, useAvatarController, useAvatarCues, createClaudiaMasterCharacter } from '@evergreen/claudia-avatar';

const character = createClaudiaMasterCharacter({ baseUrl: '/claudia-master/clips', posterSrc: '/claudia-master/poster.webp' });

function Assistente() {
  const ctl = useAvatarController(character.config, { lazyStrategy: 'idle' });
  const cues = useAvatarCues(ctl, character.cues);          // composizione desktop/mobile automatica
  useEffect(() => { cues.enterExperience(); void cues.trigger('welcome'); }, [cues]);
  return (
    <>
      <ClaudiaAvatar controller={ctl} character={character} initialState="IDLE" />
      {new URLSearchParams(location.search).has('debug') && <AvatarDebugPanel controller={ctl} cues={cues} />}
    </>
  );
}
// altrove: cues.trigger('listen') · 'think' · 'explain' · 'confirm' · 'smile' · 'language' · 'error' · 'goodbye'
```

Regole (in `src/config/claudiaMaster.ts`, tipizzate):

| Regola | Comportamento |
|---|---|
| Priorità | Un cue interrompe quello in corso solo se ha priorità maggiore (congedo 100 > errore 90 > lingua 80 > ascolto e riflessione 70 > conferma 60 > benvenuto 50 > sorriso 40 > spiegazione 30). |
| Niente code obsolete | Al massimo un cue in attesa: l'ultimo vince, uno meno importante viene scartato, e dopo `ttlMs` è obsoleto. |
| Benvenuto | `oncePerEntry`: una sola volta per ingresso; `enterExperience()` lo riattiva. |
| Riposo | A fine cue si torna a riposo; `idle` e `idle2` si alternano senza pause e senza ripetersi. |
| Cambio lingua | Variante `language-desktop` o `language-mobile` secondo la composizione, per non indicare nella direzione sbagliata. |
| Labiale | Nessuna clip muove la bocca come se parlasse: il parlato vero arriverà con la voce. |
| Congedo | `then: 'leave'`: dopo la clip il personaggio esce di scena con una dissolvenza. |
| Caricamento | Prima `idle` e `welcome`, il resto quando il browser è libero. Serie 720 di default; HD solo su schermi ≥ 1024 px senza risparmio dati. |
| Fallback | Poster statico finché non è disegnato il primo fotogramma, senza WebGL o con `forceFallback`. |

Un altro personaggio si aggiunge con un nuovo `CharacterDefinition` (clip, regia, cue, poster): il motore è lo stesso.
Test della regia degli eventi: `npm run test:unit`.

Strumenti per le clip del master: `tools/pin_track.py` (spilla originale seguita sul rever), `tools/check_motion.py`
(continuità del movimento: salti, fotogrammi congelati, attacco e chiusura morbidi, raccordo), `tools/check_hd.py`
(dettaglio HD nativo o solo ingrandito).

## Aggiungere una nuova animazione

1. Produrre la clip secondo [`docs/CLIP_SPEC.md`](docs/CLIP_SPEC.md) e verificarla:
   ```bash
   python tools/check_clip.py src/assets/clips/applauso.mp4
   ```
2. Aggiungerla alla configurazione. Non serve modificare codice:
   ```ts
   const config = createClaudiaConfig([
     ...claudiaClipsFromBase('/claudia/clips'),
     { name: 'applauso', src: '/claudia/clips/applauso.mp4', preload: 'manual', label: 'Applauso' },
   ]);
   ```
   In alternativa, a runtime: `avatar.addClip({...})`.
3. Riprodurla con `avatar.play('applauso')`, oppure legarla a uno stato con `avatar.setChoreography({ greet: 'applauso' })`. Per le clip di parlato: `setChoreography({ talk: ['talk', 'talk2', 'talk3'] })`.

Valori di `preload`:

- `eager`: scaricata subito; `ready` la attende;
- `lazy` (default): scaricata in differita nei momenti di inattività dopo `ready`;
- `manual`: scaricata solo al primo `play()` o con `preload()`.

Una clip non ancora scaricata parte comunque: il fotogramma corrente resta a schermo finché la clip non è pronta, poi segue la dissolvenza.

---

## Precaricamento, memoria, desktop e mobile

- **Caricamento:** all'avvio si scaricano in parallelo le 6 clip `eager`: intro, idle, greet, listen, think, talk (≈ 4 MB). Le 4 `lazy` (talk2, uncertain, foglia, goodbye, ≈ 2,8 MB) seguono una alla volta quando il browser è inattivo (`requestIdleCallback`). Con `lazyStrategy: 'on-demand'` si scaricano solo quando servono, utile con connessioni a consumo.
- **Rendering:** il canvas lavora alla risoluzione della clip (720×1280, oppure 1080×1920 con la serie HD) e il CSS lo scala. `claudiaBundledConfig` sceglie da solo la serie HD sugli schermi larghi almeno 1024 px (`CLAUDIA_HD_MEDIA_QUERY`) e quella standard altrove; per forzarla usare `createClaudiaBundledConfig(true | false)`. La texture si aggiorna **solo quando c'è un fotogramma nuovo** (24 fps contro 60 Hz) e non si ridisegna nulla quando l'immagine non cambia. Il consumo è quindi basso anche sui telefoni.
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
player.register([{ name: 'idle', src: '/claudia/clips/idle.mp4' }]);
await player.load('idle');
await player.play('idle', { loop: false, crossfade: 250 });
player.dispose();
```

## Verifica

```bash
npm run typecheck
npx playwright install chromium          # una volta
npm run build:demo && npx vite preview --port 4174 &
npm run test:e2e
```

La CI (`.github/workflows/ci.yml`) esegue typecheck, build e test end-to-end a ogni push.
Pagina dimostrativa online: https://gabriele-tech-1995.github.io/claud-ia-demo/

Con Pages in modalità «Deploy from a branch» (`main`, root), il file `index.html` nella radice rimanda a `site/`. Questa cartella è una copia generata con `npm run build:site` e va rigenerata dopo ogni modifica.

In alternativa: Settings → Pages → Source **GitHub Actions**. Così il workflow `.github/workflows/pages.yml` pubblica la demo da solo, e `site/`, `index.html` e `.nojekyll` si possono eliminare.

## Licenza

Uso riservato a Evergreen Life (`UNLICENSED`). I materiali del personaggio sono soggetti alle condizioni descritte in [`docs/CREDITI.md`](docs/CREDITI.md).

Il test automatico, su desktop e su iPhone 13 emulato, verifica:

- ogni clip (inizio e fine);
- la trasparenza reale, controllando i pixel dello sfondo;
- il loop;
- l'interruzione con dissolvenza;
- tutti gli stati;
- i raccordi a fine clip;
- il rilascio del canvas in fallback e la sua ricreazione;
- l'assenza di errori in console.
