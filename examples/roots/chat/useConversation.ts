/**
 * Regia della conversazione, condivisa dalle due proposte.
 * Collega domanda → riconoscimento (simulato) → stati dell'avatar → testo "detto" → composizione dei componenti,
 * con l'eventuale passaggio di parola a uno specialista e il ritorno a Claudia.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAvatarEvent, type AvatarController } from '../../../src/index';
import { greeting, respond, type Block, type Intent, type Reply } from './brain';
import type { Session, SpeakerId } from './data';
import { hush, speak } from './voice';

export type Phase = 'idle' | 'thinking' | 'handoff' | 'speaking' | 'done';

export interface Turn {
  id: number;
  q: string;
  reply: Reply;
  /** segmento in corso */
  seg: number;
  /** caratteri già "detti" del segmento in corso */
  chars: number;
  phase: Phase;
  /** componenti già comparsi, con chiave stabile */
  blocks: (Block & { key: string; by: SpeakerId })[];
}

const CANCEL = Symbol('cancel');

export function useConversation(avatar: AvatarController, session: Session) {
  const [ready, setReady] = useState(avatar.isLoaded('riposo'));
  const [progress, setProgress] = useState(0);
  const [present, setPresent] = useState(false);
  const [welcome, setWelcome] = useState('');
  const [welcomeDone, setWelcomeDone] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [speaker, setSpeaker] = useState<SpeakerId>('claudia');
  const [audio, setAudioState] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const run = useRef(0);
  const audioRef = useRef(false);
  const ids = useRef(0);
  const turnsRef = useRef<Turn[]>([]);
  turnsRef.current = turns;

  useAvatarEvent(avatar, 'progress', (e) => setProgress(e.loaded / Math.max(1, e.total)));
  useAvatarEvent(avatar, 'ready', () => setReady(true));
  useEffect(() => {
    if (ready) return;
    const t = setInterval(() => avatar.isLoaded('riposo') && setReady(true), 400);
    return () => clearInterval(t);
  }, [avatar, ready]);

  const wait = (ms: number, id: number) =>
    new Promise<void>((res, rej) => setTimeout(() => (run.current === id ? res() : rej(CANCEL)), ms));

  /** il testo compare mentre viene detto; con la voce attiva aspetta anche la fine della lettura */
  const stream = async (text: string, id: number, onChars: (n: number) => void, pitch = 1) => {
    const voice = audioRef.current ? speak(text, pitch) : Promise.resolve();
    for (let k = 0; k < text.length; ) {
      const ch = text[k];
      k += /[.,:;!?]/.test(ch) ? 1 : 2;
      onChars(Math.min(k, text.length));
      await wait(/[.:;!?]/.test(ch) ? 140 : /,/.test(ch) ? 80 : 26, id);
    }
    onChars(text.length);
    await voice;
    if (run.current !== id) throw CANCEL;
  };

  // ingresso: Claudia si materializza e saluta. Nessuna domanda suggerita, nessun pannello.
  useEffect(() => {
    if (!ready) return;
    const id = ++run.current;
    const text = greeting(session.name);
    (async () => {
      await wait(300, id);
      setPresent(true);
      avatar.setSpeaking(false);
      // per ora Claudia resta nel suo riposo anche qui (il saluto con la mano lo fa una volta, all'entrata):
      // le animazioni della chat (ascolto, spiegazione, sorriso, errore) si collegano con CLAUDIA_CUE_RULES
      const g = avatar.setState('IDLE');
      await wait(500, id);
      avatar.setSpeaking(true);
      await stream(text, id, (n) => setWelcome(text.slice(0, n)));
      avatar.setSpeaking(false);
      setWelcomeDone(true);
      await g;
      void g;
    })().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  const patch = (id: number, f: (t: Turn) => Partial<Turn>) =>
    setTurns((all) => all.map((t) => (t.id === id ? { ...t, ...f(t) } : t)));

  const ask = useCallback(
    async (raw: string) => {
      const q = raw.trim();
      if (!q || leaving) return;
      hush();
      const id = ++run.current;
      const tid = ++ids.current;
      const prev = turnsRef.current;
      const last: Intent | undefined = prev.length ? prev[prev.length - 1].reply.intent : undefined;
      const reply = respond(q, {
        profile: session.profile,
        name: session.name,
        last,
        trail: [...prev.map((t) => t.q), q].slice(-6),
      });
      setWelcomeDone(true);
      setWelcome('');
      setSpeaker('claudia');
      setTurns((all) => [...all, { id: tid, q, reply, seg: 0, chars: 0, phase: 'thinking', blocks: [] }]);
      avatar.setSpeaking(false);
      try {
        void avatar.setState(reply.uncertain ? 'UNCERTAIN' : 'THINKING');
        await wait(reply.uncertain ? 2100 : 1500, id);
        let current: SpeakerId = 'claudia';
        for (let i = 0; i < reply.segments.length; i++) {
          const s = reply.segments[i];
          if (s.by !== current) {
            // passaggio di parola: Claudia fa spazio allo specialista, oppure torna al centro
            current = s.by;
            setSpeaker(s.by);
            patch(tid, () => ({ phase: 'handoff' }));
            avatar.setSpeaking(false);
            void avatar.setState(s.by === 'claudia' ? 'IDLE' : 'LISTENING');
            await wait(s.by === 'claudia' ? 1000 : 1500, id);
          }
          patch(tid, (t) => ({
            seg: i,
            chars: 0,
            phase: 'speaking',
            blocks: [...t.blocks, ...s.blocks.map((b, k) => ({ ...b, by: s.by, key: `${tid}-${i}-${k}` }))],
          }));
          if (s.by === 'claudia') {
            void avatar.setState('SPEAKING');
            avatar.setSpeaking(true);
          }
          await stream(s.text, id, (n) => patch(tid, () => ({ chars: n })), s.by === 'claudia' ? 1.05 : 0.88);
          avatar.setSpeaking(false);
          if (i < reply.segments.length - 1) await wait(650, id);
        }
        patch(tid, () => ({ phase: 'done' }));
        setSpeaker('claudia');
        void avatar.setState('IDLE');
      } catch {
        /* domanda successiva o uscita: questa risposta si interrompe */
      }
    },
    [avatar, session, leaving],
  );

  /** mentre l'utente scrive, lei ascolta */
  const typing = useCallback(
    (v: string) => {
      const busy = turnsRef.current.some((t) => t.phase !== 'done');
      if (busy || !present) return;
      if (v && (avatar.state === 'IDLE' || avatar.state === 'GREETING')) void avatar.setState('LISTENING');
      if (!v && avatar.state === 'LISTENING') void avatar.setState('IDLE');
    },
    [avatar, present],
  );

  /** nuova conversazione: lo spazio torna vuoto, Claudia resta */
  const restart = useCallback(() => {
    run.current++;
    hush();
    avatar.setSpeaking(false);
    void avatar.setState('IDLE');
    setTurns([]);
    setSpeaker('claudia');
    setWelcome('');
    setWelcomeDone(true);
  }, [avatar]);

  const setAudio = useCallback((on: boolean) => {
    audioRef.current = on;
    setAudioState(on);
    if (!on) hush();
  }, []);

  const exit = useCallback(
    async (done: () => void) => {
      setLeaving(true);
      run.current++;
      hush();
      avatar.setSpeaking(false);
      // all'uscita Claudia resta al suo posto, nel suo riposo: non sparisce e non viene azzerata
      void avatar.setState('IDLE');
      await new Promise((r) => setTimeout(r, 1900));
      done();
    },
    [avatar],
  );

  useEffect(() => () => hush(), []);

  const current = turns.length ? turns[turns.length - 1] : null;
  const phase: Phase = current?.phase ?? 'idle';
  return {
    ready,
    progress,
    present,
    welcome,
    welcomeDone,
    turns,
    current,
    phase,
    speaker,
    audio,
    setAudio,
    leaving,
    ask,
    typing,
    restart,
    exit,
  };
}

export type Conversation = ReturnType<typeof useConversation>;
