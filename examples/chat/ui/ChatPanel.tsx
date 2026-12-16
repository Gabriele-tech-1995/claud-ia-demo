/**
 * Pannello conversazione condiviso dalle due esperienze (A e B). Lo stile è dato dalla classe `theme`.
 * Regole dal registro idee: dichiarazione esplicita "assistente virtuale (IA)" (AI Act art. 50),
 * fonte sotto ogni risposta, nessun chip di domande suggerite, mobile-first.
 */
import { forwardRef, useLayoutEffect, useRef } from 'react';
import type { AvatarController } from '../core/controller';
import { useChatInput, useControllerSnapshot } from '../core/react';
import './chat.css';

interface Props {
  controller: AvatarController;
  theme: 'cinema' | 'carta';
  compact?: boolean;
}

export const ChatPanel = forwardRef<HTMLElement, Props>(function ChatPanel({ controller, theme, compact }, ref) {
  const { state, messages } = useControllerSnapshot(controller);
  const input = useChatInput(controller);
  const threadRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = threadRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, state]);

  return (
    <section ref={ref} className={`chat chat--${theme} ${compact ? 'chat--compact' : ''}`} aria-label="Conversazione con l'assistente virtuale">
      <header className="chat-head">
        <div className="chat-id">
          <span className="chat-dot" data-state={state} aria-hidden />
          <div>
            <strong>CLAUD-IA</strong>
            <small>Assistente virtuale · intelligenza artificiale</small>
          </div>
        </div>
        <span className="chat-badge" title="Stai parlando con un sistema di intelligenza artificiale, non con una persona">
          IA
        </span>
      </header>

      <div className="chat-thread" ref={threadRef}>
        {messages.length === 0 && (
          <p className="chat-empty">La conversazione apparirà qui. Le risposte di questa demo sono simulate.</p>
        )}
        {messages.map((m) => {
          if (m.role === 'user')
            return (
              <div key={m.id} className="msg msg--user">
                <p>{m.text}</p>
              </div>
            );
          const done = m.visibleChars >= m.text.length;
          return (
            <div key={m.id} className={`msg msg--ai k-${m.kind ?? 'normal'}`}>
              <p aria-hidden={!done || undefined}>
                {m.text.slice(0, m.visibleChars)}
                {!done && <span className="msg-caret" />}
              </p>
              {done && m.source && <footer>Fonte · {m.source}</footer>}
            </div>
          );
        })}
        {state === 'THINKING' && (
          <div className="msg msg--ai msg--thinking" role="status" aria-label="CLAUD-IA sta elaborando">
            <i />
            <i />
            <i />
          </div>
        )}
      </div>

      {/* annuncio per lettori di schermo: solo il testo completo, una volta (non ogni carattere della macchina da scrivere) */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {(() => {
          const last = [...messages].reverse().find((m) => m.role !== 'user');
          return last && last.visibleChars >= last.text.length
            ? `CLAUD-IA: ${last.text}${last.source ? ` Fonte: ${last.source}` : ''}`
            : '';
        })()}
      </div>

      <form
        className="chat-input"
        onSubmit={(e) => {
          e.preventDefault();
          input.submit();
        }}
      >
        <input
          data-testid="chat-input"
          value={input.text}
          placeholder="Scrivi a CLAUD-IA…"
          aria-label="Scrivi un messaggio all'assistente virtuale"
          autoComplete="off"
          enterKeyHint="send"
          onChange={(e) => input.onChange(e.target.value)}
        />
        <button type="submit" aria-label="Invia" disabled={!input.text.trim()}>
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
            <path d="M4 12h13M12 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </form>
      <p className="chat-legal">Demo: risposte simulate, nessun dato Evergreen Life collegato. Aspetto ispirato a Claudia Pesle, con il suo consenso; voce sintetica e risposte non sono sue.</p>
    </section>
  );
});
