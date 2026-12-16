/**
 * Attraversare la soglia. L'apertura a foglia si allarga fino a diventare la luce del Command Center, i due
 * anelli si ricompongono negli anelli che là circondano Claudia e lei raggiunge il suo posto: quando la vista
 * interna viene montata, tutto è già esattamente dove sarà. Le posizioni d'arrivo si misurano su una copia
 * invisibile della scena interna (.th-ghost), così restano corrette su ogni schermo.
 */
const DURATION = 1350;

export function crossThreshold(root: HTMLElement, reduced: boolean): Promise<void> {
  const q = <T extends HTMLElement | SVGElement>(sel: string) => root.querySelector<T>(sel);
  const ghost = q<HTMLElement>('.th-ghost');
  const figure = q<HTMLElement>('.th-figure');
  if (!ghost || !figure) return Promise.resolve();

  const to = q<HTMLElement>('.th-ghost .cc-figure')!.getBoundingClientRect();
  const from = figure.getBoundingClientRect();
  root.style.setProperty('--fx', `${to.left - from.left}px`);
  root.style.setProperty('--fy', `${to.top - from.top}px`);
  root.style.setProperty('--fs', `${to.height / from.height}`);

  // i due anelli diventano il primo e il terzo anello della scena interna
  const pairs: [string, string][] = [
    ['.th-ring--n', '.th-ghost .ring--1'],
    ['.th-ring--i', '.th-ghost .ring--3'],
  ];
  for (const [ringSel, targetSel] of pairs) {
    const ring = q<SVGElement>(ringSel);
    const target = q<HTMLElement>(targetSel)?.getBoundingClientRect();
    if (!ring || !target) continue;
    const now = ring.getBoundingClientRect();
    // si parte dai valori attuali in pixel, così la transizione ha un inizio e una fine confrontabili
    Object.assign(ring.style, { left: `${now.left}px`, top: `${now.top}px`, width: `${now.width}px`, height: `${now.height}px` });
    void ring.getBoundingClientRect();
    Object.assign(ring.style, { left: `${target.left}px`, top: `${target.top}px`, width: `${target.width}px`, height: `${target.height}px` });
  }

  const day = q<HTMLElement>('.th-day');
  if (day) day.style.backgroundImage = getComputedStyle(ghost).backgroundImage;

  root.classList.add('th--cross');
  return new Promise((done) => setTimeout(done, reduced ? 400 : DURATION));
}
