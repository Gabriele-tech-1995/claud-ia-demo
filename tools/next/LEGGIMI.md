# Roots dentro un progetto Next.js

Questo strumento porta la grafica «Roots» della demo (Vite, React 18) in un progetto Next.js con App Router
(provato con Next 16.5, React 19.3, TypeScript 5.9 con `strict: false`, `noImplicitAny` e `strictNullChecks`,
Bootstrap 5 caricato dal layout principale). Non aggiunge dipendenze.

## Uso

```bash
git clone --depth 1 -b claude/project-thread-b9a58k https://github.com/Gabriele-tech-1995/claud-ia-demo.git /tmp/claud-ia-demo
cd /percorso/del/progetto-next
git checkout -b feat/roots-grafica
node /tmp/claud-ia-demo/tools/next/porta-in-next.mjs .            # dice che cosa farebbe
node /tmp/claud-ia-demo/tools/next/porta-in-next.mjs . --esegui   # lo fa
npm run build   # oppure npm run dev, poi aprire /roots
```

Con `--esegui --home` Roots diventa la pagina principale `/` e la pagina di prima resta raggiungibile su
`/chat-precedente` (nessun file cancellato). Si può aggiungere `--home` anche in un secondo momento.

## Che cosa cambia nel progetto

| Dove | Che cosa |
| --- | --- |
| `src/features/roots/avatar/` | il motore dell'avatar (nuovo, non tocca quello in `src/components/ui/Avatar`) |
| `src/features/roots/scena/` | la scena: accesso, chat, atmosfere, ramo delle lingue |
| `src/features/roots/RootsApp.tsx`, `RootsPagina.tsx`, `caratteri.css`, `roots-pagina.css` | l'aggancio a Next: componente solo lato browser (`next/dynamic`, `ssr: false`) e fogli di stile nell'ordine obbligato |
| `public/claudia-roots/` | 16 clip, 24 immagini, caratteri Fraunces e Hanken Grotesk con le loro licenze (circa 26 MB) |
| `src/app/(roots)/layout.tsx`, `src/app/(roots)/roots/page.tsx` | la pagina nuova `/roots`, con un layout radice suo |
| `src/app/layout.tsx`, `src/app/page.tsx` | spostati in `src/app/(backoffice)/`, contenuto identico, import relativi allungati di un livello |

Lo spostamento serve perché con Bootstrap e il tema del Backoffice la grafica cambia (misurato: interlinea del
`body` 24 px invece di quella naturale, colonna dell'accesso più alta di 39 px su computer). Con due layout
radice la pagina `/` resta com'è e `/roots` è identica alla demo. Le parentesi non compaiono negli indirizzi.
Passando da `/` a `/roots` la pagina si ricarica per intero: è il comportamento previsto da Next tra layout radice diversi.

## Verifiche fatte (29/12/2026)

- `next build` senza errori; avvio anche in sviluppo, nessun errore in console.
- Sei misure di schermo (telefono, telefono di notte, telefono piccolo, tablet, due computer) confrontate
  con la demo: posizioni, caratteri e colori uguali, immagini uguali (differenza massima 0,06 % dei pixel,
  nell'angolo dove passa un elemento animato).
- Le serie nel browser della demo rilanciate sulla versione Next: accoglienza 28, roots 30, globale 21,
  tastiera 32, ramo delle lingue 71, revisioni 24 su 25, caricamento e uscita senza errori. Il controllo
  che non passa (due Tab nel primo mezzo secondo) dà lo stesso esito nella demo a parità di tempi.

## Che cosa non c'è

- Il salvataggio offline della demo (Service Worker) è spento.
- La chat risponde ancora con i testi dimostrativi: il collegamento alla conversazione vera è un passo successivo.
- Non provato qui: Safari su iPhone e Mac, Node 24 (qui Node 22), i pacchetti locali `file:../` del progetto reale.

Per tornare indietro, SOLO se prima dello strumento git era pulito: `git checkout . && git clean -fd src/app src/features/roots public/claudia-roots`.
Se c'erano modifiche non salvate, quel comando annulla anche quelle.
