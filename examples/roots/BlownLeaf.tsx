/**
 * Il gesto firma («foglia»): nella clip Claudia soffia sulla foglia che tiene in mano, ma la foglia della clip
 * sparisce appena il palmo si apre. Qui, in quell'istante, dalla sua mano parte una foglia vera (una di quelle
 * del ramo) che fluttua a lungo nell'aria e poi esce dal lato destro dello schermo, lontano dalle parole.
 * La clip non viene toccata. Con «riduci movimento» non succede nulla.
 */
import { useEffect, useRef } from 'react';
import { useAvatarEvent, type AvatarController } from '../../src/index';
import leafSrc from './assets/ramo/foglia-3.webp';

/** quando la foglia lascia la mano (s dall'inizio della clip) e dove si trova nel fotogramma (0..1) */
const AT = 2.5;
const CLIP_S = 5.08; // durata della clip
const HAND = { x: 0.585, y: 0.345 };
/** proporzioni della foglia ritagliata (larghezza/altezza) */
const RATIO = 40 / 213;

function blow() {
  const fig = document.querySelector<HTMLElement>('.th-figure');
  const root = document.querySelector<HTMLElement>('.th');
  if (!fig || !root || root.querySelector('.rs-blown')) return;
  const f = fig.getBoundingClientRect();
  const home = root.getBoundingClientRect();
  if (f.width < 10) return;
  const h = f.height * 0.1;
  const w = h * RATIO;
  const x0 = f.left + f.width * HAND.x - home.left - w / 2;
  const y0 = f.top + f.height * HAND.y - home.top - h / 2;
  const leaf = document.createElement('img');
  leaf.src = leafSrc;
  leaf.alt = '';
  leaf.className = 'rs-blown';
  Object.assign(leaf.style, { left: `${x0}px`, top: `${y0}px`, width: `${w}px`, height: `${h}px` });
  root.appendChild(leaf);

  // il soffio la solleva, poi l'aria la porta: sale e scende piano, ruota, e se ne va verso destra
  const out = home.width - x0 + h * 2; // fino a uscire del tutto dallo schermo
  const N = 48;
  const phase = Math.random() * Math.PI * 2;
  const frames = Array.from({ length: N + 1 }, (_, i) => {
    const p = i / N;
    const drift = out * (0.1 * p + 0.9 * Math.pow(p, 1.8)); // all'inizio resta vicina (ma si allontana dal viso), poi prende il vento
    const q = Math.min(1, p * 2.2);
    const lift = -h * 1.5 * q * q * (3 - 2 * q) + h * 0.9 * p; // il soffio la stacca dal palmo e la solleva piano, poi plana
    const bob = h * 0.55 * Math.sin(p * Math.PI * 5 + phase) * (0.4 + 0.6 * p);
    const sway = 18 * Math.sin(p * Math.PI * 4.2 + phase) * (1 - 0.3 * p);
    const rot = -70 + 260 * p + sway * 2.2;
    return {
      transform: `translate(${(drift + h * 0.25 * Math.sin(p * Math.PI * 3 + phase)).toFixed(1)}px, ${(lift + bob).toFixed(1)}px) rotate(${rot.toFixed(1)}deg) scale(${(0.9 + 0.25 * p).toFixed(3)})`,
      opacity: 1,
      offset: p,
    };
  });
  const anim = leaf.animate(frames, { duration: 7600, easing: 'linear', fill: 'forwards' });
  const done = () => leaf.remove();
  anim.onfinish = done;
  anim.oncancel = done;
}

export function BlownLeaf({ avatar }: { avatar: AvatarController }) {
  const raf = useRef(0);
  // si segue il tempo vero della clip (non un timer): la foglia parte esattamente quando lascia la mano
  useAvatarEvent(avatar, 'clipstart', (e) => {
    if (e.name !== 'foglia' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    cancelAnimationFrame(raf.current);
    const watch = () => {
      if (avatar.currentClip !== 'foglia') return;
      if (avatar.progress * CLIP_S >= AT) return blow();
      raf.current = requestAnimationFrame(watch);
    };
    raf.current = requestAnimationFrame(watch);
  });
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  return null;
}
