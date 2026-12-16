/**
 * L'ingresso del Command Center — «Orizzonte».
 * Regia della sequenza: sorge il pianeta Evergreen e cresce la foglia di luce → Claudia compare e saluta →
 * invita → il modulo di accesso è subito in scena, con «accedi come ospite» sotto → si entra. Ogni parte ha il suo modulo: scenografia
 * (Environment), personaggio (AvatarStage), scelta e accesso (AuthPanel), lingue (locales, LanguageHorizon,
 * LanguagePicker), sessione dimostrativa (session), passaggio (crossing).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAvatarEvent, type AvatarController } from '../../../src/index';
import type { Session } from '../../shared-ui/data';
import { AuthPanel, type AuthMode, type Credentials } from './AuthPanel';
import { AvatarSlot } from './AvatarStage';
import { crossThreshold } from './crossing';
import { Environment } from './Environment';
import { LanguageHorizon } from './LanguageHorizon';
import { useLocale } from './locales';
import { ClaudiaMark } from './Mark';
import { demoSession, guestSession, introSeen, markIntroSeen } from './session';

type Stage = 'opening' | 'meeting' | 'invite' | 'ready';
/** il nome non va mai a capo sul trattino */
const withName = (text: string) => {
  const [a, b] = text.split('CLAUD-IA');
  return b === undefined ? text : (
    <>
      {a}
      <b className="th-nb">CLAUD-IA</b>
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
const T = { opening: 650, wave: 250, arrive: 1300, invite: 450, choice: 400 };

export function Entrance({ avatar, host, onEnter }: { avatar: AvatarController; host: HTMLElement; onEnter: (s: Session) => void }) {
  const { lang, setLang, t } = useLocale();
  const [first] = useState(() => !introSeen() && !prefersReduced());
  const [stage, setStage] = useState<Stage>(first ? 'opening' : 'ready');
  const [mode, setMode] = useState<AuthMode>('signin');
  const [crossing, setCrossing] = useState(false);
  const [typing, setTyping] = useState(false); // mentre l'utente scrive, la rete della foglia si anima di più
  const [inside, setInside] = useState(false); // Claudia è salita oltre l'orizzonte
  const [keyboard, setKeyboard] = useState(false); // su smartphone: un campo ha il fuoco, il modulo sale
  const [ready, setReady] = useState(avatar.isLoaded('intro') && avatar.isLoaded('idle'));
  const root = useRef<HTMLDivElement>(null);
  const col = useRef<HTMLElement>(null);
  const insideRef = useRef(false);
  const leaving = useRef(false);
  const quiet = useRef(0);

  useAvatarEvent(avatar, 'ready', () => setReady(true));
  useEffect(() => {
    if (ready) return;
    const id = setInterval(() => avatar.isLoaded('intro') && avatar.isLoaded('idle') && setReady(true), 300);
    return () => clearInterval(id);
  }, [avatar, ready]);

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

  // ── la coreografia di Claudia: sorge da dietro il pianeta, saluta, poi resta in ascolto ──
  const onStage = ready && stage !== 'opening';
  useEffect(() => {
    if (!onStage) return;
    let alive = true;
    (async () => {
      setInside(true); // il CSS la fa salire oltre l'orizzonte
      await sleep(prefersReduced() ? 0 : T.wave);
      if (!alive) return;
      // il saluto con la mano è sempre il suo primo gesto, a ogni caricamento
      const hello = avatar.setState('GREETING');
      await sleep(prefersReduced() ? 0 : T.arrive - T.wave);
      insideRef.current = true;
      await hello;
      if (alive && !leaving.current && avatar.state === 'GREETING') void avatar.setState('IDLE');
    })();
    return () => {
      alive = false;
    };
  }, [onStage, avatar, first]);

  // il modulo resta in alto finché non si tocca fuori (o Esc): così i pulsanti non si spostano sotto il dito
  useEffect(() => {
    if (!keyboard) return;
    const out = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key !== 'Escape' : col.current?.contains(e.target as Node)) return;
      (document.activeElement as HTMLElement | null)?.blur?.();
      setKeyboard(false);
    };
    document.addEventListener('pointerdown', out);
    document.addEventListener('keydown', out);
    return () => {
      document.removeEventListener('pointerdown', out);
      document.removeEventListener('keydown', out);
    };
  }, [keyboard]);

  // ── smartphone: niente scorrimento, mai ──
  // Si misura l'altezza reale di lingue + modulo e la si passa al CSS (--need): l'orizzonte scende solo quanto
  // lo spazio visibile permette. Se non basta ancora, si rinuncia prima alla nota demo, poi alla frase di
  // presentazione (data-tight 1 e 2).
  const [tight, setTight] = useState(0);
  useEffect(() => {
    const el = col.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const fit = () => {
      const view = window.visualViewport?.height ?? window.innerHeight;
      const need = el.offsetHeight + 34; // respiro sopra e sotto
      root.current?.style.setProperty('--need', `${need}px`);
      const spare = view - need - view * 0.26; // sopra deve restare almeno un quarto di schermo per la scena
      setTight((now) => (spare < 0 ? Math.min(2, now + 1) : now));
    };
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    window.addEventListener('resize', fit);
    window.visualViewport?.addEventListener('resize', fit);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', fit);
      window.visualViewport?.removeEventListener('resize', fit);
    };
  }, []);

  // cambiando modulo (accesso ↔ registrazione) si riparte dalla versione completa e si rimisura
  useEffect(() => setTight(0), [mode]);

  // profondità: con il mouse, stelle e foglia si spostano appena (solo dove c'è un puntatore preciso)
  useEffect(() => {
    if (prefersReduced() || !window.matchMedia?.('(pointer: fine)').matches) return;
    let frame = 0;
    const move = (e: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        root.current?.style.setProperty('--mx', ((e.clientX / window.innerWidth) * 2 - 1).toFixed(3));
        root.current?.style.setProperty('--my', ((e.clientY / window.innerHeight) * 2 - 1).toFixed(3));
      });
    };
    window.addEventListener('pointermove', move);
    return () => {
      window.removeEventListener('pointermove', move);
      cancelAnimationFrame(frame);
    };
  }, []);

  const skip = useCallback(() => setStage('ready'), []);
  useEffect(() => {
    if (stage === 'ready') return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && skip();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stage, skip]);

  // mentre l'utente scrive, lei ascolta; quando smette, torna a riposo
  const onTyping = useCallback(
    (typing: boolean) => {
      clearTimeout(quiet.current);
      if (leaving.current) return;
      setTyping(true);
      if (typing && avatar.state === 'IDLE') void avatar.setState('LISTENING');
      quiet.current = window.setTimeout(() => {
        setTyping(false);
        if (!leaving.current && avatar.state === 'LISTENING') void avatar.setState('IDLE');
      }, 1800);
    },
    [avatar],
  );
  useEffect(() => () => clearTimeout(quiet.current), []);

  const enter = useCallback(
    async (session: Session) => {
      if (leaving.current || !root.current) return;
      leaving.current = true;
      clearTimeout(quiet.current);
      setCrossing(true);
      setStage('ready');
      // se sta ancora entrando dalla soglia, la si lascia arrivare
      for (let k = 0; k < 40 && !insideRef.current; k++) await sleep(100);
      const reduced = prefersReduced();
      await sleep(reduced ? 0 : 650);
      await crossThreshold(root.current, reduced);
      onEnter(session);
    },
    [onEnter],
  );

  const submit = (c: Credentials) => void enter(demoSession(c.email, c.context, c.name));

  return (
    <div ref={root} className="th" data-stage={stage} data-mode={mode} data-first={first ? '1' : '0'} data-inside={inside ? '1' : '0'} data-crossing={crossing ? '1' : '0'} data-busy={typing || crossing ? '1' : '0'} data-kb={keyboard && !crossing ? '1' : '0'} data-guest={GUEST ? '1' : '0'} data-tight={tight}>
      <Environment>
        <div className="th-figure">
          <AvatarSlot host={host} className="th-figure-slot" />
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

      <div className="th-vignette" aria-hidden />
      <div className="th-scrim" aria-hidden />
      <main
        className="th-col"
        ref={col}
        onFocus={(e) => e.target instanceof HTMLInputElement && e.target.type !== 'radio' && setKeyboard(true)}
      >
        <section className="th-say" aria-live="polite">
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
                  <span>{t.hello}</span>
                </span>
                <span className="th-line">
                  <span>{withName(t.iam)}</span>
                </span>
              </h1>
              <p className="th-sub">{t.sub}</p>
            </>
          )}
        </section>
        <section className="th-act">
          <AuthPanel t={t} mode={mode} busy={crossing} onMode={setMode} onGuest={GUEST ? () => void enter(guestSession()) : undefined} onSubmit={submit} onTyping={onTyping} />
          <p className="th-demo">
            <span className="th-demo-long">{t.demo}</span>
            <span className="th-demo-short">{t.demoShort}</span>
          </p>
        </section>
        {/* dopo il modulo nell'ordine di tastiera; su smartphone il CSS la riporta in cima alla colonna */}
        <LanguageHorizon lang={lang} onPick={setLang} t={t} />
      </main>

      <p className="th-ai">{t.ai}</p>

      {stage !== 'ready' && (
        <button className="th-skip" onClick={skip}>
          {t.skip}
        </button>
      )}

      {/* copia invisibile della scena interna: serve solo a misurare dove arriverà Claudia */}
      <div className="cc th-ghost" data-present="1" aria-hidden>
        <div className="cc-figure" />
      </div>
    </div>
  );
}
