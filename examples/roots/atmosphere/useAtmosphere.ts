/**
 * Applica l'atmosfera dell'ora alla radice del mondo, come variabili CSS `--a-…`.
 * Attiva solo dopo l'accesso: l'ingresso resta nella sua luce del mattino, approvata.
 * Le variabili sono dichiarate con @property in `atmosphere.css`, quindi ogni cambio (anche l'accesso) sfuma.
 */
import { useEffect, useMemo, type RefObject } from 'react';
import type { Clock } from './clock';
import { atmosphereAt, cssVars, type Atmosphere } from './phases';

export function useAtmosphere(root: RefObject<HTMLElement>, clock: Clock, active: boolean): Atmosphere {
  // un passo ogni due minuti circa: abbastanza fine da non vedersi, abbastanza raro da non pesare
  const step = Math.round(clock.hour * 30) / 30;
  const atm = useMemo(() => atmosphereAt(step, clock.sun), [step, clock.sun]);
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const vars = cssVars(atm.tokens);
    for (const [name, value] of Object.entries(vars)) active ? el.style.setProperty(name, value) : el.style.removeProperty(name);
    el.dataset.atm = active ? (atm.mix < 0.5 ? atm.from : atm.to) : 'ingresso';
    el.dataset.tone = active && atm.tokens.dark ? 'scuro' : 'chiaro';
  }, [root, atm, active]);
  return atm;
}
