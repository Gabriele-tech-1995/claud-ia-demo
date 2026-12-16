# La Soglia — esperienza di ingresso del Command Center

**Idea.** La natura incontra l'intelligenza. Due grandi anelli — la natura (un ramo con le sue foglie) e
l'intelligenza (le tacche di uno strumento) — si avvicinano; dove si sovrappongono si apre una soglia a forma di
foglia da cui filtra la luce del mondo Evergreen. Da lì Claudia si affaccia, entra, saluta e porge una foglia.
La stessa forma è il segno di CLAUD-IA ("L'Incontro"), l'indicatore di attesa, la favicon e la transizione:
entrando, la foglia si allarga fino a diventare la luce del Command Center e i due anelli diventano gli anelli
che là circondano Claudia. Il personaggio non viene mai ricreato: è lo stesso canvas che cambia posto.

**Sequenza.** apertura (2 s) → Claudia entra e saluta → invito → scelta (account / ospite) → accesso dimostrativo →
attraversamento. L'introduzione si salta con il pulsante o con Esc e non viene riproposta nella stessa scheda;
con "riduci movimento" attivo non parte.

| File | Ruolo |
|---|---|
| `Entrance.tsx` | regia della sequenza e della coreografia dell'avatar |
| `Environment.tsx` | scenografia (muro, anelli, soglia, luce, ombre, pavimento) — nessuna logica |
| `AvatarStage.tsx` | un solo canvas dell'avatar, spostato dalla soglia al Command Center |
| `AuthPanel.tsx` | scelta, accesso e registrazione dimostrativi |
| `session.ts` | sessione dimostrativa in memoria; flag "introduzione già vista" |
| `locales.ts`, `LanguagePicker.tsx` | dizionari locali per 10 lingue e selettore |
| `crossing.ts` | passaggio verso il Command Center (posizioni misurate sulla scena reale) |
| `Mark.tsx` | il segno "L'Incontro" |
| `entrance.css` | tutto lo stile; la geometria deriva da tre variabili (`--th-o`, `--th-m`, `--k`) |

**Tutto è simulato.** Qualsiasi valore non vuoto è accettato; email e password non vengono inviate né salvate
(la sessione vive in memoria e si azzera ricaricando). Il contesto Cliente / Incaricato alle vendite serve solo a
mostrare le due esperienze. Le traduzioni diverse dall'italiano sono dimostrative e da validare; all'interno la
conversazione è per ora in italiano. Il marchio Evergreen Life è reso con una firma tipografica: nessun logo
ufficiale è riprodotto.

Versione precedente dell'ingresso: tag git `ingresso-v1-prima-del-redesign`.
