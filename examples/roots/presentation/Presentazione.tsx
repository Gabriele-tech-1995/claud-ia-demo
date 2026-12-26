/**
 * Modalità presentazione per l'evento (?presentazione=1): nascosta a chi visita il sito normalmente.
 * Da qui chi presenta può: scegliere una delle sei atmosfere e la stagione, far partire una qualsiasi delle sette
 * animazioni di Claudia, mostrare il cambio lingua con la foglia, far accadere un momento del paesaggio,
 * avviare il percorso completo (accesso dimostrativo → saluto → messaggio → risposta → avviso) e azzerare tutto.
 * Si basa sulla diagnostica delle atmosfere e sulla regia: non c'è un secondo motore. Tutto avviene nella pagina,
 * senza servizi esterni; i dati di accesso del percorso sono dimostrativi e non escono dal browser.
 * «Prepara presentazione offline» salva tutta la demo sul dispositivo e verifica che si apra senza rete (OfflinePanel).
 * Tasto P: nasconde o mostra il pannello (sul palco resta solo la scena). Tasti 1–7: le animazioni, anche a pannello nascosto.
 */
import { useEffect, useRef, useState } from 'react';
import type { AvatarController } from '../../../src/index';
import type { Clock } from '../atmosphere/clock';
import type { Atmosphere } from '../atmosphere/phases';
import { AtmosphereDebug } from '../atmosphere/AtmosphereDebug';
import { emitMomento } from '../atmosphere/moments';
import { LANGS, type Lang } from '../entrance/locales';
import type { Regia } from '../direction/Regia';
import { ROOTS_PHONE } from '../direction/useRegia';
import type { ClaudiaCue } from '../../../src/config/claudia';
import { OfflinePanel } from './OfflinePanel';
import { controllata, preparaOffline, statoOffline } from '../offline/offline';
import { INTRO_SEEN } from '../entrance/session';
import { palcoAttivo } from './palco';
import { usePalcoGuardie } from './palcoGuardie';

export const presentazioneAttiva = () => {
  try {
    return new URLSearchParams(window.location.search).get('presentazione') === '1' || palcoAttivo();
  } catch {
    return false;
  }
};

const ANIMAZIONI: Array<{ label: string; cue: ClaudiaCue | 'riposo' }> = [
  { label: 'Saluto', cue: 'saluto' },
  { label: 'Riposo', cue: 'riposo' },
  { label: 'Riposo 2 (sguardo)', cue: 'sguardo' },
  { label: 'Cenno del capo', cue: 'ascolto' },
  { label: 'Spiegazione', cue: 'spiegazione' },
  { label: 'Gesto per il modulo', cue: 'gesto' },
];

/**
 * Rifà l'entrata di Claudia: la pagina si riapre com'è (stessa ora, stessa lingua, stesso pannello) e lei entra
 * di nuovo dal bordo. Le clip sono già sul dispositivo, quindi riparte subito anche senza rete.
 */
function rifaiEntrata() {
  try {
    sessionStorage.removeItem(INTRO_SEEN);
  } catch {
    /* l'introduzione verrà comunque riproposta */
  }
  window.location.reload();
}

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

/**
 * Le frasi che il percorso scrive nella lingua scelta: un saluto che Claudia riconosce (chat/testi.ts, isHello)
 * e una domanda vera che riceve l'avviso «chat non ancora attiva». L'indirizzo è di prova (dominio riservato
 * example.com) e la password resta nel browser.
 */
const FRASI: Record<Lang, { ciao: string; domanda: string; email: string }> = {
  it: { ciao: 'Ciao CLAUD-IA', domanda: 'Dov’è il mio ordine?', email: 'laura@example.com' },
  en: { ciao: 'Hello CLAUD-IA', domanda: 'Where is my order?', email: 'laura@example.com' },
  fr: { ciao: 'Bonjour CLAUD-IA', domanda: 'Où est ma commande\u00a0?', email: 'laura@example.com' },
  de: { ciao: 'Hallo CLAUD-IA', domanda: 'Wo ist meine Bestellung?', email: 'laura@example.com' },
  es: { ciao: 'Hola CLAUD-IA', domanda: '¿Dónde está mi pedido?', email: 'laura@example.com' },
  pt: { ciao: 'Olá CLAUD-IA', domanda: 'Onde está a minha encomenda?', email: 'laura@example.com' },
  ro: { ciao: 'Bună CLAUD-IA', domanda: 'Unde este comanda mea?', email: 'laura@example.com' },
  ru: { ciao: 'Привет, CLAUD-IA', domanda: 'Где мой заказ?', email: 'laura@example.com' },
  lv: { ciao: 'Sveiki, CLAUD-IA', domanda: 'Kur ir mans pasūtījums?', email: 'laura@example.com' },
  bg: { ciao: 'Здравей, CLAUD-IA', domanda: 'Къде е поръчката ми?', email: 'laura@example.com' },
};
const linguaAttuale = (): Lang => {
  const l = document.documentElement.lang as Lang;
  return l in FRASI ? l : 'it';
};

export function Presentazione({ avatar, regia, clock, atm, inside }: { avatar: AvatarController; regia: Regia | null; clock: Clock; atm: Atmosphere; inside: boolean }) {
  // sul palco (?palco=1) il pannello parte nascosto: in sala si vede solo la scena, P lo mostra
  const [shown, setShown] = useState(() => !palcoAttivo());
  const guardie = usePalcoGuardie(palcoAttivo());
  // su telefono parte chiuso: la scena resta visibile, si apre con +
  const [open, setOpen] = useState(() => !window.matchMedia?.(ROOTS_PHONE).matches);
  const [status, setStatus] = useState('');
  const [loaded, setLoaded] = useState(0);
  const run = useRef(0);
  const [running, setRunning] = useState(false);

  // Assetto da palco: la copia per funzionare senza rete si completa da sola, senza che nessuno debba aprire il
  // pannello e premere «Prepara». Parte dopo l'entrata (non le toglie banda) e riprova quando la rete torna.
  useEffect(() => {
    if (!palcoAttivo()) return;
    let vivo = true;
    let inCorso = false;
    const completa = async () => {
      if (!vivo || inCorso || !navigator.onLine) return;
      inCorso = true;
      try {
        await controllata(8000);
        const s = await statoOffline();
        if (vivo && s && s.archiviazione && s.presenti < s.totale) await preparaOffline(() => undefined);
      } catch {
        /* si riprova al prossimo ritorno della rete */
      }
      inCorso = false;
    };
    const t = window.setTimeout(completa, 12000);
    window.addEventListener('online', completa);
    return () => {
      vivo = false;
      window.clearTimeout(t);
      window.removeEventListener('online', completa);
    };
  }, []);

  // in sala si precarica TUTTO, esplicitamente: il contatore conta solo le clip arrivate per intero
  // (riproducibili senza attese di rete), ed è leggibile anche da codice in window.__presentazione
  useEffect(() => {
    const names = avatar.clipNames;
    const tick = () => {
      const full = names.filter((n) => avatar.isBuffered(n));
      setLoaded(full.length);
      (window as unknown as { __presentazione?: unknown }).__presentazione = { pronte: full, totale: names.length };
    };
    // con il salvataggio offline attivo si aspetta (al massimo 4 s) che il Service Worker controlli la pagina:
    // così le clip precaricate passano da lui e restano salvate, senza riscaricarle con «Prepara»
    void controllata(4000)
      .then(() => avatar.preload(names))
      .then(tick, tick);
    const id = window.setInterval(tick, 700);
    return () => window.clearInterval(id);
  }, [avatar]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      // le scorciatoie del browser (Cmd+0 azzera lo zoom, Cmd+1 cambia scheda) non devono muovere la scena
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'p' || e.key === 'P') setShown((s) => !s);
      // i numeri: le animazioni anche a pannello nascosto (nell'ordine dei pulsanti); 0 rifà l'entrata
      if (e.key === '0') return rifaiEntrata();
      const k = Number(e.key);
      if (k >= 1 && k <= ANIMAZIONI.length) animaRef.current(ANIMAZIONI[k - 1].cue);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => () => void (run.current += 1), []);

  // lo stato mostra solo ciò che accade davvero: «in corso» quando la clip parte, «in attesa» se Claudia sta
  // finendo un altro gesto, poi l'esito. Conta solo l'ultimo comando dato.
  const comando = useRef(0);
  const anima = (cue: ClaudiaCue | 'riposo') => {
    const n = ++comando.current;
    if (cue === 'riposo') {
      void avatar.setState('IDLE');
      return setStatus('Animazione: riposo');
    }
    if (!regia) return setStatus('Regia non ancora pronta: riprova tra un attimo');
    const nome = (c: ClaudiaCue | null) => ANIMAZIONI.find((a) => a.cue === c)?.label ?? c ?? '';
    const done = regia.dimostra(cue);
    const show = () => {
      if (n !== comando.current) return;
      if (regia.cues.current === cue) setStatus(`Animazione in corso: ${nome(cue)}`);
      else if (regia.cues.waiting === cue) setStatus(`In attesa: ${nome(cue)}, parte appena finisce «${nome(regia.cues.current)}»`);
    };
    show();
    const off = regia.cues.subscribe(show);
    void done.then((out) => {
      off();
      if (n !== comando.current) return;
      const esito: Record<string, string> = {
        played: `Animazione completata: ${nome(cue)}`,
        interrupted: `${nome(cue)}: interrotta da un'animazione più importante`,
        superseded: `${nome(cue)}: sostituita dal comando successivo`,
      };
      setStatus(esito[out] ?? `${nome(cue)}: non eseguita (${out})`);
    });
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
      const frasi = FRASI[linguaAttuale()];
      await type(email, frasi.email, alive);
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
      await type(input, FRASI[linguaAttuale()].ciao, alive, 150);
      await sleep(700);
      if (!alive()) return;
      $('.cmd-send')?.click();
      setStatus('Percorso: risposta (spiegazione)');
      await sleep(7000);
      await type(input, FRASI[linguaAttuale()].domanda, alive, 120);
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
    // si riparte con lo stesso indirizzo: l'assetto scelto (palco, ora, fuso) resta quello
    const q = new URLSearchParams(window.location.search);
    if (!palcoAttivo()) q.set('presentazione', '1');
    window.location.href = `${window.location.pathname}?${q.toString()}`;
  };

  if (!shown) return null;
  return (
    <aside className="pres" aria-label="Modalità presentazione">
      <div className="pres-head">
        <strong>Presentazione</strong>
        <small>
          {loaded < avatar.clipNames.length ? `precarico le clip: ${loaded}/${avatar.clipNames.length}` : `clip pronte ${loaded}/${avatar.clipNames.length}`} · P nasconde · 1–{ANIMAZIONI.length} animazioni · 0 entrata
          {palcoAttivo() && ` · schermo ${guardie.schermoAcceso === null ? 'da tenere acceso a mano (questo browser non lo fa da sé)' : guardie.schermoAcceso ? 'tenuto acceso' : 'non ancora bloccato: tocca la pagina'}`}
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
            <button type="button" onClick={rifaiEntrata}>
              Rifai l’entrata
            </button>
            <button type="button" onClick={azzera}>
              Azzera
            </button>
          </div>
          <p className="pres-status" role="status">
            {status || 'Pronto.'}
          </p>
          <OfflinePanel />
          <AtmosphereDebug clock={clock} atm={atm} inline />
        </>
      )}
    </aside>
  );
}
