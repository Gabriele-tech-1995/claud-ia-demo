/**
 * L'entrata di Claudia: si affaccia dal bordo sinistro dello schermo, esce allo scoperto e cammina fino al
 * banco. È UNA clip («entrata»); qui c'è solo lo spostamento orizzontale della figura, che segue il tempo
 * del video fotogramma per fotogramma (niente deriva tra passi e spostamento, anche se il video rallenta).
 */
import { CLAUDIA_ENTRATA as E } from '../../../src/config/claudia';

/** Fotogramma della camminata generata mostrato al tempo `t` della clip. */
function walkFrame(t: number) {
  const c = t * 24 - E.peek * 24;
  if (c <= 0) return 0;
  return c < 2 * E.slow ? c / 2 : c - E.slow;
}

/** Posizione (px del fotogramma) del bordo dietro cui si affaccia, al tempo `t`. */
function cutAt(t: number) {
  const f = walkFrame(t);
  if (f <= 0) return E.cut[0][1];
  for (let i = 1; i < E.cut.length; i++) {
    const [f1, c1] = E.cut[i];
    const [f0, c0] = E.cut[i - 1];
    if (f <= f1) return c0 + ((c1 - c0) * (f - f0)) / (f1 - f0);
  }
  return 0;
}

const easeOut = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 - (1 - t) ** 3);
/** curva di Bézier come la cubic-bezier() dei CSS */
function bezier(x1: number, y1: number, x2: number, y2: number) {
  const c = (a: number, b: number, t: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 30; i++) {
      const m = (lo + hi) / 2;
      if (c(x1, x2, m) < x) lo = m;
      else hi = m;
    }
    return c(y1, y2, (lo + hi) / 2);
  };
}
const walkEase = bezier(0.37, 0, 0.42, 1);
const span = (t: number, a: number, b: number) => (t - a) / (b - a);

/** true quando, al tempo `t`, è arrivata al banco. */
export const arrivedAt = (t: number) => walkFrame(t) >= E.walkTo;

/**
 * Spostamento orizzontale (px CSS) al tempo `t` della clip. `edge` (≤ 0) è la distanza tra il bordo sinistro
 * dello schermo e quello del fotogramma; `k` converte i px del fotogramma (su 1080 di larghezza) in px CSS.
 */
export function offsetAt(t: number, edge: number, k: number) {
  const walk = Math.min(0, edge) * (1 - walkEase(span(walkFrame(t), E.walkFrom, E.walkTo))) - k * cutAt(t);
  if (t < E.empty) return walk - k * E.hidden;
  if (t < E.peek) return walk - k * E.hidden * (1 - easeOut(span(t, E.empty, E.peek)));
  return walk;
}

/** Misura la figura a riposo: distanza dal bordo sinistro dello schermo e scala fotogramma → CSS. */
export function measure(fig: HTMLElement, stage: HTMLElement) {
  fig.style.translate = '0 0';
  const r = fig.getBoundingClientRect();
  return { edge: stage.getBoundingClientRect().left - r.left, k: r.width / 1080 };
}
