/**
 * CLAUD-IA Roots — «Tutto nasce da una foglia», la proposta scelta.
 * Ingresso e accesso in `entrance/`, conversazione in `chat/`, ambiente in `Scene.tsx`, pelle in `skin.css`:
 * uliveto, banco di pietra, ramo d'olivo, confezione OLife, carta avorio.
 * Claudia: entrata all'apertura, saluto appena arrivata, poi riposo (src/config/claudia.ts).
 * La sessione è dimostrativa e vive solo in memoria: nessuna credenziale viene salvata o inviata.
 */
import { useLightMode } from './perf';
import { useGrandeSchermo } from './grandeSchermo';
import { usePizzicoFermoSuComputer } from './pizzico';
import { useAvatarLabel } from './entrance/locales';
import './grande-schermo.css';
import { creaRegiaRiposo, regiaRiposoAttiva } from './direction/riposoAttivo';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ClaudiaAvatar, useAvatarController } from '../../src/index';
import { CLAUDIA_FALLBACK_SRC, createClaudiaBundledConfig } from '../../src/config/bundled';
import { RIPRESA } from './entrance/ripresa';
import type { Session } from './chat/data';
import { Chat } from './chat/Chat';
import { Entrance } from './entrance/Entrance';
import { Scene } from './Scene';
import { Lettering } from './Lettering';
import { LivingBranch } from './LivingBranch';
import { GREETINGS, morningStart, periodOf } from './greeting';
import { useClock } from './atmosphere/clock';
import { useAtmosphere } from './atmosphere/useAtmosphere';
import { sunsetPhaseStart } from './atmosphere/phases';
import { AtmosphereDebug } from './atmosphere/AtmosphereDebug';
import { Presentazione, presentazioneAttiva } from './presentation/Presentazione';
import { useAmbientPause } from './atmosphere/Ambient';
import { seasonMood } from './atmosphere/season';
import { useRegia } from './direction/useRegia';
import logo from './assets/marchio/logo.svg';
import evergreen from './assets/marchio/evergreen-life.webp';

type SceneAttrs = Record<string, string | number>;
/** i marchi arrivano prima delle decorazioni (attributo HTML passato così perché React 18 non lo conosce) */
const HIGH = { fetchpriority: 'high' } as Record<string, string>;
// la posa neutra (60 KB) si chiede subito: se l'entrata tarda, Claudia compare ferma al suo posto senza attese
if (typeof Image !== 'undefined') {
  const pose = new Image();
  pose.fetchPriority = 'high';
  pose.src = CLAUDIA_FALLBACK_SRC;
}
const SHIFT_MS = 1100;
// le clip di Claudia, con l'entrata nella ripresa adatta a questo schermo (decisa una volta, all'apertura)
const claudiaConfig = createClaudiaBundledConfig(RIPRESA);
// prototipo della regia del riposo attivo: solo con ?riposo=regia (direction/riposoAttivo.ts)
let fineRisposta = -1;
let ultimoCenno = -Infinity;
if (regiaRiposoAttiva()) claudiaConfig.choreography = { ...claudiaConfig.choreography, lifeDirector: creaRegiaRiposo(() => fineRisposta, () => ultimoCenno) };

export function App() {
  useGrandeSchermo();
  usePizzicoFermoSuComputer(); // su computer il pizzico del trackpad non ingrandisce la scena (pizzico.ts)
  const avatarLabel = useAvatarLabel();
  const avatar = useAvatarController(claudiaConfig, { lazyStrategy: 'idle' });
  useEffect(() => avatar.on('clipend', (e) => void (e.name === 'spiegazione' && (fineRisposta = performance.now()))), [avatar]);
  useEffect(() => avatar.on('clipstart', (e) => void (e.name === 'ascolto' && (ultimoCenno = performance.now()))), [avatar]);
  const world = useRef<HTMLDivElement>(null);
  // diagnostica dei collaudi: quanto è arrivato di ogni clip (window.__clips())
  useEffect(() => {
    (window as unknown as { __clips?: () => Record<string, number> }).__clips = () =>
      Object.fromEntries(avatar.clipNames.map((n) => [n, Math.round(avatar.bufferedFraction(n) * 100) / 100]));
    // e cosa sta facendo Claudia (stato e clip in riproduzione)
    (window as unknown as { __claudia?: () => { state: string; clip: string | null; progress: number } }).__claudia = () => ({ state: avatar.state, clip: avatar.currentClip, progress: avatar.progress });
  }, [avatar]);
  const [session, setSession] = useState<Session | null>(null);
  const [attrs, setAttrs] = useState<SceneAttrs>({});
  const [shift, setShift] = useState(false);
  // la posa neutra statica (immagine leggera) quando Claudia arriva senza entrata: rete lenta o movimento ridotto
  const [still, setStill] = useState(false);
  const onArrival = useCallback((kind: 'wait' | 'walk' | 'still') => {
    if (kind === 'still') setStill(true);
  }, []);
  const [pres] = useState(presentazioneAttiva); // modalità presentazione per l'evento (?presentazione=1)
  const clock = useClock(); // l'ora del dispositivo (o simulata per le prove): governa saluto e atmosfera
  // Buongiorno / Buon pomeriggio / Buonasera: la sera comincia con la fase del tramonto della scena, non a un'ora fissa
  const period = periodOf(clock.hour, sunsetPhaseStart(clock.sun), morningStart(clock.sun));
  const atm = useAtmosphere(world, clock); // la luce dell'uliveto e i colori dell'interfaccia, dall'ingresso in poi
  useAmbientPause(world); // nuvole, stelle e lucciole si fermano quando la pagina non si vede
  // la luce dell'ora sul colore di Claudia (nel video, solo sui suoi pixel): di sera e di notte più fredda, non più scura
  const [gr, gg, gb] = atm.tokens.avGain;
  useEffect(() => {
    avatar.setGrade(gr / 255, gg / 255, gb / 255);
  }, [avatar, gr, gg, gb]);
  useLightMode(world); // sui dispositivi lenti la luce su Claudia si alleggerisce (perf.ts)
  const mood = seasonMood(clock.date, clock.where.place.lat);
  const birds = Math.round(atm.tokens.birds * mood.birds * 10) / 10;
  // la regia di Claudia (animazioni coordinate con la pagina) e i momenti rari del paesaggio
  const regia = useRegia(avatar, { birds, breeze: atm.tokens.breeze * mood.breeze, stars: atm.tokens.stars });
  const setScene = useCallback((next: SceneAttrs) => setAttrs((now) => ({ ...now, ...next })), []);

  // profondità: i piani della scena seguono il puntatore (o l'inclinazione del telefono), anche durante la conversazione
  useEffect(() => {
    // il movimento ridotto si legge a ogni evento: se viene chiesto a sessione aperta, la scena torna ferma al centro
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    let raf = 0;
    const set = (x: number, y: number) => {
      cancelAnimationFrame(raf);
      if (mq.matches) x = y = 0;
      raf = requestAnimationFrame(() => {
        world.current?.style.setProperty('--mx', Math.max(-1, Math.min(1, x)).toFixed(3));
        world.current?.style.setProperty('--my', Math.max(-1, Math.min(1, y)).toFixed(3));
      });
    };
    const move = (e: PointerEvent) => e.pointerType !== 'touch' && set((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
    const tilt = (e: DeviceOrientationEvent) => e.gamma != null && e.beta != null && set(e.gamma / 24, (e.beta - 50) / 30);
    const calm = () => mq.matches && set(0, 0);
    window.addEventListener('pointermove', move);
    window.addEventListener('deviceorientation', tilt);
    mq.addEventListener?.('change', calm);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('deviceorientation', tilt);
      mq.removeEventListener?.('change', calm);
      cancelAnimationFrame(raf);
    };
  }, []);

  const go = (s: Session | null) => {
    setShift(true);
    setTimeout(() => setShift(false), SHIFT_MS);
    setSession(s);
  };
  // all'uscita Claudia resta in scena a salutare: non viene azzerata, quindi non rifà l'ingresso
  const exit = () => go(null);

  const data = Object.fromEntries(Object.entries(attrs).map(([k, v]) => [`data-${k}`, String(v)]));
  return (
    <div ref={world} className="th th--roots" style={{ ['--poster' as string]: `url(${CLAUDIA_FALLBACK_SRC})` }} {...data} data-view={session ? 'inside' : 'entrance'} data-shift={shift ? '1' : '0'} onScroll={(e) => e.currentTarget.scrollTo(0, 0)}>
      <Scene atm={atm} birds={birds}>
        <div className="th-figure">
          {/* durante l'entrata questo livello segue i passi della clip (entrance/walk.ts) */}
          <div className="rs-walk">
            <ClaudiaAvatar controller={avatar} ariaLabel={avatarLabel} fallbackSrc={CLAUDIA_FALLBACK_SRC} posterWhileLoading={still} style={{ width: '100%', height: '100%' }} />
          </div>
        </div>
      </Scene>

      <header className="th-top">
        {/* marchio di Evergreen Life (dal sito ufficiale) e, accanto, quello di CLAUD-IA (fornito dal committente) */}
        <div className="th-brand rs-lockup">
          <img className="rs-lockup-co" src={evergreen} alt="Evergreen Life" width={1000} height={187} {...HIGH} />
          <i className="rs-lockup-sep" aria-hidden />
          {/* i file originali, sempre: il contrasto lo dà il vetro satinato del contenitore (atmosphere.css) */}
          <img className="rs-lockup-ia" src={logo} alt="CLAUD-IA" width={1797} height={456} {...HIGH} />
        </div>
      </header>
      <div className="th-scrim" aria-hidden />

      {session ? (
        <Chat key={session.email || 'guest'} avatar={avatar} session={session} hour={clock.hour} period={period} setScene={setScene} onExit={exit} regia={regia} />
      ) : (
        <Entrance
          avatar={avatar}
          world={world}
          setScene={setScene}
          onEnter={go}
          greet={(lang) => GREETINGS[lang][period]}
          nameMark={<Lettering />}
          languages={(p) => <LivingBranch {...p} regia={regia} />}
          regia={regia}
          onArrival={onArrival}
        />
      )}
      {pres ? <Presentazione avatar={avatar} regia={regia} clock={clock} atm={atm} inside={!!session} /> : clock.debug && <AtmosphereDebug clock={clock} atm={atm} />}
    </div>
  );
}
