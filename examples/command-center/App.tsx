/** Regia delle due viste: accesso dimostrativo → Command Center (e ritorno all'uscita). */
import { useState } from 'react';
import { useAvatarController } from '../../src/index';
import { claudiaBundledConfig } from '../../src/config/bundled';
import type { Session } from '../shared-ui/data';
import { CommandCenter } from './CommandCenter';
import { Login } from './Login';

const KEY = 'claudia-cc-session-v2';
const load = (): Session | null => {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? 'null');
  } catch {
    return null;
  }
};

export function App() {
  // un solo controller per tutta la sessione: le clip si scaricano già durante l'accesso
  const avatar = useAvatarController(claudiaBundledConfig, { lazyStrategy: 'idle' });
  const [session, setSession] = useState<Session | null>(load);
  const [leaving, setLeaving] = useState(false);

  const save = (s: Session | null) => {
    setSession(s);
    if (s) sessionStorage.setItem(KEY, JSON.stringify(s));
    else sessionStorage.removeItem(KEY);
  };

  const enter = (s: Session) => {
    setLeaving(true);
    setTimeout(() => {
      save(s);
      setLeaving(false);
    }, 900);
  };

  const exit = () => {
    avatar.reset();
    save(null);
  };

  if (!session) return <Login onEnter={enter} leaving={leaving} />;
  return <CommandCenter key={session.email || 'guest'} avatar={avatar} session={session} onExit={exit} />;
}
