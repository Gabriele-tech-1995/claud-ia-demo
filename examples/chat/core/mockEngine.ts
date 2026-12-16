import type { ChatMessage, ConversationEngine, EngineReply } from './types';

/**
 * Motore conversazionale SIMULATO, solo per la demo.
 * Regola: NON inventa informazioni commerciali, scientifiche o salutistiche.
 * Ogni risposta dichiara di essere dimostrativa. In produzione questa classe viene sostituita
 * da un adapter verso il motore AI proprietario (vedi src/core/httpEngine.example.ts).
 *
 * Parole chiave utili durante la riunione:
 *   "chi sei"            -> presentazione trasparente (assistente virtuale, non la CEO)
 *   "prodotto", "prezzo", "ingredienti", "integratore" -> risposta INCERTA (manca la fonte) + contatto umano
 *   "errore"             -> simula un guasto del motore (stato ERROR)
 *   "ciao" / "arrivederci" / "a presto" -> congedo (stato GOODBYE)
 */
export class MockConversationEngine implements ConversationEngine {
  readonly name = 'MockConversationEngine (risposte simulate)';

  constructor(private latency: [number, number] = [1100, 2000]) {}

  async ask(text: string, _history: ChatMessage[], signal: AbortSignal): Promise<EngineReply> {
    const t = text.toLowerCase().trim();
    await wait(this.latency[0] + Math.random() * (this.latency[1] - this.latency[0]), signal);

    if (/\berror[ei]?\b|\bguasto\b|\bcrash\b/.test(t)) {
      throw new Error('Simulazione: il motore conversazionale non ha risposto (timeout 30s).');
    }
    if (/\b(arrivederci|a presto|addio|bye|buonanotte)\b/.test(t) || /^ciao[!. ]*$/.test(t)) {
      return {
        intent: 'goodbye',
        confidence: 'high',
        gesture: 'wave',
        text: 'È stato un piacere! Quando vuoi, sono qui. A presto!',
      };
    }
    if (/chi sei|cosa sei|sei (vera|reale|claudia)|come ti chiami/.test(t)) {
      return {
        intent: 'smalltalk',
        confidence: 'high',
        gesture: 'open-hands',
        text:
          'Sono CLAUD-IA, l\'assistente virtuale di Evergreen Life. Il mio personaggio è ispirato a Claudia, ma non sono lei: ' +
          'sono un\'intelligenza artificiale e rispondo solo con le informazioni che l\'azienda mi mette a disposizione.',
        source: 'Dichiarazione di trasparenza (AI Act, art. 50)',
      };
    }
    if (/prodott|prezz|ingredient|integrator|benefic|dosagg|costo|ordin|spedizion|piano marketing|guadagn/.test(t)) {
      return {
        intent: 'answer',
        confidence: 'low',
        gesture: 'shrug',
        text:
          'Su questo preferisco non improvvisare: in questa demo non sono ancora collegata alle fonti ufficiali. ' +
          'Nella versione reale ti risponderei solo con le informazioni approvate, oppure ti indicherei a chi rivolgerti, ' +
          'come il servizio clienti o il tuo sponsor.',
        source: 'Nessuna fonte disponibile nella demo → contatto umano',
      };
    }
    if (/^(ciao|salve|buongiorno|buonasera|hey|ehi)\b/.test(t)) {
      return {
        intent: 'smalltalk',
        confidence: 'high',
        gesture: 'nod',
        text: 'Ciao! Che piacere sentirti. Scrivimi pure la tua domanda: ti mostro come reagisco mentre ci penso e mentre ti rispondo.',
      };
    }
    const variants = [
      'Bella domanda! Questa è una risposta dimostrativa: nella versione reale il testo arriverà dal motore AI di Evergreen Life, ' +
        'con la fonte indicata qui sotto. Intanto puoi osservare come cambio espressione e come gesticolo mentre parlo.',
      'Ti rispondo volentieri. In questo prototipo le risposte sono simulate, quindi non ti do informazioni sui prodotti: ' +
        'qui conta come mi muovo, come ti ascolto e come torno a riposo quando ho finito.',
      'Ci sono! Questa risposta è finta, ma il comportamento è quello vero: ti ho ascoltato, ci ho pensato e adesso ti parlo. ' +
        'Quando il motore del CTO sarà collegato, cambierà solo il contenuto.',
    ];
    return {
      intent: 'answer',
      confidence: 'high',
      gesture: (['explain', 'open-hands', 'emphasis'] as const)[Math.floor(Math.random() * 3)],
      text: variants[Math.floor(Math.random() * variants.length)],
      source: 'Risposta dimostrativa · nessuna fonte ELP collegata',
    };
  }
}

function wait(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const id = setTimeout(resolve, ms);
    signal.addEventListener('abort', () => {
      clearTimeout(id);
      reject(new DOMException('aborted', 'AbortError'));
    });
  });
}
