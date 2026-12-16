/**
 * La soglia — esperienza di ingresso del Command Center.
 * Regia della sequenza: l'ambiente si apre → Claudia si affaccia ed entra → saluta e invita → l'utente sceglie
 * (account oppure ospite) → si attraversa la soglia. Ogni parte ha il suo modulo: scenografia (Environment),
 * personaggio (AvatarStage), scelta e accesso (AuthPanel), lingua (locales, LanguagePicker), sessione
 * dimostrativa (session), transizione (crossing).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAvatarEvent, type AvatarController } from '../../../src/index';
import type { Session } from '../../shared-ui/data';
import { AuthPanel, type AuthMode, type Credentials } from './AuthPanel';
import { AvatarSlot } from './AvatarStage';
import { crossThreshold } from './crossing';
import { Environment } from './Environment';
import { LanguagePicker } from './LanguagePicker';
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
      <span className="th-nb">CLAUD-IA</span>
      {b}
    </>
  );
};
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const prefersReduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/** tempi della sequenza (ms): brevi, e sempre saltabili */
const T = { opening: 2000, stepIn: 2700, invite: 2300, choice: 1300 };

export function Entrance({ avatar, host, onEnter }: { avatar: AvatarController; host: HTMLElement; onEnter: (s: Session) => void }) {
  const { lang, setLang, t } = useLocale();
  const [first] = useState(() => !introSeen() && !prefersReduced());
  const [stage, setStage] = useState<Stage>(first ? 'opening' : 'ready');
  const [mode, setMode] = useState<AuthMode>('choice');
  const [crossing, setCrossing] = useState(false);
  const [inside, setInside] = useState(false); // Claudia ha finito di entrare dalla soglia
  const [ready, setReady] = useState(avatar.isLoaded('intro') && avatar.isLoaded('idle'));
  const root = useRef<HTMLDivElement>(null);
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
    if (stage === 'meeting' && !ready) return; // aspetta il personaggio: intanto la soglia resta accesa
    const next: Record<Exclude<Stage, 'ready'>, [Stage, number]> = {
      opening: ['meeting', T.opening],
      meeting: ['invite', T.invite],
      invite: ['ready', T.choice],
    };
    const [to, ms] = next[stage];
    const id = setTimeout(() => setStage(to), ms);
    return () => clearTimeout(id);
  }, [stage, ready]);

  // ── la coreografia di Claudia: si affaccia, entra, saluta, poi resta in ascolto ──
  const onStage = ready && stage !== 'opening';
  useEffect(() => {
    if (!onStage) return;
    let alive = true;
    (async () => {
      const entered = avatar.setState('INTRO');
      await sleep(prefersReduced() ? 0 : T.stepIn);
      if (!alive) return;
      insideRef.current = true;
      setInside(true);
      await entered;
      if (!alive || leaving.current) return;
      if (first) await avatar.setState('GREETING');
      if (alive && !leaving.current && avatar.state !== 'LISTENING') void avatar.setState('IDLE');
    })();
    return () => {
      alive = false;
    };
  }, [onStage, avatar, first]);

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
      if (typing && avatar.state === 'IDLE') void avatar.setState('LISTENING');
      quiet.current = window.setTimeout(() => {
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
    <div ref={root} className="th" data-stage={stage} data-mode={mode} data-first={first ? '1' : '0'} data-inside={inside ? '1' : '0'} data-crossing={crossing ? '1' : '0'}>
      <Environment words={{ nature: t.nature, intelligence: t.intelligence }}>
        <div className="th-figure">
          <AvatarSlot host={host} className="th-figure-slot" />
        </div>
      </Environment>

      <section className="th-say" aria-live="polite">
        {crossing ? (
          <h1 key="cross">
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
        <AuthPanel t={t} mode={mode} busy={crossing} onMode={setMode} onGuest={() => void enter(guestSession())} onSubmit={submit} onTyping={onTyping} />
        <p className="th-demo">{mode === 'choice' ? t.demoTag : t.demo}</p>
      </section>

      <footer className="th-plinth">
        <div className="th-brand">
          <span className="th-brand-co">
            Evergreen <em>Life</em>
          </span>
          <span className="th-brand-ia">
            <ClaudiaMark size={22} /> CLAUD-IA
          </span>
        </div>
        <p className="th-ai">{t.ai}</p>
        <LanguagePicker lang={lang} onPick={setLang} t={t} />
      </footer>

      {stage !== 'ready' && (
        <button className="th-skip" onClick={skip}>
          {t.skip}
        </button>
      )}

      {/* copia invisibile della scena interna: serve solo a misurare dove arriveranno Claudia e gli anelli */}
      <div className="cc th-ghost" data-present="1" aria-hidden>
        <div className="orbit">
          <span className="ring ring--1" />
          <span className="ring ring--3" />
        </div>
        <div className="cc-figure" />
      </div>
    </div>
  );
}
