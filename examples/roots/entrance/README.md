# Ingresso di Roots

**Sequenza.** Claudia entra con la sua clip (`entrata`, 7,9 s): si affaccia dal bordo sinistro dello schermo, esce
allo scoperto e cammina fino al banco. Quando è arrivata compaiono titolo, lingue e accesso, e lei saluta con la mano
(`saluto`); poi resta nel suo riposo. L'entrata si salta con il pulsante o con Esc. Con «riduci movimento» non parte:
Claudia è subito al suo posto.

**Come si muove.** Nella clip, finché si affaccia, il corpo è nascosto dietro un bordo verticale del fotogramma.
`walk.ts` sposta la figura in modo che quel bordo coincida con il bordo sinistro dello schermo e poi la porta al suo
posto seguendo i passi. Lo spostamento legge il tempo del video a ogni fotogramma (evento `frame` del controller):
niente deriva tra passi e spostamento, anche se il video rallenta. Le misure della clip sono in
`CLAUDIA_ENTRATA` (`src/config/claudia.ts`).

| File | Ruolo |
|---|---|
| `Entrance.tsx` | regia della sequenza e della coreografia dell'avatar |
| `walk.ts` | spostamento della figura durante l'entrata |
| `AuthPanel.tsx` | accesso e registrazione dimostrativi |
| `session.ts` | sessione dimostrativa in memoria; flag "introduzione già vista" |
| `locales.ts`, `LanguageHorizon.tsx` | dizionari per 10 lingue |
| `Mark.tsx` | il segno di CLAUD-IA |
| `entrance.css` | struttura e geometria (`--k`, `--px`, `--hy`); l'aspetto di Roots è in `../skin.css` |

**Tutto è simulato.** Qualsiasi valore non vuoto è accettato; email e password non vengono inviate né salvate
(la sessione vive in memoria e si azzera ricaricando). Le traduzioni diverse dall'italiano sono dimostrative e da
validare.
