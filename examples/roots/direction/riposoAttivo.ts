/**
 * Regia del riposo attivo (PROTOTIPO, si accende solo con `?riposo=regia`: senza, il riposo è quello approvato).
 *
 * Oggi a riposo Claudia alterna sempre le stesse due clip, una attaccata all'altra: dopo mezzo minuto il ciclo si
 * riconosce. Qui il riposo diventa un comportamento: ogni passo è scelto guardando che cosa sta succedendo.
 *
 *  - CHI SCRIVE VIENE ASCOLTATO: quando l'utente comincia a scrivere, un cenno del capo; poi resta attenta, ferma,
 *    con un cenno ogni tanto. Mentre le si scrive non guarda mai altrove.
 *  - DOPO UNA RISPOSTA: una pausa, poi lo sguardo col sorriso, una volta.
 *  - ATTESA NORMALE: sguardo e cenno si alternano senza schema fisso, separati da pause di durata sempre diversa
 *    sulla posa di riposo, a velocità leggermente variata; mai tre volte lo stesso gesto, mai l'alternanza
 *    A-B-A-B per più di due giri.
 *  - ATTESA LUNGA (nessuno tocca nulla da 45 s): tutto rallenta, pause più lunghe: è presente, non irrequieta.
 *
 * Limite dichiarato: le pause sono sulla posa ferma (le clip esistenti non hanno un tratto calmo da cui ripartire).
 * Una vera base di «presenza calma» richiede una clip nuova; questa regia è già pronta ad accoglierla (`base`).
 *
 * Funzione pura: contesto e sorteggio entrano da fuori, così ogni regola ha la sua prova (tests/unit).
 */
import type { LifeStep } from '../../../src/config/types';

export interface ContestoRiposo {
  /** l'utente sta scrivendo adesso (ultimo tasto da meno di 2,5 s in una casella) */
  scrive: boolean;
  /** ms dall'ultima azione dell'utente (tasto, tocco, puntatore) */
  inattivoMs: number;
  /** ms dalla fine dell'ultima risposta di Claudia (Infinity se non ha ancora risposto) */
  daRispostaMs: number;
}

export interface MemoriaRiposo {
  /** ultime clip di riposo eseguite, la più recente in fondo */
  storia: string[];
  /** in questo episodio di scrittura il cenno d'ascolto è già stato fatto */
  cennoDato: boolean;
  /** la risposta a cui ha già fatto seguire il sorriso (momento in ms dall'avvio) */
  sorrisoPer: number;
  /** quando è partito l'ultimo cenno durante la scrittura */
  ultimoCennoMs: number;
}

export const nuovaMemoria = (): MemoriaRiposo => ({ storia: [], cennoDato: false, sorrisoPer: -1, ultimoCennoMs: -Infinity });

export const RIPOSO = {
  sguardo: 'riposo2',
  cenno: 'ascolto',
  /** clip di presenza calma: oggi non esiste; quando ci sarà basta scriverne il nome qui */
  base: null as string | null,
  attesaLungaMs: 45_000,
  cennoOgniMs: [9_000, 14_000] as const,
} as const;

const tra = (rnd: () => number, a: number, b: number) => a + rnd() * (b - a);

function ricorda(m: MemoriaRiposo, clip: string) {
  m.storia.push(clip);
  if (m.storia.length > 6) m.storia.shift();
}

/** Decide il prossimo passo. `oraMs` è un orologio qualunque che cresce (performance.now()). */
export function prossimoPasso(c: ContestoRiposo, m: MemoriaRiposo, rnd: () => number, oraMs: number, rispostaFinitaMs = -1): LifeStep {
  // 1. chi scrive viene ascoltato
  if (c.scrive) {
    if (!m.cennoDato) {
      m.cennoDato = true;
      m.ultimoCennoMs = oraMs;
      ricorda(m, RIPOSO.cenno);
      return { clip: RIPOSO.cenno, waitMs: tra(rnd, 450, 900), rate: 1 };
    }
    if (oraMs - m.ultimoCennoMs > tra(rnd, RIPOSO.cennoOgniMs[0], RIPOSO.cennoOgniMs[1])) {
      m.ultimoCennoMs = oraMs;
      ricorda(m, RIPOSO.cenno);
      return { clip: RIPOSO.cenno, waitMs: 0, rate: 0.9 };
    }
    return { clip: RIPOSO.base, waitMs: RIPOSO.base ? 0 : 1200 }; // attenta: ferma, non guarda altrove
  }
  m.cennoDato = false;

  // 2. dopo una risposta: pausa, poi lo sguardo col sorriso, una sola volta per risposta
  if (rispostaFinitaMs >= 0 && m.sorrisoPer !== rispostaFinitaMs && c.daRispostaMs < 6000) {
    m.sorrisoPer = rispostaFinitaMs;
    ricorda(m, RIPOSO.sguardo);
    return { clip: RIPOSO.sguardo, waitMs: tra(rnd, 700, 1300), rate: 0.96 };
  }

  const lunga = c.inattivoMs > RIPOSO.attesaLungaMs;
  const s = m.storia;
  const ultima = s[s.length - 1];
  // 3. ogni tanto, invece di un gesto, solo presenza
  if (rnd() < (lunga ? 0.3 : 0.14) && ultima !== 'pausa') {
    ricorda(m, 'pausa');
    return { clip: RIPOSO.base, waitMs: RIPOSO.base ? tra(rnd, 300, 900) : tra(rnd, 1400, lunga ? 3800 : 2600) };
  }
  // 4. sguardo o cenno, senza schema riconoscibile
  const gesti = s.filter((x) => x !== 'pausa');
  const g1 = gesti[gesti.length - 1];
  const g2 = gesti[gesti.length - 2];
  const g3 = gesti[gesti.length - 3];
  const g4 = gesti[gesti.length - 4];
  let clip: string = rnd() < (lunga ? 0.7 : 0.56) ? RIPOSO.sguardo : RIPOSO.cenno;
  if (g1 && g1 === g2) clip = g1 === RIPOSO.sguardo ? RIPOSO.cenno : RIPOSO.sguardo; // mai tre volte lo stesso
  else if (g1 && g2 && g1 === g3 && g2 === g4 && g1 !== g2) clip = g1; // A-B-A-B: il quinto rompe l'alternanza
  ricorda(m, clip);
  return {
    clip,
    waitMs: lunga ? tra(rnd, 2200, 4500) : tra(rnd, 500, 2200),
    rate: lunga ? tra(rnd, 0.88, 0.94) : tra(rnd, 0.94, 1.03),
  };
}

/** `?riposo=regia`: il prototipo è acceso solo su richiesta */
export const regiaRiposoAttiva = (): boolean => typeof location !== 'undefined' && new URLSearchParams(location.search).get('riposo') === 'regia';

/**
 * Collega la regia alla pagina: ascolta tasti e puntatore per sapere se l'utente scrive o è lontano.
 * `rispostaFinita()` dà il momento (performance.now) in cui è finita l'ultima risposta, o -1.
 * `ultimoCenno()` dà il momento in cui è partito l'ultimo cenno del capo, da chiunque sia stato chiesto: la
 * regia della pagina ne fa già uno quando si comincia a scrivere, e qui non va ripetuto.
 */
export function creaRegiaRiposo(rispostaFinita: () => number = () => -1, ultimoCenno: () => number = () => -Infinity): () => LifeStep {
  const m = nuovaMemoria();
  let ultimoTasto = -Infinity;
  let ultimaAzione = performance.now();
  const inCasella = (t: EventTarget | null) => t instanceof HTMLElement && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA');
  window.addEventListener('keydown', (e) => {
    ultimaAzione = performance.now();
    if (inCasella(e.target) && e.key.length === 1) ultimoTasto = ultimaAzione;
  });
  for (const ev of ['pointerdown', 'pointermove', 'touchstart'] as const) window.addEventListener(ev, () => (ultimaAzione = performance.now()), { passive: true });
  return () => {
    const ora = performance.now();
    const fine = rispostaFinita();
    const cenno = ultimoCenno();
    if (ora - ultimoTasto < 2500 && ora - cenno < 6000 && cenno > m.ultimoCennoMs) {
      m.cennoDato = true;
      m.ultimoCennoMs = cenno;
    }
    return prossimoPasso({ scrive: ora - ultimoTasto < 2500, inattivoMs: ora - ultimaAzione, daRispostaMs: fine >= 0 ? ora - fine : Infinity }, m, Math.random, ora, fine);
  };
}
