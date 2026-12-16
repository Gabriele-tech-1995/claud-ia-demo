import type { SpeechFrame, Viseme } from './types';

/** Parametri articolatori per viseme: apertura mandibola, larghezza, arrotondamento. */
export const VISEME_SHAPES: Record<Viseme, { jaw: number; wide: number; round: number }> = {
  sil: { jaw: 0.0, wide: 0.0, round: 0.0 },
  PP: { jaw: 0.0, wide: 0.1, round: 0.1 },
  FF: { jaw: 0.12, wide: 0.35, round: 0.0 },
  TH: { jaw: 0.2, wide: 0.3, round: 0.0 },
  DD: { jaw: 0.25, wide: 0.35, round: 0.0 },
  kk: { jaw: 0.3, wide: 0.3, round: 0.05 },
  CH: { jaw: 0.2, wide: 0.1, round: 0.5 },
  SS: { jaw: 0.1, wide: 0.55, round: 0.0 },
  RR: { jaw: 0.25, wide: 0.2, round: 0.25 },
  aa: { jaw: 0.95, wide: 0.45, round: 0.0 },
  E: { jaw: 0.55, wide: 0.75, round: 0.0 },
  I: { jaw: 0.3, wide: 0.9, round: 0.0 },
  O: { jaw: 0.65, wide: 0.05, round: 0.85 },
  U: { jaw: 0.3, wide: 0.0, round: 1.0 },
};

export interface TimedViseme {
  /** indice del carattere nel testo */
  char: number;
  start: number; // ms
  end: number; // ms
  viseme: Viseme;
}

/** Converte un carattere (italiano) in viseme. Approssimazione grafema→viseme, sufficiente per la demo. */
function charToViseme(c: string, next: string): Viseme {
  const ch = c.toLowerCase();
  if ('aàá'.includes(ch)) return 'aa';
  if ('eèé'.includes(ch)) return 'E';
  if ('iìíy'.includes(ch)) return 'I';
  if ('oòó'.includes(ch)) return 'O';
  if ('uùú'.includes(ch)) return 'U';
  if ('mbp'.includes(ch)) return 'PP';
  if ('fv'.includes(ch)) return 'FF';
  if ('tdnl'.includes(ch)) return 'DD';
  if ('kgqh'.includes(ch)) return ch === 'g' && 'ei'.includes(next) ? 'CH' : 'kk';
  if (ch === 'c') return 'ei'.includes(next) ? 'CH' : 'kk';
  if ('sz'.includes(ch)) return 'SS';
  if (ch === 'r') return 'RR';
  if (ch === 'j' || ch === 'x' || ch === 'w') return 'CH';
  return 'sil';
}

/**
 * Costruisce una timeline di viseme dal testo, alla velocità indicata (caratteri/secondo).
 * Le pause di punteggiatura sono più lunghe, gli spazi brevi.
 */
export function buildTimeline(text: string, cps = 15): { items: TimedViseme[]; duration: number } {
  const base = 1000 / cps;
  const items: TimedViseme[] = [];
  let t = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    let d = base;
    let v: Viseme;
    if (/[.!?]/.test(c)) {
      d = base * 5;
      v = 'sil';
    } else if (/[,;:]/.test(c)) {
      d = base * 3;
      v = 'sil';
    } else if (/\s/.test(c)) {
      d = base * 0.6;
      v = 'sil';
    } else {
      v = charToViseme(c, text[i + 1] ?? '');
      if (v === 'aa' || v === 'E' || v === 'O') d = base * 1.25;
      if (v === 'sil') d = base * 0.5;
    }
    items.push({ char: i, start: t, end: t + d, viseme: v });
    t += d;
  }
  return { items, duration: t };
}

/** Trova il viseme attivo al tempo t (ricerca binaria). */
export function visemeAt(items: TimedViseme[], t: number): TimedViseme | undefined {
  let lo = 0;
  let hi = items.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (items[mid].end <= t) lo = mid + 1;
    else if (items[mid].start > t) hi = mid - 1;
    else return items[mid];
  }
  return undefined;
}

/** Smorzatore: evita scatti tra viseme consecutivi (coarticolazione semplificata). */
export class FrameSmoother {
  private cur = { jaw: 0, wide: 0, round: 0 };
  next(v: Viseme, voiced: boolean, dt: number): SpeechFrame {
    const target = VISEME_SHAPES[v];
    const k = 1 - Math.exp(-dt / 45); // costante di tempo ~45ms
    this.cur.jaw += (target.jaw - this.cur.jaw) * k;
    this.cur.wide += (target.wide - this.cur.wide) * k;
    this.cur.round += (target.round - this.cur.round) * k;
    return { viseme: v, jaw: this.cur.jaw, wide: this.cur.wide, round: this.cur.round, voiced };
  }
  reset() {
    this.cur = { jaw: 0, wide: 0, round: 0 };
  }
}
