/* Test della regia di Claudia (examples/roots/direction/Regia.ts) con un controller finto e un orologio manuale. */
import { Regia, REGIA, type MomentoEvent } from '../../examples/roots/direction/Regia';
import type { RegiaHost } from '../../examples/roots/direction/Regia';
import type { PlayOutcome } from '../../src/engine/types';
import type { AvatarEventMap, AvatarState } from '../../src/controller/types';

let failures = 0;
const ok = (cond: boolean, msg: string) => {
  console.log(`${cond ? 'ok  ' : 'FAIL'} ${msg}`);
  if (!cond) failures++;
};
const tick = () => new Promise((r) => setTimeout(r, 0));
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Fn = (p: unknown) => void;
class FakeHost implements RegiaHost {
  state: AvatarState = 'IDLE';
  played: string[] = [];
  loaded = new Set(['riposo', 'riposo2', 'saluto', 'gesto', 'ascolto', 'spiegazione']);
  private fns = new Map<string, Set<Fn>>();
  private cur: ((o: PlayOutcome) => void) | null = null;
  play(name: string) {
    this.cur?.('interrupted');
    this.played.push(name);
    this.emit('clipstart', { name, loop: false, state: this.state });
    return new Promise<PlayOutcome>((r) => (this.cur = r));
  }
  finish() {
    const c = this.cur;
    this.cur = null;
    c?.('ended');
  }
  async setState(s: AvatarState) {
    this.state = s;
  }
  setVisible() {}
  isLoaded(n: string) {
    return this.loaded.has(n);
  }
  on<K extends keyof AvatarEventMap>(type: K, fn: (p: AvatarEventMap[K]) => void) {
    if (!this.fns.has(type)) this.fns.set(type, new Set());
    this.fns.get(type)!.add(fn as Fn);
    return () => void this.fns.get(type)!.delete(fn as Fn);
  }
  emit(type: string, p: unknown) {
    this.fns.get(type)?.forEach((f) => f(p));
  }
}

function setup(o: { reduced?: boolean; hidden?: boolean; layout?: 'desktop' | 'mobile'; birds?: number; stars?: number; random?: number } = {}) {
  const host = new FakeHost();
  let t = 1_000_000;
  const momenti: MomentoEvent[] = [];
  const regia = new Regia(host, {
    layout: () => o.layout ?? 'desktop',
    reduced: () => !!o.reduced,
    hidden: () => !!o.hidden,
    ambiente: () => ({ birds: o.birds ?? 0, stars: o.stars ?? 0 }),
    onMomento: (m) => momenti.push(m),
    now: () => t,
    random: () => o.random ?? 0,
  });
  return { host, regia, momenti, advance: (ms: number) => (t += ms) };
}

async function main() {
  {
    // scrittura: l'ascolto parte alla prima battuta, i tasti successivi non lo riavviano
    const { host, regia, advance } = setup();
    regia.scrittura();
    await tick();
    for (let i = 0; i < 20; i++) advance(150), regia.scrittura();
    await tick();
    ok(host.played.filter((c) => c === 'ascolto').length === 1, 'scrittura: un solo ascolto per frase, non a ogni tasto');
    host.finish();
    await tick();
    advance(REGIA.ascolto.quietMs + 100);
    regia.scrittura();
    await tick();
    ok(host.played.filter((c) => c === 'ascolto').length === 1, 'scrittura: nuova frase troppo presto dopo il precedente ascolto → niente');
    advance(REGIA.ascolto.cooldownMs);
    regia.scrittura();
    await tick();
    ok(host.played.filter((c) => c === 'ascolto').length === 2, 'scrittura: dopo la pausa minima l\u2019ascolto torna');
    regia.dispose();
  }
  {
    // accesso: saluto, oppure sorriso se ha appena salutato all'arrivo
    const a = setup();
    const p = a.regia.accesso();
    await tick();
    ok(a.host.played[0] === 'saluto', 'accesso: saluta');
    a.host.finish();
    ok((await p) === 'played', 'accesso: saluto suonato fino alla fine');
    a.regia.dispose();
    const b = setup();
    b.host.emit('clipstart', { name: 'saluto', loop: false, state: 'GREETING' });
    b.advance(5000);
    void b.regia.accesso();
    await tick();
    // dal 23/12/2026 sorriso ed errore non hanno ancora una clip col volto nuovo: usano il cenno del capo («ascolto»)
    ok(b.host.played[0] === 'ascolto', 'accesso: appena salutato all\u2019arrivo → sorride (cenno del capo) invece di risalutare');
    b.regia.dispose();
  }
  {
    // sorriso con pausa minima; errore interrompe una spiegazione; niente gesti con meno movimento o pagina nascosta
    const { host, regia, advance } = setup();
    void regia.positivo();
    await tick();
    host.finish();
    await tick();
    advance(3000);
    ok((await regia.positivo()) === 'dropped', 'sorriso: non due volte di fila');
    void regia.risposta();
    await tick();
    const e = regia.errore();
    await tick();
    ok(host.played.slice(-2).join() === 'spiegazione,ascolto', 'errore (cenno del capo) interrompe la spiegazione (priorità)');
    host.finish();
    ok((await e) === 'played', 'errore suonato');
    regia.dispose();
    {
      // rete lenta: un gesto facoltativo la cui clip non è ancora tutta scaricata non parte (andrebbe a scatti);
      // viene messa in scarico e la volta dopo parte
      const l = setup();
      const pronte = new Set<string>();
      const chieste: string[] = [];
      (l.host as RegiaHost).isBuffered = (n) => pronte.has(n);
      (l.host as RegiaHost).preload = (n) => (chieste.push(...n), Promise.resolve());
      ok((await l.regia.positivo()) === 'dropped' && l.host.played.length === 0, 'rete lenta: clip non scaricata per intero → il gesto non parte');
      ok(chieste.includes('ascolto'), 'rete lenta: la clip viene messa in scarico');
      // rete normale: la clip arriva mentre la si aspetta e il gesto parte lo stesso, con un attimo di ritardo
      (l.host as RegiaHost).preload = (n) => new Promise((r) => setTimeout(() => (n.forEach((x) => pronte.add(x)), r()), 30));
      void l.regia.risposta();
      await wait(80);
      ok(l.host.played[0] === 'spiegazione', 'rete normale: la clip arriva durante l\u2019attesa e il gesto parte');
      l.regia.dispose();
    }
    const r = setup({ reduced: true });
    ok((await r.regia.risposta()) === 'dropped' && r.host.played.length === 0, 'meno movimento: nessun gesto');
    r.regia.dispose();
    const h = setup({ hidden: true });
    void h.regia.scrittura();
    await tick();
    ok(h.host.played.length === 0, 'pagina nascosta: nessun gesto');
    h.regia.dispose();
  }
  {
    // cambio lingua su computer: la foglia cade subito, la lingua cambia al culmine dello sguardo, poi un sorriso
    const { host, regia } = setup({ layout: 'desktop' });
    const log: string[] = [];
    const out = regia.lingua(() => log.push('lingua'), () => log.push('foglia'));
    await tick();
    ok(out === 'sequenza' && host.played[0] === 'riposo2', 'lingua (computer): sequenza con lo sguardo (riposo 2)');
    ok(log.join() === 'foglia', 'lingua (computer): la foglia si stacca subito, la lingua aspetta');
    host.emit('frame', { name: 'riposo2', time: 1.5 });
    ok(log.join() === 'foglia', 'lingua: a 1,5 s non è ancora cambiata');
    host.emit('frame', { name: 'riposo2', time: 2.3 });
    ok(log.join() === 'foglia,lingua', 'lingua: cambia al culmine dello sguardo');
    host.finish();
    await tick();
    await tick();
    ok(host.played.at(-1) === 'ascolto', 'lingua: tornata frontale, accoglie con un sorriso (cenno del capo)');
    regia.dispose();
  }
  {
    // telefono: la foglia cade quando lei comincia a voltarsi
    const { host, regia } = setup({ layout: 'mobile' });
    const log: string[] = [];
    regia.lingua(() => log.push('lingua'), () => log.push('foglia'));
    await tick();
    ok(log.length === 0, 'lingua (telefono): nulla prima che lei si volti');
    host.emit('frame', { name: 'riposo2', time: 1.0 });
    ok(log.join() === 'foglia', 'lingua (telefono): la foglia cade quando lei guarda il ramo');
    // secondo clic durante la sequenza: la precedente si completa subito
    const log2: string[] = [];
    regia.lingua(() => log2.push('lingua'), () => log2.push('foglia'));
    ok(log.join() === 'foglia,lingua', 'lingua: un secondo clic completa subito la sequenza precedente');
    regia.dispose();
    ok(log2.includes('lingua'), 'lingua: chiudendo la regia la lingua scelta viene comunque applicata');
  }
  {
    // rete di sicurezza: se la clip non avanza la lingua cambia comunque entro maxWaitMs
    const { regia } = setup();
    const log: string[] = [];
    regia.lingua(() => log.push('lingua'), () => log.push('foglia'));
    await wait(REGIA.lingua.maxWaitMs + 60);
    ok(log.join() === 'foglia,lingua', 'lingua: clip ferma → cambia comunque entro il tempo massimo');
    regia.dispose();
    // clip mancante, Claudia occupata, meno movimento: tutto subito
    const m = setup();
    m.host.loaded.delete('riposo2');
    const l2: string[] = [];
    ok(m.regia.lingua(() => l2.push('lingua'), () => l2.push('foglia')) === 'subito' && l2.length === 2, 'lingua: clip mancante → subito');
    m.regia.dispose();
    const b = setup();
    b.host.state = 'GREETING';
    ok(b.regia.lingua(() => undefined, () => undefined) === 'subito', 'lingua: Claudia occupata → subito');
    b.regia.dispose();
    const r = setup({ reduced: true });
    ok(r.regia.lingua(() => undefined, () => undefined) === 'subito' && r.host.played.length === 0, 'lingua: meno movimento → subito, senza animazione');
    r.regia.dispose();
  }
  {
    // momento nello sguardo: di giorno uno stormo dalla parte dove lei guarda, ma non spesso
    const { host, regia, momenti, advance } = setup({ birds: 0.8, random: 0.1 });
    host.emit('clipstart', { name: 'riposo2', loop: false, state: 'IDLE' });
    await wait(700);
    ok(momenti.length === 1 && momenti[0].kind === 'stormo' && momenti[0].side === 'r', 'sguardo a riposo: stormo dalla parte dove guarda');
    ok((momenti[0]?.lead ?? 0) > 0, 'sguardo: lo stormo è già in volo, al culmine è nel cielo dalla sua parte');
    advance(20_000);
    host.emit('clipstart', { name: 'riposo2', loop: false, state: 'IDLE' });
    await wait(700);
    ok(momenti.length === 1, 'sguardo: non un altro momento poco dopo');
    regia.dispose();
    const n = setup({ birds: 0, stars: 0.9, random: 0.1 });
    n.host.emit('clipstart', { name: 'riposo2', loop: false, state: 'IDLE' });
    await wait(700);
    ok(n.momenti.length === 0, 'stella: non prima che lei cominci a voltarsi');
    await wait(700);
    ok(n.momenti[0]?.kind === 'stella', 'col buio: una stella cadente invece dello stormo');
    n.regia.dispose();
    const q = setup({ birds: 0.8, random: 0.9 });
    q.host.emit('clipstart', { name: 'riposo2', loop: false, state: 'IDLE' });
    await wait(700);
    ok(q.momenti.length === 0, 'sguardo: il più delle volte non succede nulla');
    q.regia.dispose();
  }
  console.log(failures ? `\n${failures} test falliti` : '\nTutti i test superati');
  if (failures) process.exit(1);
}
void main();
