# Chat di Roots — Generative UI di CLAUD-IA (simulata)

**L'interfaccia prende forma dalla conversazione**. `Chat.tsx` è la vista; le risposte sono simulate in `brain.ts`:
è qui che si collega il backend vero. All'ingresso non ci sono pannelli, menu o domande suggerite; ogni richiesta in linguaggio naturale
compone una disposizione diversa di componenti.

| File | Ruolo |
|---|---|
| `brain.ts` | Riconoscimento delle richieste **simulato** (regole su parole chiave, con contesto) → risposta in *segmenti* (chi parla, cosa dice, quali componenti mostra). |
| `blocks.tsx` + `blocks.css` | Libreria di **componenti React controllati** (ordine, tracking, scheda prodotto, fonti, linee, salute, team, grafico espandibile, percorso, obiettivi, documento ufficiale, permessi, backoffice, lingue, trasparenza, contatto umano). Nessun codice generato a runtime: il motore sceglie solo *quali* comporre. Tema via variabili CSS. |
| `useConversation.ts` | Regia: stati dell'avatar (per ora restano tutti sul riposo, vedi `src/config/claudia.ts`), testo "detto", passaggio di parola a uno specialista e ritorno a Claudia, cronologia, nuova conversazione, voce. |
| `Specialist.tsx` | Presenza degli specialisti virtuali (Elena prodotti, Luca ordini, Sofia crescita): personaggi in progettazione, mostrati come presenza luminosa astratta. Le lingue valgono per tutti. |
| `voice.ts` | Voce sintetica **generica** del browser, dichiarata come tale; non imita la voce di Claudia. |
| `data.ts` | Account simulati e dati **fittizi** (ordine, team, percorso con livelli segnaposto e "punti volume demo"). |

## Account dimostrativi
Nessun selettore di ruolo: il profilo deriva dall'account (nella versione reale lo stabilisce il backend).
- `iv@evergreen.demo` (o un'email che contiene "marco") → **Incaricato di vendita** (Marco)
- qualsiasi altra email, es. `giulia.rossi@example.com` → **Cliente** (nome dall'email)
- "Entra come ospite" → **Pubblico**

Qualsiasi password è accettata.

## Cosa si può chiedere (esempi, non mostrati nell'interfaccia)
Ordini («Dov'è il mio ordine?», «Il pacco è arrivato danneggiato» → specialista ordini) · prodotti («Cosa contiene OLife?»,
«Come si usa?», «Che prodotti avete?», «Mi consigli un prodotto?» → specialista prodotti) · salute (rimanda a medico o
farmacista) · area IV («Come va il mio team?», «A che livello sono?», «Mostrami il piano marketing» → specialista crescita,
«Quanto ho guadagnato?» → solo backoffice) · «Vorrei parlare con una persona» · «Parli inglese?» · «Chi sei?» ·
qualsiasi altra cosa → lo dice e indica il contatto umano adatto al profilo.

## Limiti dichiarati
Riconoscimento simulato; dati fittizi; ingredienti OLife da scheda pubblica Open Food Facts da validare; modalità d'uso,
piano marketing, condizioni di reso e dati economici **non** inventati (segnaposto da collegare ai documenti ufficiali).
