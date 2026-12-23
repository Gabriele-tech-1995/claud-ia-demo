/**
 * L'entrata di Claudia: sbircia con la testa dal bordo destro dello schermo, esce allo scoperto e cammina fino
 * al suo posto. È UNA clip («entrata», in due riprese: telefono e computer); qui c'è solo lo spostamento
 * orizzontale della figura, che segue il tempo del video fotogramma per fotogramma (niente deriva tra passi
 * e spostamento, anche se il video rallenta).
 */
import { CLAUDIA_ENTRATA as E } from '../../../src/config/claudia';

export type Ripresa = 'telefono' | 'computer';

/** valore della tabella al tempo `t` (interpolato tra due fotogrammi; oltre la fine vale l'ultimo) */
function at(tab: number[], t: number) {
  const f = Math.max(0, t * E.fps);
  const i = Math.min(tab.length - 1, Math.floor(f));
  const j = Math.min(tab.length - 1, i + 1);
  return tab[i] + (tab[j] - tab[i]) * (f - i);
}

/** true quando, al tempo `t`, è arrivata al suo posto. */
export function arrivedAt(t: number, ripresa: Ripresa) {
  return at(E[ripresa].p, t) <= 0.02;
}

/** true quando ha smesso di sbirciare e sta uscendo allo scoperto. */
export function steppedOut(t: number, ripresa: Ripresa) {
  return at(E[ripresa].p, t) < 0.98;
}

/**
 * Spostamento orizzontale (px CSS) al tempo `t` della clip. `edge` è la distanza tra il bordo destro del
 * fotogramma a riposo e il bordo destro dello schermo (positiva se il fotogramma finisce prima dello schermo);
 * `k` converte i px del fotogramma (su 720 di larghezza) in px CSS.
 * Mentre sbircia, il bordo destro del fotogramma coincide con quello dello schermo; poi la figura segue la
 * ripresa (`o`) e il resto dello scarto si assorbe lungo la camminata (`p`).
 */
export function offsetAt(t: number, edge: number, k: number, ripresa: Ripresa) {
  const r = E[ripresa];
  const o = r.o ? k * at(r.o, t) : 0;
  const oMax = r.o ? k * r.o[0] : 0;
  return o + (edge - oMax) * at(r.p, t);
}

/** Misura la figura a riposo: distanza del suo bordo destro da quello dello schermo e scala fotogramma → CSS. */
export function measure(fig: HTMLElement, stage: HTMLElement) {
  fig.style.translate = '0 0';
  const r = fig.getBoundingClientRect();
  return { edge: stage.getBoundingClientRect().right - r.right, k: r.width / 720 };
}
