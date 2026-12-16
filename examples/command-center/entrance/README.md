# Orizzonte — esperienza di ingresso del Command Center

**Idea.** Il mondo Evergreen, visto dal futuro. L'orizzonte di un pianeta verde all'alba; alle spalle di Claudia
una grande foglia d'olivo fatta di luce, le cui nervature si diramano come una rete di nodi: la natura che si fa
intelligenza. Le dieci lingue sono punti di luce lungo l'orizzonte. Colore di marca: il verde `#315f23` del
backoffice Evergreen; nessun oro. La stessa foglia a rete è il segno di CLAUD-IA, la favicon e l'indicatore di
attesa. Entrando, l'alba si allarga fino a diventare la luce del Command Center, il pianeta scende sotto
l'orizzonte e Claudia raggiunge il suo posto senza mai sparire: è lo stesso canvas che cambia posto.

**Sequenza.** sorge il pianeta e cresce la foglia (2 s) → Claudia prende forma nella luce e saluta → invito →
scelta (account / ospite) → accesso dimostrativo → ingresso. L'introduzione si salta con il pulsante o con Esc e
non viene riproposta nella stessa scheda; con "riduci movimento" attivo non parte.

| File | Ruolo |
|---|---|
| `Entrance.tsx` | regia della sequenza e della coreografia dell'avatar |
| `Environment.tsx` | scenografia (cielo, alba, pianeta, foglia di luce) — nessuna logica |
| `AvatarStage.tsx` | un solo canvas dell'avatar, spostato dalla soglia al Command Center |
| `AuthPanel.tsx` | scelta, accesso e registrazione dimostrativi |
| `session.ts` | sessione dimostrativa in memoria; flag "introduzione già vista" |
| `locales.ts`, `LanguageHorizon.tsx`, `LanguagePicker.tsx` | dizionari locali per 10 lingue; punti sull'orizzonte (schermi larghi) e menu (smartphone) |
| `crossing.ts` | passaggio verso il Command Center (posizioni misurate sulla scena reale) |
| `Mark.tsx` | il segno di CLAUD-IA: la foglia a rete |
| `entrance.css` | tutto lo stile; la geometria deriva da poche variabili (`--k`, `--px`, `--hy`, `--R`) |

**Tutto è simulato.** Qualsiasi valore non vuoto è accettato; email e password non vengono inviate né salvate
(la sessione vive in memoria e si azzera ricaricando). Il contesto Cliente / Incaricato alle vendite serve solo a
mostrare le due esperienze. Le traduzioni diverse dall'italiano sono dimostrative e da validare; all'interno la
conversazione è per ora in italiano. Il marchio Evergreen Life è reso con una firma tipografica: nessun logo
ufficiale è riprodotto.

Versioni precedenti dell'ingresso: tag git `ingresso-v1-prima-del-redesign` (login a scheda) e
`ingresso-v2-soglia` (soglia a foglia con anelli dorati).
