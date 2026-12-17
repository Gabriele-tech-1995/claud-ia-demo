/**
 * CLAUD-IA — un solo mondo, due viste.
 * La scena (spazio, pianeta, foglia, Claudia) è unica e permanente; l'ingresso e il Command Center sono due
 * viste disegnate sopra. Entrando non cambia nulla dietro: escono i campi e compare la conversazione.
 * La sessione è dimostrativa e vive solo in memoria: nessuna credenziale viene salvata o inviata.
 */
import { useCallback, useRef, useState } from 'react';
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

  const go = (s: Session | null) => {
    setShift(true);
    setTimeout(() => setShift(false), SHIFT_MS);
    setSession(s);
  };
  // all'uscita Claudia resta in scena a salutare: non viene azzerata, quindi non rifà l'ingresso
  const exit = () => go(null);

  const data = Object.fromEntries(Object.entries(attrs).map(([k, v]) => [`data-${k}`, String(v)]));
  return (
    <div ref={world} className="th blk-scope blk-scope--orbit" {...data} data-view={session ? 'inside' : 'entrance'} data-shift={shift ? '1' : '0'}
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
        <Entrance avatar={avatar} world={world} setScene={setScene} onEnter={go} />
      )}
    </div>
  );
}
