/**
 * Anteprima dell'animazione di ingresso del personaggio master definitivo nella scena di Roots.
 * Regia: si affaccia dal bordo destro, entra camminando, si ferma dietro il banco, saluta e torna alla posa
 * neutra. Una sola clip (due pezzi generati e raccordati sullo stesso fotogramma del master).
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

/** Nella clip la camminata (spostamento del corpo verso sinistra) va da qui a qui, in secondi. */
const WALK_FROM = 1.3;
const WALK_TO = 5.4;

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
  const timer = useRef<number>();

  /** Distanza tra il bordo destro del fotogramma e il bordo destro della scena: all'inizio il bordo della clip
   *  (dietro cui lei è nascosta) coincide con il bordo dello schermo; il resto lo copre camminando. */
  const edgeOffset = () => {
    const el = fig.current;
    const stage = el?.closest('.ig-stage');
    if (!el || !stage) return 0;
    el.style.transition = 'none';
    el.style.translate = '0 0';
    const r = el.getBoundingClientRect();
    return Math.max(0, stage.getBoundingClientRect().right - r.right);
  };

  const start = useCallback(
    async (rate: number) => {
      const id = ++run.current;
      const el = fig.current;
      window.clearTimeout(timer.current);
      setPhase('entering');
      const off = edgeOffset();
      if (el) {
        el.style.translate = `${off}px 0`;
        void el.offsetWidth;
      }
      const walk = ctl.play('ingresso', { rate, crossfade: 0 });
      timer.current = window.setTimeout(() => {
        if (!el || id !== run.current) return;
        el.style.transition = `translate ${(WALK_TO - WALK_FROM) / rate}s cubic-bezier(0.37, 0, 0.42, 1)`;
        el.style.translate = '0 0';
      }, (WALK_FROM * 1000) / rate);
      await walk;
      if (id !== run.current) return;
      // posa neutra ufficiale (la clip finisce esattamente su questo fotogramma)
      void ctl.loop('riposo', { crossfade: 0 });
      setPhase('done');
    },
    [ctl],
  );

  /** Qualsiasi interazione con la pagina salta l'ingresso: lei è subito al suo posto, in posa neutra. */
  const skip = useCallback(() => {
    if (phase !== 'entering') return;
    run.current++;
    window.clearTimeout(timer.current);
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
    return () => window.clearTimeout(timer.current);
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
