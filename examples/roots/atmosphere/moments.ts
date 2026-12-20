/**
 * I momenti del paesaggio: rari, credibili, mai uno spettacolo continuo.
 *   stormo  — di giorno, un piccolo gruppo di uccelli lontani attraversa il cielo
 *   folata  — una raffica attraversa i rami (più marcata del vento di fondo) e porta via una foglia
 *   stella  — col buio vero, molto di rado, una stella cadente breve e bassa sull'orizzonte
 * Il calendario sceglie attese casuali tra un minimo e un massimo, pesate da quanto l'ora lo permette (token
 * `birds`, `breeze`, `stars`) e dalla stagione; si ferma quando la pagina è nascosta e con meno movimento.
 * Chi vuole far accadere un momento (la regia di Claudia, la modalità presentazione) chiama `emitMomento`.
 * Il paesaggio (Ambient.tsx) ascolta l'evento `roots:momento` e lo disegna.
 */
import type { Momento, MomentoEvent } from '../direction/Regia';

export const MOMENTI: Record<Momento, { everyS: readonly [number, number]; weight: (e: MomentiEnv) => number }> = {
  stormo: { everyS: [70, 160], weight: (e) => e.birds },
  folata: { everyS: [55, 140], weight: (e) => (e.breeze > 0.3 ? e.breeze : 0) },
  // una stella cadente è un evento: al massimo una ogni 3 minuti abbondanti, e solo con il cielo davvero scuro
  stella: { everyS: [200, 420], weight: (e) => (e.stars > 0.6 ? 1 : 0) },
};

export interface MomentiEnv {
  birds: number;
  breeze: number;
  stars: number;
}

export const MOMENTO_EVENT = 'roots:momento';

export function emitMomento(m: MomentoEvent) {
  window.dispatchEvent(new CustomEvent<MomentoEvent>(MOMENTO_EVENT, { detail: m }));
}

export function onMomento(fn: (m: MomentoEvent) => void): () => void {
  const h = (e: Event) => fn((e as CustomEvent<MomentoEvent>).detail);
  window.addEventListener(MOMENTO_EVENT, h);
  return () => window.removeEventListener(MOMENTO_EVENT, h);
}

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/** Il calendario: un timer per tipo di momento. `env` viene letto ogni volta (l'ora cambia). */
export class Calendario {
  private timers = new Map<Momento, ReturnType<typeof setTimeout>>();
  private stopped = false;

  constructor(private env: () => MomentiEnv) {}

  start() {
    if (reducedMotion()) return;
    (Object.keys(MOMENTI) as Momento[]).forEach((k) => this.plan(k, true));
  }

  private plan(kind: Momento, first = false) {
    if (this.stopped) return;
    const [a, b] = MOMENTI[kind].everyS;
    const w = MOMENTI[kind].weight(this.env());
    // se l'ora non lo permette si ricontrolla tra un minuto; più è permesso, più l'attesa si accorcia
    const wait = w <= 0.05 ? 60 : ((first ? 0.45 : 1) * (a + Math.random() * (b - a))) / Math.max(0.4, Math.min(1.2, w));
    this.timers.set(
      kind,
      setTimeout(() => {
        if (!document.hidden && MOMENTI[kind].weight(this.env()) > 0.05) emitMomento({ kind, side: Math.random() < 0.5 ? 'l' : 'r', reason: 'calendario' });
        this.plan(kind);
      }, wait * 1000),
    );
  }

  stop() {
    this.stopped = true;
    this.timers.forEach((t) => clearTimeout(t));
    this.timers.clear();
  }
}
