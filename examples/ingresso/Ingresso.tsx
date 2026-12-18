/**
 * Anteprima dell'animazione di ingresso del personaggio master definitivo nella scena di Roots.
 * Regia: scena vuota; dal bordo destro compare piano solo la testa (spalle e busto restano dietro il bordo),
 * sorride, una breve pausa, poi entra camminando, si ferma dietro il banco, saluta e torna alla posa neutra.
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
const EMPTY = 2 / 24; // scena vuota (brevissima: la testa inizia subito ad affacciarsi)
const PEEK = 14 / 24; // fine dell'affaccio della testa: da qui parte la camminata generata
const WALK_FROM = PEEK + 1.3; // il corpo inizia a spostarsi verso sinistra
const WALK_TO = PEEK + 5.4; // arrivo dietro il banco
const OUT_FROM = PEEK + 18 / 24; // dopo il sorriso e la pausa esce da dietro il bordo
const OUT_TO = PEEK + 1.75;
/** Spostamenti in pixel del fotogramma (1080 di larghezza): tutta nascosta, poi solo la testa visibile. */
const HIDDEN = 430;
const HEAD_ONLY = 120;

const smooth = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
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

/** Spostamento verso destra (px CSS) al tempo `t` della clip: `edge` porta il bordo del fotogramma sul bordo
 *  della scena, `k` converte i pixel del fotogramma in pixel CSS. */
function offsetAt(t: number, edge: number, k: number) {
  // se il fotogramma sporge oltre la scena (edge < 0) la differenza si recupera nell'uscita da dietro il bordo,
  // mai con uno spostamento verso destra durante la camminata
  const walk = Math.max(0, edge) * (1 - walkEase(span(t, WALK_FROM, WALK_TO)));
  const neg = Math.min(0, edge);
  if (t < EMPTY) return walk + neg + k * HIDDEN;
  if (t < PEEK) return walk + neg + k * (HIDDEN + (HEAD_ONLY - HIDDEN) * easeOut(span(t, EMPTY, PEEK)));
  return walk + (neg + k * HEAD_ONLY) * (1 - smooth(span(t, OUT_FROM, OUT_TO)));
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

  /** Distanza tra il bordo destro del fotogramma e il bordo destro della scena, e scala fotogramma → CSS. */
  const measure = () => {
    const el = fig.current;
    const stage = el?.closest('.ig-stage');
    if (!el || !stage) return { edge: 0, k: 1 };
    el.style.translate = '0 0';
    const r = el.getBoundingClientRect();
    return { edge: stage.getBoundingClientRect().right - r.right, k: r.width / ctl.frameWidth };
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
