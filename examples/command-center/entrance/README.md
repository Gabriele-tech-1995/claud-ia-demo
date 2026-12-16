# Orizzonte — esperienza di ingresso del Command Center

**Idea.** Evergreen è globale, e CLAUD-IA accoglie chi arriva. Lo spazio, l'alba vista dall'orbita e il pianeta
Evergreen; alle spalle di Claudia una grande foglia d'olivo di luce, radicata dietro il pianeta, le cui nervature
si diramano come una rete di nodi: la natura che si fa intelligenza. Claudia **sorge da dietro la curvatura del
pianeta**, che ne nasconde in modo naturale la parte bassa, e saluta con la mano a ogni caricamento. Le dieci lingue
fanno parte del mondo: una rete di nodi e rotte sulla superficie su schermi larghi, una fascia su smartphone. Colore di marca `#315f23`, nessun oro.
Entrando, l'alba si allarga fino a diventare la luce del Command Center, il pianeta scende e Claudia raggiunge il
suo posto senza mai sparire: è lo stesso canvas che cambia posto.

**Sequenza.** si percepiscono il mondo e la foglia (2 s) → Claudia sale oltre l'orizzonte salutando → titolo →
accesso (subito in scena, con «accedi come ospite» sotto) → ingresso. Si salta con il pulsante o con Esc, non viene
riproposta nella stessa scheda, e con "riduci movimento" non parte.

**Smartphone prima di tutto.** Claudia a tre quarti nella metà alta, lingue e accesso sulla superficie del pianeta;
quando un campo ha il fuoco il modulo sale in alto e resta fermo finché non si tocca fuori, così la tastiera non
copre nulla e i pulsanti non si spostano sotto il dito.

| File | Ruolo |
|---|---|
| `Entrance.tsx` | regia della sequenza e della coreografia dell'avatar |
| `Environment.tsx` | scenografia (alba, foglia di luce, livelli della scena) — nessuna logica |
| `Cosmos.tsx` | stelle e pianeta disegnati in modo procedurale su canvas (sfera con continenti, nuvole, luce radente); nessuna immagine esterna |
| `AvatarStage.tsx` | un solo canvas dell'avatar, spostato dalla soglia al Command Center |
| `AuthPanel.tsx` | scelta, accesso e registrazione dimostrativi |
| `session.ts` | sessione dimostrativa in memoria; flag "introduzione già vista" |
| `locales.ts`, `LanguageHorizon.tsx` | dizionari locali per 10 lingue; rete di nodi sulla superficie del pianeta (schermi larghi) o fascia (smartphone) |
| `crossing.ts` | passaggio verso il Command Center (posizioni misurate sulla scena reale) |
| `Mark.tsx` | il segno di CLAUD-IA: la foglia a rete |
| `entrance.css` | tutto lo stile; la geometria deriva da poche variabili (`--k`, `--px`, `--hy`, `--R`) |

**Tutto è simulato.** Qualsiasi valore non vuoto è accettato; email e password non vengono inviate né salvate
(la sessione vive in memoria e si azzera ricaricando). Il contesto Cliente / Incaricato alle vendite serve solo a
mostrare le due esperienze. Le traduzioni diverse dall'italiano sono dimostrative e da validare; all'interno la
conversazione è per ora in italiano. Il marchio Evergreen Life è reso con una firma tipografica: nessun logo
ufficiale è riprodotto.

Versioni precedenti dell'ingresso: rami `archivio/ingresso-v1` (login a scheda) e `archivio/ingresso-v2-soglia`
(soglia a foglia con anelli dorati).
