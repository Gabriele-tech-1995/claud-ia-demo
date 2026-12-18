/**
 * Anteprima dell'animazione di ingresso del personaggio master definitivo nella scena di Roots.
 * Regia (come l'ingresso online, ma camminando): dal bordo sinistro si affaccia subito con metà busto e una mano
 * appoggiata al bordo, sorride, poi esce e cammina, si ferma dietro il banco, saluta e torna alla posa neutra.
 * Una sola clip (pezzi generati e raccordati sullo stesso fotogramma del master). Lo spostamento orizzontale
 * della figura segue il tempo del video fotogramma per fotogramma (anche rallentato o se il video si ferma).
 * Si ripete, si rallenta (0,5× e 0,25×) e si salta interagendo con la pagina: il modulo di prova resta sempre
 * utilizzabile. Solo dimostrazione: nessun dato raccolto, salvato o inviato.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { ClaudiaAvatar } from '../../src/index';
import { AvatarController } from '../../src/controller/AvatarController';
import { createClaudiaConfig } from '../../src/config/claudia';
import type { CharacterDefinition } from '../../src/config/types';
import { Scene } from '../roots/Scene';

const HD = location.hash === '#hd' || (location.hash !== '#720' && window.matchMedia('(min-width: 1024px)').matches);
const BASE = './clips' + (HD ? '/hd' : '');

/** Tempi della clip, in secondi. */
const EMPTY = 2 / 24; // scena vuota (brevissima: si affaccia subito)
const PEEK = 20 / 24; // fine della comparsa dal bordo sinistro: da qui parte la clip generata
/** I primi 24 fotogrammi della clip generata (lei che sbircia) sono montati a metà velocità. */
const SLOW = 24;
/** Fotogramma della clip generata (camminata) mostrato al tempo `t`. */
function walkFrame(t: number) {
  const c = t * 24 - PEEK * 24;
  if (c <= 0) return 0;
  return c < 2 * SLOW ? c / 2 : c - SLOW;
}
const WALK_FROM = 60; // fotogramma della camminata: il corpo è ormai uscito dal bordo, parte lo spostamento
const WALK_TO = 100; // arrivo dietro il banco
/** Spostamento in pixel del fotogramma (1080 di larghezza) per averla tutta oltre il bordo sinistro. */
const HIDDEN = 480;
/** Nella clip il corpo è tagliato da un bordo verticale (dietro cui si affaccia) a ~98 px del fotogramma:
 *  la figura viene spostata in modo che quel taglio coincida col bordo dello schermo, e lo segue mentre
 *  esce allo scoperto. Coppie [fotogramma della camminata, posizione del taglio], misurate sulla clip. */
const CUT: [number, number][] = [[0, 98], [46, 92], [48, 88], [50, 82], [52, 76], [54, 66], [56, 52], [58, 40], [60, 24], [62, 16], [68, 0]];
function cutAt(t: number) {
  const f = walkFrame(t);
  if (f <= 0) return CUT[0][1];
  for (let i = 1; i < CUT.length; i++) {
    const [f1, c1] = CUT[i];
    const [f0, c0] = CUT[i - 1];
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

/** Spostamento orizzontale (px CSS) al tempo `t` della clip. `edge` (≤ 0) porta il bordo sinistro del
 *  fotogramma, dietro cui lei si affaccia, sul bordo sinistro della scena; `k` converte i pixel del fotogramma (riferiti a 1080 di larghezza)
 *  in pixel CSS. Durante la camminata la figura raggiunge il suo posto seguendo i passi della clip. */
function offsetAt(t: number, edge: number, k: number) {
  const walk = Math.min(0, edge) * (1 - walkEase(span(walkFrame(t), WALK_FROM, WALK_TO))) - k * cutAt(t);
  if (t < EMPTY) return walk - k * HIDDEN;
  if (t < PEEK) return walk - k * HIDDEN * (1 - easeOut(span(t, EMPTY, PEEK)));
  return walk;
}

const character: CharacterDefinition<never> = {
  id: 'claudia-ingresso',
  ariaLabel: 'CLAUD-IA, assistente virtuale di Evergreen Life: personaggio animato generato con intelligenza artificiale',
  cues: {},
  config: createClaudiaConfig(
    [
      { name: 'ingresso', src: `${BASE}/ingresso.mp4`, preload: 'eager' },
      { name: 'riposo', src: `${BASE}/riposo.mp4`, preload: 'eager' },
    ],
    {
      ...(HD ? { frameWidth: 1080, frameHeight: 1920 } : {}),
      choreography: {
        intro: 'ingresso', greet: 'riposo', idle: 'riposo', life: ['riposo'], lifeMinMs: 0, lifeMaxMs: 0,
        listen: 'riposo', think: 'riposo', talk: ['riposo'], uncertain: 'riposo', error: 'riposo', goodbye: 'riposo',
        signature: undefined, uncertainRate: 1,
      },
    },
  ),
};

const SPEEDS = [1, 0.5, 0.25];

export function Ingresso() {
  const [ctl] = useState(() => new AvatarController(character.config, { lazyStrategy: 'idle' }));
  const [speed, setSpeed] = useState(1);
  const [phase, setPhase] = useState<'entering' | 'done'>('entering');
  const run = useRef(0);
  const fig = useRef<HTMLDivElement>(null);
  const geo = useRef({ edge: 0, k: 1 });
  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  /** Distanza tra il bordo sinistro della scena e quello del fotogramma, e scala fotogramma → CSS. */
  const measure = () => {
    const el = fig.current;
    const stage = el?.closest('.ig-stage');
    if (!el || !stage) return { edge: 0, k: 1 };
    el.style.translate = '0 0';
    const r = el.getBoundingClientRect();
    return { edge: stage.getBoundingClientRect().left - r.left, k: r.width / 1080 };
  };

  const start = useCallback(
    async (rate: number) => {
      const id = ++run.current;
      const el = fig.current;
      setPhase('entering');
      phaseRef.current = 'entering';
      const { edge, k } = measure();
      geo.current = { edge, k };
      if (el) {
        el.style.transition = 'none';
        el.style.translate = `${offsetAt(0, edge, k)}px 0`;
      }
      // blank: canvas vuoto finché non c'è il primo fotogramma dell'ingresso (niente posa di riposo a schermo)
      const walk = ctl.play('ingresso', { rate, crossfade: 0, blank: true });
      const out = await walk;
      if (id !== run.current || out !== 'ended') return;
      if (el) el.style.translate = '0 0';
      // posa neutra ufficiale (la clip finisce esattamente su questo fotogramma)
      void ctl.loop('riposo', { crossfade: 0 });
      setPhase('done');
    },
    [ctl],
  );

  // la figura segue il tempo del video: nessuna deriva tra passi e spostamento, a qualsiasi velocità
  useEffect(
    () =>
      ctl.on('frame', ({ name, time }) => {
        const el = fig.current;
        if (!el || name !== 'ingresso' || phaseRef.current !== 'entering') return;
        const { edge, k } = geo.current;
        el.style.translate = `${offsetAt(time, edge, k).toFixed(2)}px 0`;
      }),
    [ctl],
  );

  /** Qualsiasi interazione con la pagina salta l'ingresso: lei è subito al suo posto, in posa neutra. */
  const skip = useCallback(() => {
    if (phase !== 'entering') return;
    run.current++;
    phaseRef.current = 'done';
    const el = fig.current;
    if (el) {
      el.style.transition = 'translate 0.35s ease-out';
      el.style.translate = '0 0';
    }
    void ctl.loop('riposo', { crossfade: 300 });
    setPhase('done');
  }, [ctl, phase]);

  useEffect(() => {
    void start(1);
  }, [start]);

  return (
    <div className="ig" data-phase={phase} onPointerDown={skip} onKeyDown={skip}>
      <div className="ig-stage">
        <div className="th th--roots blk-scope blk-scope--light" data-view="entrance" data-at="place" data-clear="1">
          <Scene>
            <div className="th-figure">
              <div ref={fig} className="ig-move">
                <ClaudiaAvatar controller={ctl} character={character} style={{ width: '100%', height: '100%' }} />
              </div>
            </div>
          </Scene>
        </div>
      </div>

      <form className="ig-login" onSubmit={(e) => e.preventDefault()} aria-label="Accesso di prova">
        <p className="ig-demo">Demo · CLAUD-IA è un'assistente virtuale, il personaggio è generato con IA. Nessun dato viene raccolto.</p>
        <label>
          <span>E-mail (prova)</span>
          <input type="text" inputMode="email" autoComplete="off" placeholder="nome@esempio.it" />
        </label>
        <button type="submit">Accedi (demo)</button>
      </form>

      <nav className="ig-bar" aria-label="Comandi dell'anteprima" onPointerDown={(e) => e.stopPropagation()}>
        <button onClick={() => void start(speed)}>Ripeti</button>
        {SPEEDS.map((s) => (
          <button key={s} aria-pressed={speed === s} onClick={() => { setSpeed(s); void start(s); }}>{s === 1 ? '1×' : `${s}×`}</button>
        ))}
        <a href={HD ? '#720' : '#hd'} onClick={(e) => { e.preventDefault(); location.hash = HD ? '720' : 'hd'; location.reload(); }}>{HD ? 'HD' : '720'}</a>
      </nav>
    </div>
  );
}
