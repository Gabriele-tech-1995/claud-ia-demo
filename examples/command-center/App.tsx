/**
 * CLAUD-IA — un solo mondo, due viste.
 * La scena (spazio, pianeta, foglia, Claudia) è unica e permanente; l'ingresso e il Command Center sono due
 * viste disegnate sopra. Entrando non cambia nulla dietro: escono i campi e compare la conversazione.
 * La sessione è dimostrativa e vive solo in memoria: nessuna credenziale viene salvata o inviata.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { ClaudiaAvatar, useAvatarController } from '../../src/index';
import { CLAUDIA_FALLBACK_SRC, claudiaBundledConfig } from '../../src/config/bundled';
import type { Session } from '../shared-ui/data';
import { CommandCenter } from './CommandCenter';
import { Entrance } from './entrance/Entrance';
import { Environment } from './entrance/Environment';
import { ClaudiaMark } from './entrance/Mark';

export type SceneAttrs = Record<string, string | number>;
/** durata dello spostamento della scena tra le due viste (vedi data-shift in entrance.css) */
const SHIFT_MS = 1100;

export function App() {
  const avatar = useAvatarController(claudiaBundledConfig, { lazyStrategy: 'idle' });
  const world = useRef<HTMLDivElement>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [attrs, setAttrs] = useState<SceneAttrs>({});
  const [shift, setShift] = useState(false);
  const setScene = useCallback((next: SceneAttrs) => setAttrs((now) => ({ ...now, ...next })), []);

  /**
   * Tastiera su smartphone. Il browser, quando la tastiera si apre, riduce l'area visibile e spesso sposta la
   * pagina. Qui si legge quell'area (visualViewport) e la si passa al CSS: --vv-top (di quanto è stata spostata)
   * e --vv-h (quanto resta visibile). Modulo d'ingresso e barra per scrivere si sistemano lì dentro; la scena
   * dietro non si muove. `keyboard` è vero quando la tastiera è aperta.
   */
  const [keyboard, setKeyboard] = useState(false);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    let full = vv.height;
    let width = vv.width;
    const read = () => {
      if (vv.width !== width) {
        width = vv.width; // rotazione: si riparte
        full = vv.height;
      }
      full = Math.max(full, vv.height);
      const el = world.current;
      el?.style.setProperty('--vv-top', `${Math.max(0, vv.offsetTop)}px`);
      el?.style.setProperty('--vv-h', `${vv.height}px`);
      setKeyboard(full - vv.height > 120);
    };
    read();
    vv.addEventListener('resize', read);
    vv.addEventListener('scroll', read);
    return () => {
      vv.removeEventListener('resize', read);
      vv.removeEventListener('scroll', read);
    };
  }, []);

  const go = (s: Session | null) => {
    setShift(true);
    setTimeout(() => setShift(false), SHIFT_MS);
    setSession(s);
  };
  const exit = () => {
    avatar.reset();
    go(null);
  };

  const data = Object.fromEntries(Object.entries(attrs).map(([k, v]) => [`data-${k}`, String(v)]));
  return (
    <div ref={world} className="th blk-scope blk-scope--orbit" {...data} data-view={session ? 'inside' : 'entrance'} data-shift={shift ? '1' : '0'}
      data-keyboard={keyboard ? '1' : '0'}
      // la scena non deve mai scorrere: se il browser prova a spostarla per mostrare un campo, la si riporta a posto
      onScroll={(e) => e.currentTarget.scrollTo(0, 0)}
    >
      <Environment>
        <div className="th-figure">
          <ClaudiaAvatar controller={avatar} fallbackSrc={CLAUDIA_FALLBACK_SRC} style={{ width: '100%', height: '100%' }} />
        </div>
      </Environment>

      <header className="th-top">
        <div className="th-brand">
          <span className="th-brand-co">Evergreen Life</span>
          <span className="th-brand-ia">
            <ClaudiaMark size={20} /> CLAUD-IA
          </span>
        </div>
      </header>
      <div className="th-scrim" aria-hidden />

      {session ? (
        <CommandCenter key={session.email || 'guest'} avatar={avatar} session={session} setScene={setScene} onExit={exit} />
      ) : (
        <Entrance avatar={avatar} world={world} setScene={setScene} keyboardOpen={keyboard} onEnter={go} />
      )}
    </div>
  );
}
