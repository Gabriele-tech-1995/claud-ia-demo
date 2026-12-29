/**
 * L'ingresso di Roots.
 * Claudia entra con la sua clip (si affaccia dal bordo sinistro e cammina fino al banco, walk.ts) → arrivata,
 * compaiono titolo, lingue e accesso e lei saluta con la mano → riposo. Moduli: accesso (AuthPanel), lingue
 * (locales, LanguageHorizon; in Roots il ramo vivente), sessione dimostrativa (session), passaggio alla chat.
 */
import type { Regia } from '../direction/Regia';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { useAvatarEvent, type AvatarController } from '../../../src/index';
import type { Session } from '../chat/data';
import { AuthPanel, type AuthMode, type Credentials } from './AuthPanel';
import { LanguageHorizon } from './LanguageHorizon';
import { useLocale, type Lang, type Strings } from './locales';
import { demoSession, guestSession, introSeen, markIntroSeen } from './session';
import { measure, offsetAt } from './walk';
import { RIPRESA } from './ripresa';
import { useFootHeight } from '../footHeight';
import { PALCO, palcoAttivo } from '../presentation/palco';

type Stage = 'opening' | 'meeting' | 'invite' | 'ready';
/** il nome non va mai a capo sul trattino */
const withName = (text: string, mark?: ReactNode) => {
  const [a, b] = text.split('CLAUD-IA');
  return b === undefined ? text : (
    <>
      {a}
      {mark ?? <b className="th-nb">CLAUD-IA</b>}
      {b}
    </>
  );
};
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
/**
 * «Accedi come ospite» non è più in schermata. Per mostrare in presentazione anche il profilo Pubblico
 * basta aprire il link con ?ospite=1: il pulsante ricompare sotto quello principale.
 */
const GUEST = new URLSearchParams(window.location.search).has('ospite');
const prefersReduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/** tempi della sequenza (ms): brevi, e sempre saltabili */
/** tempi dell'ingresso di Claudia, sulla sua clip «intro» (5 s): quando lascia il bordo, quando ha oltrepassato il testo, quando è al suo posto */
/** quanto si aspetta che la clip dell'entrata sia arrivata per intero, prima di rinunciarvi per questa sessione */
const ARRIVAL_MS = 4000;
/** allo scadere, se della clip è già arrivato almeno ALMOST, la si aspetta ancora al massimo GRACE_MS */
const ALMOST = 0.7;
const GRACE_MS = 2000;
/** sicurezza: entro questo tempo titolo e accesso compaiono comunque (entrata 7,8 s + gesto) */
const SAFETY_MS = 16000;
/** il modulo compare questo tempo dopo l'inizio del gesto che lo presenta (le mani si stanno aprendo) */
const GESTO_MS = 700;
const T = { opening: 650, out: 1900, pass: 700, settle: 2350, wave: 250, arrive: 1300, invite: 450, choice: 400 };

/** peso indicativo della clip d'entrata (2,8-3,5 MB): serve solo a stimare se può arrivare in tempo */
const ENTRATA_BYTES = 3_000_000;
/**
 * Velocità (kbit/s) a cui è arrivato il file di codice più grande, se da sola dice che l'entrata non può arrivare
 * entro `budgetMs`; altrimenti 0 (rete buona, file già in memoria, o misura non disponibile: si aspetta la clip).
 * Il codice è arrivato insieme ad altri file, quindi la rete vera è più veloce: si conta il triplo.
 */
function slowNetwork(budgetMs: number): number {
  try {
    const js = (performance.getEntriesByType('resource') as PerformanceResourceTiming[])
      .filter((r) => r.name.endsWith('.js') && r.transferSize > 30_000 && r.responseEnd - r.responseStart > 80)
      .sort((a, b) => b.transferSize - a.transferSize)[0];
    if (!js) return 0;
    const kbps = (js.transferSize * 8) / (js.responseEnd - js.responseStart);
    return (ENTRATA_BYTES * 8) / (kbps * 3) > budgetMs ? Math.round(kbps) : 0;
  } catch {
    return 0;
  }
}

/** il modulo compare al suo posto senza scivolare, per poco più di un secondo (regola `html[data-subito]` in skin.css) */
let subitoTimer = 0;
function subito() {
  document.documentElement.dataset.subito = '1';
  window.clearTimeout(subitoTimer);
  subitoTimer = window.setTimeout(() => delete document.documentElement.dataset.subito, 1600);
  // uno scivolamento già partito non si accorcia da solo: lo si porta alla fine
  for (const a of document.querySelector('.th-col')?.getAnimations?.({ subtree: true }) ?? []) {
    try {
      a.finish();
    } catch {
      /* animazione senza fine: resta com'è */
    }
  }
}

export function Entrance({
  avatar,
  world,
  setScene,
  onEnter,
  greet,
  nameMark,
  languages,
  regia,
  onArrival,
}: {
  avatar: AvatarController;
  /** l'elemento radice del mondo (per le variabili CSS misurate) */
  world: RefObject<HTMLDivElement | null>;
  /** stato della vista → attributi data-* sulla radice: è così che la scena reagisce */
  setScene: (attrs: Record<string, string | number>) => void;
  onEnter: (s: Session) => void;
  /** facoltativi (li usa Roots; il Command Center resta com'è): la prima riga del titolo, il nome reso come
   *  marchio, e un selettore di lingua al posto della rete sul pianeta (reso fuori dalla colonna) */
  greet?: (lang: Lang) => string;
  nameMark?: ReactNode;
  languages?: (p: { lang: Lang; setLang: (l: Lang) => void; t: Strings }) => ReactNode;
  /** la regia di Claudia (Roots): ascolto mentre si scrive */
  regia?: Regia | null;
  /** come arriva Claudia: Roots mostra la posa statica quando si rinuncia all'entrata */
  onArrival?: (kind: 'wait' | 'walk' | 'still') => void;
}) {
  const { lang, setLang, t } = useLocale();
  const [first] = useState(() => !introSeen() && !prefersReduced());
  const [stage, setStage] = useState<Stage>(first ? 'opening' : 'ready');
  const [mode, setMode] = useState<AuthMode>('signin');
  const [crossing, setCrossing] = useState(false);
  // su telefono l'ingresso è in due tempi: prima la "copertina" con Claudia grande, poi (toccando Accedi) i campi
  const [open, setOpen] = useState(false);
  const [live, setLive] = useState(false); // dopo il primo istante i cambi di scena sono animati
  const [typing, setTyping] = useState(false); // mentre l'utente scrive, la rete della foglia si anima di più
  // dove si trova Claudia: fuori scena, affacciata al bordo sinistro dello schermo (la sua clip «intro»), al suo posto
  // se si torna qui dopo un'uscita lei è già in scena, al suo posto: niente nuovo ingresso
  const [here] = useState(() => avatar.state !== 'OFFSTAGE');
  const at = 'place'; // la figura sta sempre al suo posto: durante l'entrata la sposta walk.ts
  const geo = useRef({ edge: 0, k: 1 });
  const walking = useRef(false);
  const [walkingNow, setWalkingNow] = useState(false); // per «Salta» ed Esc anche durante la camminata
  // Rete lenta, vista da come è arrivato il codice della pagina: se nemmeno al triplo di quella velocità l'entrata
  // farebbe in tempo, Claudia compare subito al suo posto. Si decide qui, al primo disegno, e non un attimo dopo:
  // altrimenti la scena si disporrebbe per l'entrata e subito si ridisporrebbe (era lo spostamento all'apertura).
  const [stillAtStart] = useState(() => {
    if (here || prefersReduced()) return !here;
    if (palcoAttivo()) return false; // sul palco la demo gira in locale: la rete non si stima
    const t0 = performance.now();
    const slow = slowNetwork(Math.max(ARRIVAL_MS, t0 + 1200) + GRACE_MS - t0);
    if (slow) (window as unknown as { __arrivo?: unknown }).__arrivo = { kind: 'still', why: `rete lenta (codice a ${slow} kbit/s)`, ms: Math.round(t0) };
    return slow > 0;
  });
  const [clear, setClear] = useState(here || stillAtStart); // ha finito di entrare: titolo e accesso possono comparire
  const [inside, setInside] = useState(here || stillAtStart); // Claudia è salita oltre l'orizzonte
  // come arriva Claudia: con la sua entrata ('walk') o già al suo posto, ferma nella posa neutra ('still').
  // L'entrata parte solo se la clip è arrivata per intero entro ARRIVAL_MS e la persona non ha ancora toccato nulla:
  // mai un'entrata a scatti, tagliata dal bordo, o in ritardo dopo che si è cominciato a usare la pagina.
  const [arrival, setArrival] = useState<'wait' | 'walk' | 'still'>(() => (here ? 'walk' : stillAtStart ? 'still' : 'wait'));
  const root = world;
  const col = useRef<HTMLElement>(null);
  const aiNote = useRef<HTMLParagraphElement>(null);
  useFootHeight(aiNote, '--ai-h');
  const insideRef = useRef(false);
  // tornando qui dopo l'uscita dalla chat il fuoco va sul titolo dell'accesso, non in cima alla pagina
  const sayRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!here) return;
    const a = document.activeElement;
    if (!a || a === document.body || !a.isConnected) sayRef.current?.focus({ preventScroll: true });
  }, [here]);
  const leaving = useRef(false);
  const quiet = useRef(0);

  useEffect(() => {
    if (arrival !== 'wait') return;
    const t0 = performance.now();
    // i 4 s contano dall'apertura della pagina (performance.now() parte dalla navigazione), non dal montaggio:
    // su una rete lenta il codice stesso arriva tardi. Almeno 1,2 s di attesa restano comunque.
    // sul palco la demo gira in locale: l'entrata si aspetta a lungo e la rete non si stima
    const palco = palcoAttivo();
    const deadline = palco ? t0 + PALCO.attesaEntrataMs : Math.max(ARRIVAL_MS, t0 + 1200);
    (window as unknown as { __mount?: number }).__mount = Math.round(t0);
    const giveUp = (why: string) => {
      (window as unknown as { __arrivo?: unknown }).__arrivo = { kind: 'still', why, ms: Math.round(performance.now()) };
      avatar.cancelLoad('entrata'); // la banda va al riposo e al saluto
      setArrival('still');
    };
    const touched = () => giveUp('interazione');
    const opts = { capture: true, once: true } as const;
    window.addEventListener('pointerdown', touched, opts);
    window.addEventListener('keydown', touched, opts);
    // Stima della rete sulla clip stessa: appena si vede a che velocità arriva, se è chiaro che non farà in tempo
    // si rinuncia subito (Claudia compare prima, ferma al suo posto) invece di lasciare la scena vuota fino allo
    // scadere; se invece allo scadere manca poco, le si concede ancora un attimo.
    let seenAt = 0;
    let seenFrac = 0;
    const id = window.setInterval(() => {
      const now = performance.now();
      const frac = avatar.bufferedFraction('entrata');
      if (avatar.isBuffered('entrata')) {
        (window as unknown as { __arrivo?: unknown }).__arrivo = { kind: 'walk', ms: Math.round(now) };
        setArrival('walk');
        return;
      }
      if (now > deadline + (frac >= ALMOST ? GRACE_MS : 0)) return giveUp('rete lenta');
      if (frac <= 0) return;
      if (!seenAt) {
        seenAt = now;
        seenFrac = frac;
      } else if (now - seenAt >= 1000 && frac > seenFrac) {
        const eta = now + ((1 - frac) / (frac - seenFrac)) * (now - seenAt);
        if (!palco && eta > deadline + GRACE_MS) giveUp('rete lenta (stima)');
      }
    }, 120);
    return () => {
      clearInterval(id);
      window.removeEventListener('pointerdown', touched, opts);
      window.removeEventListener('keydown', touched, opts);
    };
  }, [arrival, avatar]);
  useEffect(() => {
    onArrival?.(arrival);
  }, [arrival, onArrival]);

  // ── la sequenza dell'ambiente (solo alla prima visita) ──
  useEffect(() => {
    if (stage === 'ready') return markIntroSeen();
    const next: Record<Exclude<Stage, 'ready'>, [Stage, number]> = {
      opening: ['meeting', T.opening],
      meeting: ['invite', T.invite],
      invite: ['ready', T.choice],
    };
    const [to, ms] = next[stage];
    const id = setTimeout(() => setStage(to), ms);
    return () => clearTimeout(id);
  }, [stage]); // testo e modulo non aspettano il personaggio: Claudia sale appena le sue clip sono pronte

  // sicurezza: titolo e accesso compaiono comunque entro pochi secondi, anche se le clip tardano a caricarsi
  useEffect(() => {
    const id = setTimeout(() => setClear(true), SAFETY_MS);
    return () => clearTimeout(id);
  }, []);

  // movimento ridotto chiesto a sessione già aperta: la sequenza del titolo si chiude subito e l'accesso compare.
  // Claudia si ferma nella posa statica (StateDirector + ClaudiaAvatar); se stava camminando l'entrata finisce
  // da sola, al suo posto, senza salto animato.
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return;
    const change = () => {
      if (!mq.matches) return;
      setStage('ready');
      setClear(true);
    };
    mq.addEventListener?.('change', change);
    return () => mq.removeEventListener?.('change', change);
  }, []);

  // il gesto che presenta il modulo: Claudia apre le mani e, mentre lo fa, compaiono titolo e accesso.
  // Se il modulo è già comparso (si è toccata la pagina, «Salta», rete lenta) il gesto non serve più.
  const clearRef = useRef(clear);
  clearRef.current = clear;
  // finché titolo e modulo non sono comparsi (Claudia sta entrando) la colonna non riceve il fuoco: il Tab non
  // finisce su campi che ancora non si vedono
  useLayoutEffect(() => {
    col.current?.toggleAttribute('inert', !clear);
  }, [clear]);
  // chi ha saltato l'entrata con Esc, con «Salta» o con un tocco e preme Tab mentre il modulo sta ancora
  // scivolando al suo posto lo trova subito lì: il fuoco non si posa su un campo fuori dallo schermo
  useEffect(() => {
    if (!clear) return;
    const onTab = (e: KeyboardEvent) => e.key === 'Tab' && subito();
    window.addEventListener('keydown', onTab, true);
    const id = window.setTimeout(() => window.removeEventListener('keydown', onTab, true), 1800);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener('keydown', onTab, true);
    };
  }, [clear]);
  const present = useCallback(async (): Promise<boolean> => {
    if (clearRef.current || prefersReduced()) {
      setClear(true);
      return true;
    }
    const id = setTimeout(() => setClear(true), GESTO_MS);
    const out = await avatar.play('gesto');
    clearTimeout(id);
    setClear(true);
    return out === 'ended';
  }, [avatar]);

  // ── la coreografia di Claudia: sorge da dietro il pianeta, saluta, poi resta in ascolto ──
  const onStage = arrival === 'walk' && stage !== 'opening';
  // senza entrata: Claudia è subito al suo posto, nella posa neutra; poi il riposo (o niente, col movimento ridotto)
  useEffect(() => {
    if (arrival !== 'still' || here) return;
    avatar.cancelLoad('entrata'); // la banda va al riposo e al saluto (se si è già rinunciato, non fa nulla)
    markIntroSeen();
    setInside(true);
    setClear(true);
    insideRef.current = true;
    void avatar.arriveStill();
  }, [arrival, avatar, here]);
  useEffect(() => {
    if (!onStage) return;
    let alive = true;
    if (here) {
      // sta già salutando (uscita): finisce il gesto e torna a riposo, senza muoversi
      const id = setTimeout(() => {
        insideRef.current = true;
        if (alive && !leaving.current && avatar.state === 'GREETING') void avatar.setState('IDLE');
      }, 3300);
      return () => {
        alive = false;
        clearTimeout(id);
      };
    }
    (async () => {
      // Entra con la SUA animazione (clip «entrata»): si affaccia dal bordo sinistro dello schermo, esce allo
      // scoperto e cammina fino al banco. La figura si sposta seguendo il tempo del video (walk.ts).
      // (con il movimento ridotto o una rete lenta non si arriva qui: Claudia compare ferma, vedi `arrival`)
      {
        setInside(true);
        const fig = root.current?.querySelector<HTMLElement>('.rs-walk');
        if (fig && root.current) {
          geo.current = measure(fig, root.current);
          fig.style.transition = 'none';
          fig.style.translate = `${offsetAt(0, geo.current.edge, geo.current.k, RIPRESA)}px 0`;
          walking.current = true;
          setWalkingNow(true);
        }
        await avatar.setState('INTRO');
        if (!alive) return; // (StrictMode rilancia l'effetto: la corsa annullata non tocca la figura)
        walking.current = false;
        setWalkingNow(false);
        if (fig) fig.style.translate = '0 0';
        if (avatar.state !== 'INTRO') return; // entrata saltata: il saluto è già partito
      }
      // appena arrivata presenta il modulo con un gesto delle mani (titolo e accesso compaiono mentre le apre),
      // poi saluta con la mano, una volta, e resta a riposo
      insideRef.current = true;
      const done = await present();
      if (!alive) return;
      if (!done || leaving.current || avatar.state !== 'INTRO') {
        if (avatar.state === 'INTRO') void avatar.setState('IDLE');
        return;
      }
      await avatar.setState('GREETING');
      // anche se nel frattempo si è entrati in chat (questa vista non c'è più): finito il saluto si torna a riposo,
      // altrimenti Claudia resterebbe ferma sull'ultimo fotogramma finché la regia non le chiede un gesto
      if ((avatar.state as string) === 'GREETING') void avatar.setState('IDLE');
    })();
    return () => {
      alive = false;
    };
  }, [onStage, avatar, first, here]);

  // ── smartphone: niente scorrimento, mai ──
  // Si misura l'altezza reale di lingue + modulo e la si passa al CSS (--need): l'orizzonte scende solo quanto
  // lo spazio visibile permette. Se non basta ancora, si rinuncia prima alla nota demo, poi alla frase di
  // presentazione (data-tight 1 e 2).
  const [tight, setTight] = useState(0);
  useEffect(() => {
    const el = col.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const fit = () => {
      const view = window.innerHeight; // l'altezza a tastiera chiusa: la tastiera non deve cambiare la scena
      // Altezza del contenuto, non della colonna: la colonna finisce sopra la dichiarazione IA e può essere più
      // bassa del suo contenuto (allora scorre). Misurare la colonna la farebbe rimpicciolire a ogni giro.
      // Misure di layout (offsetTop/offsetHeight), non quelle a schermo: le animazioni d'ingresso del modulo
      // (translate) non devono falsare il conto, altrimenti l'orizzonte si assesta in ritardo.
      let lo = Infinity;
      let hi = -Infinity;
      el.querySelectorAll<HTMLElement>(':scope > *, :scope > * > *').forEach((k) => {
        if (k.offsetHeight <= 0) return;
        let top = 0;
        let n: HTMLElement | null = k;
        while (n && n !== el) {
          top += n.offsetTop;
          n = n.offsetParent as HTMLElement | null;
        }
        if (n !== el) return;
        lo = Math.min(lo, top);
        hi = Math.max(hi, top + k.offsetHeight);
      });
      const cs = getComputedStyle(el);
      const box = el.getBoundingClientRect();
      const content = (hi > lo ? hi - lo : 0) + parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
      // in modalità scorrimento la colonna ha 14 px di bordo in più sopra (spazio per l'alone): non è contenuto
      const extra = el.dataset.scroll === '1' ? 14 : 0;
      const below = Math.max(0, view - box.bottom); // dichiarazione IA e margine sotto la colonna
      const need = content - extra + below + 10; // 10: respiro sopra
      root.current?.style.setProperty('--need', `${need}px`);
      // scorre solo se serve davvero: così, quando c'è posto, nulla viene ritagliato (alone chiaro del titolo)
      el.dataset.scroll = content - extra > el.clientHeight - extra + 1 ? '1' : '0';
      const spare = view - need - view * 0.26; // sopra deve restare almeno un quarto di schermo per la scena
      setTight((now) => (spare < 0 ? Math.min(2, now + 1) : now));
    };
    const ro = new ResizeObserver(fit);
    const watch = () => {
      ro.disconnect();
      ro.observe(el);
      el.querySelectorAll(':scope > *, :scope > * > *').forEach((k) => ro.observe(k));
    };
    watch();
    const mo = new MutationObserver(watch);
    mo.observe(el, { childList: true, subtree: true });
    window.addEventListener('resize', fit);
    return () => {
      ro.disconnect();
      mo.disconnect();
      window.removeEventListener('resize', fit);
    };
  }, []);

  // cambiando modulo (accesso ↔ registrazione) si riparte dalla versione completa e si rimisura
  useEffect(() => setTight(0), [mode]);

  // profondità: con il mouse, stelle e foglia si spostano appena (solo dove c'è un puntatore preciso)
  useEffect(() => {
    if (!window.matchMedia?.('(pointer: fine)').matches) return;
    let frame = 0;
    const move = (e: PointerEvent) => {
      cancelAnimationFrame(frame);
      const still = prefersReduced(); // letto a ogni movimento: vale anche se cambia a pagina aperta
      frame = requestAnimationFrame(() => {
        root.current?.style.setProperty('--mx', still ? '0' : ((e.clientX / window.innerWidth) * 2 - 1).toFixed(3));
        root.current?.style.setProperty('--my', still ? '0' : ((e.clientY / window.innerHeight) * 2 - 1).toFixed(3));
      });
    };
    window.addEventListener('pointermove', move);
    return () => {
      window.removeEventListener('pointermove', move);
      cancelAnimationFrame(frame);
    };
  }, []);

  const skip = useCallback(() => {
    setStage('ready');
    setClear(true);
    // durante l'entrata: lei raggiunge subito il suo posto e saluta
    if (walking.current) {
      walking.current = false;
      setWalkingNow(false);
      const fig = root.current?.querySelector<HTMLElement>('.rs-walk');
      if (fig) {
        fig.style.transition = 'translate 0.35s ease-out';
        fig.style.translate = '0 0';
      }
      insideRef.current = true;
      void avatar.setState('GREETING').then(() => {
        if (avatar.state === 'GREETING') void avatar.setState('IDLE');
      });
    }
  }, [avatar, root]);

  // il telefono non lascia partire il video (es. iPhone in risparmio energetico): niente camminata invisibile,
  // Claudia compare subito al suo posto; al primo tocco il video riparte e saluta
  useAvatarEvent(avatar, 'blocked', ({ name }) => {
    if (walking.current && name === 'entrata') skip();
  });

  // durante l'entrata la figura segue il video (titolo e accesso li presenta lei, appena arrivata)
  useAvatarEvent(avatar, 'frame', ({ name, time }) => {
    if (!walking.current || name !== 'entrata') return;
    const fig = root.current?.querySelector<HTMLElement>('.rs-walk');
    if (fig) fig.style.translate = `${offsetAt(time, geo.current.edge, geo.current.k, RIPRESA).toFixed(2)}px 0`;
  });
  // finché titolo e accesso non sono comparsi (lei sta entrando, salutando o sta per presentarli) chi vuole agire
  // subito non aspetta: un tocco, un clic o Tab la fanno arrivare al suo posto e l'accesso compare.
  useEffect(() => {
    if (clear) return;
    const act = (e: Event) => {
      if (e instanceof KeyboardEvent && e.key !== 'Tab') return;
      // «Salta» fa già lo stesso; il pannello di chi presenta non c'entra con l'accesso
      if ((e.target as Element | null)?.closest?.('.th-skip, .pres')) return;
      // da tastiera il modulo compare subito al suo posto, senza scivolare: il Tab successivo non finisce su un
      // campo ancora fuori dallo schermo
      if (e instanceof KeyboardEvent) subito();
      if (walking.current) skip();
      else setClear(true);
    };
    window.addEventListener('pointerdown', act, true);
    window.addEventListener('keydown', act, true);
    return () => {
      window.removeEventListener('pointerdown', act, true);
      window.removeEventListener('keydown', act, true);
    };
  }, [clear, skip]);
  useEffect(() => {
    if (stage === 'ready' && !walkingNow) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && skip();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stage, walkingNow, skip]);

  // mentre l'utente scrive, lei ascolta; quando smette, torna a riposo
  const onTyping = useCallback(
    (typing: boolean) => {
      clearTimeout(quiet.current);
      if (leaving.current) return;
      setTyping(true);
      if (walking.current) return; // sta ancora entrando: l'ascolto non interrompe la camminata
      // con la regia: l'animazione di ascolto, una volta per frase (non a ogni tasto); senza, il riposo d'ascolto
      if (typing && regia) regia.scrittura();
      else if (typing && avatar.state === 'IDLE') void avatar.setState('LISTENING');
      quiet.current = window.setTimeout(() => {
        setTyping(false);
        if (!leaving.current && avatar.state === 'LISTENING') void avatar.setState('IDLE');
      }, 1800);
    },
    [avatar, regia],
  );
  useEffect(() => () => clearTimeout(quiet.current), []);

  const enter = useCallback(
    async (session: Session) => {
      if (leaving.current) return;
      if (walking.current) skip(); // si entra mentre lei cammina ancora: raggiunge subito il suo posto
      leaving.current = true;
      clearTimeout(quiet.current);
      setCrossing(true);
      setStage('ready');
      // il mondo resta com'è: escono i campi, poi compare la conversazione
      await sleep(prefersReduced() ? 0 : 460);
      onEnter(session);
    },
    [onEnter, skip],
  );

  const submit = (c: Credentials) => void enter(demoSession(c.email, c.context, c.name));

  useEffect(() => {
    const id = setTimeout(() => setLive(true), 600);
    return () => clearTimeout(id);
  }, []);

  // lo stato di questa vista diventa attributi sulla radice del mondo. La scena si dispone in base a questi
  // attributi: applicarli dopo il primo disegno la faceva spostare all'apertura. Prima del disegno si scrivono
  // quindi direttamente sull'elemento (costa nulla); lo stato di App si allinea subito dopo, come sempre.
  // (Aggiornare lo stato già qui obbligherebbe la pagina a preparare anche l'avatar prima di disegnarsi.)
  const scene = { stage, mode, first: first ? 1 : 0, inside: inside ? 1 : 0, at, clear: clear ? 1 : 0, crossing: crossing ? 1 : 0, busy: typing || crossing ? 1 : 0, kb: 0, open: open ? 1 : 0, live: live ? 1 : 0, guest: GUEST ? 1 : 0, tight };
  const sceneKey = JSON.stringify(scene);
  useLayoutEffect(() => {
    // (in questo momento il riferimento `world` del genitore non è ancora assegnato: l'elemento si cerca nella pagina)
    const el = world.current ?? document.querySelector<HTMLElement>('.th--roots');
    if (el) for (const [k, v] of Object.entries(JSON.parse(sceneKey) as Record<string, string | number>)) el.setAttribute(`data-${k}`, String(v));
  }, [world, sceneKey]);
  useEffect(() => {
    setScene(JSON.parse(sceneKey) as Record<string, string | number>);
  }, [setScene, sceneKey]);

  return (
    <>
      {/* le lingue prima del modulo nell'ordine di tastiera: un solo arresto (la lingua attiva; frecce per le altre) */}
      {languages?.({ lang, setLang, t })}
      {/* prima del modulo nell'ordine di tastiera: durante l'entrata è il primo comando utile */}
      {!clear && (stage !== 'ready' || walkingNow) && (
        <button className="th-skip" onClick={skip}>
          {t.skip}
        </button>
      )}
      <main
        className="th-col"
        ref={col}
      >
        <section className="th-say" aria-live="polite" ref={sayRef} tabIndex={-1}>
          {crossing ? (
            <h1 key="cross" className="th-h1--small">
              <span className="th-line">
                <span>{t.crossing}</span>
              </span>
            </h1>
          ) : (
            <>
              <h1 key={lang}>
                <span className="th-line">
                  <span>{greet ? greet(lang) : t.hello}</span>
                </span>
                <span className="th-line">
                  <span>{withName(t.iam, nameMark)}</span>
                </span>
              </h1>
              <p className="th-sub">{t.sub}</p>
            </>
          )}
        </section>
        {/* copertina (solo telefono): un unico pulsante; i campi arrivano dopo */}
        <button type="button" className="th-go th-start" onClick={() => setOpen(true)}>
          <span className="th-go-label">{t.start}</span>
          <span className="th-go-core">
            <svg className="th-arrow" width="26" height="12" viewBox="0 0 26 12" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M1 6h23M19.5 1.5 24 6l-4.5 4.5" />
            </svg>
          </span>
        </button>
        {/* sullo schermo largo e sul telefono in orizzontale i campi sono già visibili: appena li si usa il modulo
            conta come aperto, così ruotando il telefono in verticale non si torna alla copertina */}
        <section className="th-act" onFocus={() => setOpen(true)}>
          <AuthPanel t={t} mode={mode} busy={crossing} onMode={setMode} onGuest={GUEST ? () => void enter(guestSession()) : undefined} onSubmit={submit} onTyping={onTyping} />
          <button type="button" className="th-link th-backlink" onClick={() => setOpen(false)}>
            {t.back}
          </button>
          <p className="th-demo">
            <span className="th-demo-long">{t.demo}</span>
            <span className="th-demo-short">{t.demoShort}</span>
          </p>
        </section>
        {/* dopo il modulo nell'ordine di tastiera; su smartphone il CSS la riporta in cima alla colonna */}
        {!languages && <LanguageHorizon lang={lang} onPick={setLang} t={t} />}
      </main>

      <p className="th-ai" ref={aiNote}>{t.ai}</p>
    </>
  );
}
