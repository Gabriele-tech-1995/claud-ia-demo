/**
 * Applica l'atmosfera dell'ora alla radice del mondo, come variabili CSS `--a-…`.
 * Vale dall'ingresso in poi. Le variabili sono dichiarate con @property in `atmosphere.css`, quindi ogni cambio sfuma;
 * `data-tone` (chiaro/scuro) serve alle poche regole che cambiano del tutto tra giorno e sera.
 */
import { useEffect, useMemo, type RefObject } from 'react';
import type { Clock } from './clock';
import { atmosphereAt, cssVars, type Atmosphere } from './phases';
import { seasonMood, seasonOf } from './season';

export function useAtmosphere(root: RefObject<HTMLElement | null>, clock: Clock): Atmosphere {
  // un passo ogni due minuti circa: abbastanza fine da non vedersi, abbastanza raro da non pesare
  const step = Math.round(clock.hour * 30) / 30;
  const atm = useMemo(() => atmosphereAt(step, clock.sun), [step, clock.sun]);
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const vars = cssVars(atm.tokens);
    for (const [name, value] of Object.entries(vars)) el.style.setProperty(name, value);
    el.dataset.atm = atm.mix < 0.5 ? atm.from : atm.to;
    el.dataset.tone = atm.tokens.dark ? 'scuro' : 'chiaro';
    // quali parti dell'ambiente vivo servono adesso: le altre non vengono nemmeno disegnate
    const t = atm.tokens;
    el.dataset.amb = [t.stars > 0.01 && 'stelle', t.flies > 0.01 && 'lucciole', t.fog[3] > 0.01 && 'foschia'].filter(Boolean).join(' ');
  }, [root, atm]);
  // la stagione pesa sull'ambiente vivo (lucciole, foschia, uccelli, brezza)
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const lat = clock.where.place.lat;
    const mood = seasonMood(clock.date, lat);
    el.dataset.season = seasonOf(clock.date, lat);
    el.dataset.emisfero = clock.where.hemisphere;
    for (const [name, value] of Object.entries(mood)) el.style.setProperty(`--s-${name}`, String(value));
  }, [root, clock.date, clock.where]);
  return atm;
}
