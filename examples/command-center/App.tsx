/**
 * Regia: la soglia d'ingresso → il Command Center, e ritorno all'uscita.
 * La sessione è dimostrativa e vive solo in memoria: nessuna credenziale viene salvata o inviata.
 */
import { useState } from 'react';
import { useAvatarController } from '../../src/index';
import { claudiaBundledConfig } from '../../src/config/bundled';
import type { Session } from '../shared-ui/data';
import { CommandCenter } from './CommandCenter';
import { AvatarSlot, useAvatarStage } from './entrance/AvatarStage';
import { Entrance } from './entrance/Entrance';

/** per pochi istanti dopo il passaggio, il Command Center mostra Claudia già al suo posto (vedi entrance.css) */
const HANDOFF_MS = 2600;

export function App() {
  // un solo controller e un solo canvas per tutta l'esperienza
  const avatar = useAvatarController(claudiaBundledConfig, { lazyStrategy: 'idle' });
  const stage = useAvatarStage(avatar);
  const [session, setSession] = useState<Session | null>(null);

  const enter = (s: Session) => {
    const html = document.documentElement;
    // th-arrived resta finché si è dentro (la scena interna non deve "ricomparire"); th-handoff dura pochi istanti
    html.classList.add('th-arrived', 'th-handoff');
    setTimeout(() => html.classList.remove('th-handoff'), HANDOFF_MS);
    setSession(s);
  };

  const exit = () => {
    document.documentElement.classList.remove('th-arrived');
    avatar.reset();
    setSession(null);
  };

  return (
    <>
      {stage.portal}
      {session ? (
        <CommandCenter key={session.email || 'guest'} avatar={avatar} session={session} onExit={exit} figure={<AvatarSlot host={stage.host} className="cc-canvas" />} />
      ) : (
        <Entrance avatar={avatar} host={stage.host} onEnter={enter} />
      )}
    </>
  );
}
