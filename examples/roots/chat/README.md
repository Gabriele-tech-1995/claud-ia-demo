# chat/

La vista dopo l'accesso di Roots. **La chat non è ancora collegata.**

| File | Cosa fa |
| --- | --- |
| `Chat.tsx` | Saluto per nome e ora del giorno, casella per scrivere, lingua, account ed uscita. CLAUD-IA risponde solo al saluto («ciao…»); a ogni altro messaggio compare l'avviso «La chat non è ancora attiva». Cronologia dei messaggi (solo in questa finestra). |
| `data.ts` | Sessione dimostrativa: nome di cortesia e profilo ricavati dall'email; nulla viene salvato o inviato. |
| `brand.tsx` | Icone. |
| `chat.css` | Struttura della vista; l'aspetto è in `../skin.css`. |

## Da collegare (sviluppatore senior)

- `Chat` riceve `onSend(text)`: da lì parte la chiamata al servizio reale e la visualizzazione delle risposte.
- Claudia oggi resta nel riposo. Le animazioni per la conversazione (ascolto, spiegazione, sorriso, errore) si richiamano con
  `useAvatarCues(avatar, CLAUDIA_CUE_RULES).trigger(...)`: vedi `docs/CONSEGNE.md` §2b.
