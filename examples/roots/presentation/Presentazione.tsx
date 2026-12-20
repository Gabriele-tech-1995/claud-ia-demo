/**
 * Modalità presentazione per l'evento (?presentazione=1): nascosta a chi visita il sito normalmente.
 * Da qui chi presenta può: scegliere una delle sei atmosfere e la stagione, far partire una qualsiasi delle sette
 * animazioni di Claudia, mostrare il cambio lingua con la foglia, far accadere un momento del paesaggio,
 * avviare il percorso completo (accesso dimostrativo → saluto → messaggio → risposta → avviso) e azzerare tutto.
 * Si basa sulla diagnostica delle atmosfere e sulla regia: non c'è un secondo motore. Tutto avviene nella pagina,
 * senza servizi esterni; i dati di accesso del percorso sono dimostrativi e non escono dal browser.
 * Tasto P: nasconde o mostra il pannello (sul palco resta solo la scena). Tasti 1–7: le animazioni, anche a pannello nascosto.
 */
import { useEffect, useRef, useState } from 'react';
import type { AvatarController } from '../../../src/index';
import type { Clock } from '../atmosphere/clock';
import type { Atmosphere } from '../atmosphere/phases';
import { AtmosphereDebug } from '../atmosphere/AtmosphereDebug';
import { emitMomento } from '../atmosphere/moments';
import { LANGS } from '../entrance/locales';
import type { Regia } from '../direction/Regia';
import { ROOTS_PHONE } from '../direction/useRegia';
import type { ClaudiaCue } from '../../../src/config/claudia';

export const presentazioneAttiva = () => {
  try {
    return new URLSearchParams(window.location.search).get('presentazione') === '1';
  } catch {
    return false;
  }
};

const ANIMAZIONI: Array<{ label: string; cue: ClaudiaCue | 'riposo' }> = [
  { label: 'Saluto', cue: 'saluto' },
  { label: 'Riposo', cue: 'riposo' },
  { label: 'Riposo 2 (sguardo)', cue: 'sguardo' },
  { label: 'Ascolto', cue: 'ascolto' },
  { label: 'Spiegazione', cue: 'spiegazione' },
  { label: 'Sorriso', cue: 'sorriso' },
  { label: 'Errore', cue: 'errore' },
];

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector<T>(s);
const visible = (el: Element | null) => !!el && (el as HTMLElement).offsetParent !== null;
/** scrive in un campo come farebbe una persona: React riceve ogni battuta */
async function type(el: HTMLInputElement, text: string, alive: () => boolean, ms = 110) {
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  el.focus({ preventScroll: true });
  for (let i = 1; i <= text.length && alive(); i++) {
    set.call(el, text.slice(0, i));
    el.dispatchEvent(new Event('input', { bubbles: true }));
    await sleep(ms + Math.random() * 60);
  }
}
async function waitFor(sel: string, alive: () => boolean, ms = 12000) {
  const t0 = performance.now();
  while (alive() && performance.now() - t0 < ms) {
    const el = $(sel);
    if (el && visible(el)) return el;
    await sleep(120);
  }
  return null;
}

export function Presentazione({ avatar, regia, clock, atm, inside }: { avatar: AvatarController; regia: Regia | null; clock: Clock; atm: Atmosphere; inside: boolean }) {
  const [shown, setShown] = useState(true);
  // su telefono parte chiuso: la scena resta visibile, si apre con +
  const [open, setOpen] = useState(() => !window.matchMedia?.(ROOTS_PHONE).matches);
  const [status, setStatus] = useState('');
  const [loaded, setLoaded] = useState(0);
  const run = useRef(0);
  const [running, setRunning] = useState(false);

  // in sala si precarica TUTTO, esplicitamente: il contatore conta solo le clip arrivate per intero
  // (riproducibili senza attese di rete), ed è leggibile anche da codice in window.__presentazione
  useEffect(() => {
    const names = avatar.clipNames;
    const tick = () => {
      const full = names.filter((n) => avatar.isBuffered(n));
      setLoaded(full.length);
      (window as unknown as { __presentazione?: unknown }).__presentazione = { pronte: full, totale: names.length };
    };
    void avatar.preload(names).then(tick, tick);
    const id = window.setInterval(tick, 700);
    return () => window.clearInterval(id);
  }, [avatar]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      if (e.key === 'p' || e.key === 'P') setShown((s) => !s);
      // 1–7: le sette animazioni anche a pannello nascosto (nell'ordine dei pulsanti)
      const k = Number(e.key);
      if (k >= 1 && k <= ANIMAZIONI.length) animaRef.current(ANIMAZIONI[k - 1].cue);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => () => void (run.current += 1), []);

  const anima = (cue: ClaudiaCue | 'riposo') => {
    if (cue === 'riposo') void avatar.setState('IDLE');
    else void regia?.dimostra(cue);
    setStatus(`Animazione: ${cue}`);
  };
  const animaRef = useRef(anima);
  animaRef.current = anima;

  const lingua = async () => {
    if (inside) return setStatus('Il cambio lingua con la foglia si mostra nella schermata d’ingresso.');
    const cur = document.documentElement.lang;
    const k = LANGS.findIndex((l) => l.code === cur);
    const next = LANGS[(k + 1) % LANGS.length].code;
    const leaf = $(`.rs-leaf[lang=${next}]`);
    if (visible(leaf)) leaf!.click();
    else {
      $('.rs-chip')?.click();
      await sleep(380);
      $(`.rs-sprig button[lang=${next}]`)?.click();
    }
    setStatus(`Cambio lingua: ${next.toUpperCase()}`);
  };

  const percorso = async () => {
    const id = ++run.current;
    const alive = () => run.current === id;
    setRunning(true);
    try {
      if (inside) {
        $('.tool--profile')?.click();
        await sleep(300);
        $('.pop-exit')?.click();
        await sleep(2200);
      }
      setStatus('Percorso: accesso dimostrativo');
      if (visible($('.th-start'))) $('.th-start')!.click();
      const email = (await waitFor('.th-field input[type=email]', alive)) as HTMLInputElement | null;
      if (!email || !alive()) return;
      await type(email, 'laura@example.com', alive);
      const pw = $<HTMLInputElement>('.th-field input[type=password]');
      if (pw) await type(pw, 'demo', alive);
      await sleep(500);
      if (!alive()) return;
      $('.th-act .th-go')?.click();
      const input = (await waitFor('.cmd-bar input', alive, 15000)) as HTMLInputElement | null;
      if (!input || !alive()) return;
      setStatus('Percorso: Claudia accoglie');
      await sleep(6500);
      setStatus('Percorso: si scrive (ascolto)');
      await type(input, 'Ciao CLAUD-IA', alive, 150);
      await sleep(700);
      if (!alive()) return;
      $('.cmd-send')?.click();
      setStatus('Percorso: risposta (spiegazione)');
      await sleep(7000);
      await type(input, 'Dov’è il mio ordine?', alive, 120);
      await sleep(600);
      if (!alive()) return;
      $('.cmd-send')?.click();
      setStatus('Percorso: avviso «chat non ancora attiva» (scuse)');
      await sleep(5000);
      if (alive()) setStatus('Percorso completato');
    } finally {
      if (alive()) setRunning(false);
    }
  };

  const azzera = () => {
    run.current += 1;
    try {
      ['claudia-lang', 'claudia-visite', 'claudia-frasi-recenti'].forEach((k) => localStorage.removeItem(k));
      sessionStorage.clear();
    } catch {
      /* niente da azzerare */
    }
    window.location.href = `${window.location.pathname}?presentazione=1`;
  };

  if (!shown) return null;
  return (
    <aside className="pres" aria-label="Modalità presentazione">
      <div className="pres-head">
        <strong>Presentazione</strong>
        <small>
          {loaded < avatar.clipNames.length ? `precarico le clip: ${loaded}/${avatar.clipNames.length}` : `clip pronte ${loaded}/${avatar.clipNames.length}`} · P nasconde · 1–7 animazioni
        </small>
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          {open ? '–' : '+'}
        </button>
      </div>
      {open && (
        <>
          <p className="pres-label">Animazioni di Claudia</p>
          <div className="pres-set">
            {ANIMAZIONI.map((a) => (
              <button key={a.cue} type="button" onClick={() => anima(a.cue)}>
                {a.label}
              </button>
            ))}
          </div>
          <p className="pres-label">Il mondo reagisce</p>
          <div className="pres-set">
            <button type="button" onClick={lingua}>
              Cambio lingua (foglia)
            </button>
            <button type="button" onClick={() => emitMomento({ kind: 'stormo', side: 'r', reason: 'presentazione', lead: 0.22 })}>
              Stormo
            </button>
            <button type="button" onClick={() => emitMomento({ kind: 'folata', side: 'l', reason: 'presentazione' })}>
              Folata
            </button>
            <button type="button" onClick={() => emitMomento({ kind: 'stella', side: 'r', reason: 'presentazione' })}>
              Stella cadente
            </button>
          </div>
          <p className="pres-label">Percorso</p>
          <div className="pres-set">
            <button type="button" className="pres-go" onClick={percorso} disabled={running}>
              {running ? 'In corso…' : 'Percorso completo'}
            </button>
            {running && (
              <button type="button" onClick={() => ((run.current += 1), setRunning(false), setStatus('Percorso interrotto'))}>
                Interrompi
              </button>
            )}
            <button type="button" onClick={azzera}>
              Azzera
            </button>
          </div>
          <p className="pres-status" role="status">
            {status || 'Pronto.'}
          </p>
          <AtmosphereDebug clock={clock} atm={atm} inline />
        </>
      )}
    </aside>
  );
}
