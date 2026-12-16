/**
 * Entrare. L'alba alle spalle di Claudia si allarga fino a diventare la luce del Command Center, il pianeta
 * scende sotto l'orizzonte e lei raggiunge il suo posto: quando la vista interna viene montata, è già
 * esattamente dove sarà. La posizione d'arrivo si misura su una copia invisibile della scena interna
 * (.th-ghost), così resta corretta su ogni schermo.
 */
const DURATION = 1350;

export function crossThreshold(root: HTMLElement, reduced: boolean): Promise<void> {
  const ghost = root.querySelector<HTMLElement>('.th-ghost');
  const target = root.querySelector<HTMLElement>('.th-ghost .cc-figure');
  const figure = root.querySelector<HTMLElement>('.th-figure');
  if (!ghost || !target || !figure) return Promise.resolve();

  const to = target.getBoundingClientRect();
  const from = figure.getBoundingClientRect();
  root.style.setProperty('--fx', `${to.left - from.left}px`);
  root.style.setProperty('--fy', `${to.top - from.top}px`);
  root.style.setProperty('--fs', `${to.height / from.height}`);

  const day = root.querySelector<HTMLElement>('.th-day');
  if (day) day.style.backgroundImage = getComputedStyle(ghost).backgroundImage;

  root.classList.add('th--cross');
  return new Promise((done) => setTimeout(done, reduced ? 400 : DURATION));
}
