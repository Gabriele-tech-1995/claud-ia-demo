import type { ChatMessage, ConversationEngine, EngineReply } from './types';

/**
 * ESEMPIO (non usato dalla demo): adapter verso il motore AI proprietario del CTO.
 * Il personaggio dipende solo dall'interfaccia ConversationEngine: per collegare il motore reale
 * basta implementare `ask()` e passarlo all'AvatarController al posto del MockConversationEngine.
 *
 * Contratto JSON suggerito per l'endpoint (adattabile):
 *   POST /api/claudia/ask  { text, history: [{role, text}], locale }
 *   200 -> { text, confidence: "high"|"low", source?: string, intent?: "answer"|"goodbye"|"smalltalk" }
 */
export class HttpConversationEngine implements ConversationEngine {
  readonly name = 'HttpConversationEngine';
  constructor(private endpoint: string, private locale = navigator.language) {}

  async ask(text: string, history: ChatMessage[], signal: AbortSignal): Promise<EngineReply> {
    const res = await fetch(this.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text,
        locale: this.locale,
        history: history.filter((m) => m.role !== 'system').map((m) => ({ role: m.role, text: m.text })),
      }),
      signal,
    });
    if (!res.ok) throw new Error(`Motore AI: HTTP ${res.status}`);
    const data = await res.json();
    return {
      text: String(data.text ?? ''),
      confidence: data.confidence === 'low' ? 'low' : 'high',
      source: data.source,
      intent: data.intent,
    };
  }
}
