/**
 * ESEMPIO DI INTEGRAZIONE — il componente <ClaudiaAvatar> accanto a una chat.
 *
 * Non fa parte del pacchetto: mostra come un'applicazione collega la propria conversazione al personaggio.
 * La chat (cartelle core/ e ui/) è quella del prototipo: risposte SIMULATE, voce sintetica generica dichiarata.
 * Il collegamento è tutto in avatarBridge.ts.
 *
 * Il personaggio si affaccia dal bordo del pannello chat (PEEK_EDGE), ne esce, saluta e resta accanto.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ClaudiaAvatar, PEEK_EDGE, useAvatarController, useAvatarEvent } from '../../src/index';
import { CLAUDIA_FALLBACK_SRC, claudiaBundledConfig } from '../../src/config/bundled';
import { AvatarController as ChatController } from './core/controller';
import { useAvatarState } from './core/react';
import { ChatPanel } from './ui/ChatPanel';
import { createAvatarBridge } from './avatarBridge';
import '@fontsource/cormorant-garamond/500.css';
import '@fontsource/cormorant-garamond/500-italic.css';
import '@fontsource-variable/inter';
import './cinema.css';
import './example.css';

const isMobile = () => window.matchMedia('(max-width: 760px)').matches;

export function ChatExample() {
  const chat = useMemo(() => new ChatController(), []);
  const avatar = useAvatarController(claudiaBundledConfig, { lazyStrategy: 'idle' });
  const state = useAvatarState(chat);
  const [mobile, setMobile] = useState(isMobile);
  const [progress, setProgress] = useState(0);
  const [ready, setReady] = useState(false);
  const [visible, setVisible] = useState(false);
  const [voice, setVoice] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const chatRef = useRef<HTMLElement>(null);

  // la chat comanda il personaggio tramite il ponte
  useEffect(() => {
    const bridge = createAvatarBridge(avatar);
    chat.attachRenderer(bridge);
    return () => {
      chat.detachRenderer(bridge);
      bridge.dispose();
    };
  }, [chat, avatar]);
  useEffect(() => () => chat.dispose(), [chat]);
  useEffect(() => chat.setVoiceEnabled(voice), [chat, voice]);

  useAvatarEvent(avatar, 'progress', (e) => setProgress(e.loaded / e.total));
  useAvatarEvent(avatar, 'ready', () => setReady(true));
  useAvatarEvent(avatar, 'visibility', (e) => setVisible(e.visible));

  // intro appena le clip principali sono pronte
  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => void chat.startIntro(), 450);
    return () => clearTimeout(t);
  }, [ready, chat]);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 760px)');
    const on = () => setMobile(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  // posizionamento: il bordo dell'"affaccio" coincide con il bordo destro della chat (desktop) o dello schermo (mobile)
  useLayoutEffect(() => {
    const root = rootRef.current;
    const panel = chatRef.current;
    if (!root || !panel) return;
    const place = () => {
      const r = root.getBoundingClientRect();
      const h = mobile ? r.height * 0.64 : r.height * 0.97;
      const w = (h * 9) / 16;
      const left = mobile ? -PEEK_EDGE * w : panel.getBoundingClientRect().right - r.left - PEEK_EDGE * w;
      root.style.setProperty('--fig-h', `${h}px`);
      root.style.setProperty('--fig-w', `${w}px`);
      root.style.setProperty('--fig-left', `${left}px`);
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(root);
    return () => ro.disconnect();
  }, [mobile]);

  return (
    <div ref={rootRef} className={`xa xa--${mobile ? 'mobile' : 'desktop'} ex`} data-state={state} data-visible={visible ? '1' : '0'}>
      <div className="xa-light" aria-hidden />
      <div className="xa-leaves" aria-hidden />

      <header className="xa-top">
        <div className="xa-brand">
          Evergreen <em>Life</em>
        </div>
        <div className="ex-tools">
          <button onClick={() => void chat.startIntro()} title="Riproduci l'introduzione">↺ Intro</button>
          <button className={voice ? 'on' : ''} onClick={() => setVoice(!voice)} title="Voce sintetica generica del browser">
            {voice ? '🔊 Voce' : '🔇 Solo testo'}
          </button>
          <a href="./processo/" title="Come è stato creato il personaggio">Come è stato fatto</a>
          <a href="./banco/" title="Comandi manuali di ogni animazione">Banco di prova</a>
          <div className="xa-ai">Assistente virtuale · IA</div>
        </div>
      </header>

      {!mobile && (
        <section className="xa-hero">
          <p className="xa-kicker">Assistente virtuale</p>
          <h1>
            Ciao, sono <em>CLAUD-IA</em>.
          </h1>
          <p className="xa-lead">
            Sono un'assistente virtuale basata su intelligenza artificiale. Il mio aspetto è ispirato a Claudia Pesle; la mia voce e le mie
            risposte non sono le sue.
          </p>
        </section>
      )}
      {mobile && (
        <section className="xa-mhero">
          <h1>
            Ciao, sono <em>CLAUD-IA</em>.
          </h1>
        </section>
      )}

      <div className="xa-figure">
        <div className="xa-floor" aria-hidden />
        <ClaudiaAvatar controller={avatar} fallbackSrc={CLAUDIA_FALLBACK_SRC} className="xa-canvas" />
      </div>

      <ChatPanel ref={chatRef} controller={chat} theme="cinema" compact={mobile} />

      {!ready && (
        <div className="xa-loading" role="status">
          <span style={{ ['--p' as string]: progress }} />
          Preparazione del personaggio…
        </div>
      )}

      <footer className="ex-foot">
        Dimostrazione · risposte simulate · immagini e video generati con intelligenza artificiale
        {voice && ' · voce sintetica generica del browser, non è la voce di Claudia'}
      </footer>
    </div>
  );
}
