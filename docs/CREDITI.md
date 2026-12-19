# Provenienza, consenso e dichiarazioni obbligatorie

> Da verificare con l'ufficio legale prima di qualunque pubblicazione esterna. Questo documento descrive la provenienza dei materiali; non sostituisce una consulenza legale.

## Dichiarazioni da mantenere nell'interfaccia
- **CLAUD-IA è un assistente virtuale basato su intelligenza artificiale** (AI Act, art. 50). L'`aria-label` predefinito del componente lo dichiara. L'applicazione ospite deve dichiararlo anche **in modo visibile**, per esempio nell'intestazione della chat.
- **Il personaggio, cioè immagini e video, è generato con intelligenza artificiale.**
- Una voce eventualmente collegata deve essere una sintesi generica, **dichiarata come tale**. Non deve essere presentata come la voce autentica di Claudia Pesle.
- Non rimuovere queste diciture.

## Persona reale e consenso
- Il personaggio è ispirato a **Claudia Pesle**. Secondo quanto comunicato dal committente, Claudia ha dato il consenso all'uso della sua immagine come riferimento. Prima della messa in produzione serve un **consenso scritto** che copra l'uso commerciale, i materiali generati con IA e la durata.
- **Le fotografie originali NON sono incluse in questo pacchetto** e non devono esservi aggiunte. La posa in `docs/reference/` e l'immagine di fallback sono immagini **generate** (posa di riposo del personaggio definitivo, primo fotogramma della clip di riposo).

## Materiale generato con IA
| Materiale | Strumento | Dove |
|---|---|---|
| Personaggio definitivo (posa di riposo) | Nano Banana tramite Figma Weave, ritocchi locali | `docs/reference/master-definitivo.webp` |
| 8 clip video | Kling 4.0 tramite Figma Weave, poi scontorno con `tools/scontorno.py` | `src/assets/clips/` |
| Immagine di fallback | primo fotogramma di `riposo.mp4`, scontornato | `src/assets/fallback.webp` |
| Roots: uliveto e banco di pietra (ricostruzione artistica, non un luogo dell'azienda) | generazione IA | `examples/roots/assets/uliveto.jpg` |
| Roots: ramo d'olivo | generazione IA | `examples/roots/assets/ramo.webp` |
| Roots: le dieci foglie del selettore e il ramo senza di esse | ritagliate dalla stessa immagine del ramo (generazione IA), nessun nuovo contenuto generato | `examples/roots/assets/ramo/` |
| Lettering CLAUD-IA nel titolo | tracciati copiati senza modifiche dal logo «principale» fornito dal committente | `examples/roots/Lettering.tsx` |

## Materiale fornito dal committente
| Materiale | Note | Dove |
|---|---|---|
| Fotografia della confezione OLife, scontornata | usata nella scena di Roots e nella scheda prodotto | `examples/roots/assets/olife.webp` |
| Marchio CLAUD-IA (logo, simbolo, favicon), versione «piccole dimensioni» per la testata | fornito dal committente il 17 dicembre 2026, SVG originali non modificati | `examples/roots/assets/marchio/logo.svg`, `demo/roots/favicon*` |

## Marchi di terzi
| Materiale | Fonte | Dove |
|---|---|---|
| Logo Evergreen Life (PNG 2000×375, ridotto a 1000 px senza altre modifiche) | sito ufficiale evergreenlife.it (`/media/etecminds_assets/evergreen_logo_green.png`) | `examples/roots/assets/marchio/evergreen-life.webp` |

Non è disponibile un vettoriale ufficiale del logo Evergreen Life: va chiesto all'azienda.

I diritti d'uso dipendono dai termini di servizio di Figma Weave e dei fornitori dei modelli in vigore al momento della generazione: **vanno verificati per l'uso commerciale**. Un'immagine generata interamente da IA può non essere tutelata dal diritto d'autore.

## Software
| Componente | Licenza | Ruolo |
|---|---|---|
| React, React DOM | MIT | peer dependency |
| Vite, @vitejs/plugin-react, TypeScript | MIT / Apache-2.0 | solo sviluppo e build |
| Playwright | Apache-2.0 | solo test |
| ffmpeg, OpenCV, NumPy, Pillow | LGPL/GPL (ffmpeg), Apache-2.0, BSD, HPND | solo strumenti in `tools/`, non inclusi nel componente |

## Marchi
«Evergreen Life» e «CLAUD-IA» appartengono ai rispettivi titolari. Il pacchetto non contiene loghi né materiale aziendale ufficiale.
