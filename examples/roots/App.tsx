/**
 * CLAUD-IA Roots — «Tutto nasce da una foglia» (seconda proposta).
 * È la STESSA esperienza della proposta approvata (Command Center): stesso ingresso, stessi testi, stessa
 * conversazione, gli stessi componenti. Cambia solo l'ambiente (`Scene.tsx`) e la pelle (`skin.css`):
 * uliveto, banco di pietra, ramo d'olivo, confezione OLife, carta avorio.
 * La sessione è dimostrativa e vive solo in memoria: nessuna credenziale viene salvata o inviata.
 */
import { useCallback, useRef, useState } from 'react';
import { ClaudiaAvatar, useAvatarController } from '../../src/index';
import { CLAUDIA_FALLBACK_SRC, claudiaBundledConfig } from '../../src/config/bundled';
import type { Session } from '../shared-ui/data';
import { CommandCenter } from '../command-center/CommandCenter';
import { Entrance } from '../command-center/entrance/Entrance';
import { ClaudiaMark } from '../command-center/entrance/Mark';
import { Scene } from './Scene';

type SceneAttrs = Record<string, string | number>;
const SHIFT_MS = 1100;

export function App() {
  const avatar = useAvatarController(claudiaBundledConfig, { lazyStrategy: 'idle' });
  const world = useRef<HTMLDivElement>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [attrs, setAttrs] = useState<SceneAttrs>({});
  const [shift, setShift] = useState(false);
  const setScene = useCallback((next: SceneAttrs) => setAttrs((now) => ({ ...now, ...next })), []);

  const go = (s: Session | null) => {
    setShift(true);
    setTimeout(() => setShift(false), SHIFT_MS);
    setSession(s);
  };
  // all'uscita Claudia resta in scena a salutare: non viene azzerata, quindi non rifà l'ingresso
  const exit = () => go(null);

  const data = Object.fromEntries(Object.entries(attrs).map(([k, v]) => [`data-${k}`, String(v)]));
  return (
    <div ref={world} className="th th--roots blk-scope" {...data} data-view={session ? 'inside' : 'entrance'} data-shift={shift ? '1' : '0'} onScroll={(e) => e.currentTarget.scrollTo(0, 0)}>
      <Scene>
        <div className="th-figure">
          <ClaudiaAvatar controller={avatar} fallbackSrc={CLAUDIA_FALLBACK_SRC} style={{ width: '100%', height: '100%' }} />
        </div>
      </Scene>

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
        <Entrance avatar={avatar} world={world} setScene={setScene} onEnter={go} />
      )}
    </div>
  );
}
