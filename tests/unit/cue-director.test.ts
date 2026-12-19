/* Test del CueDirector con un controller finto e un orologio manuale. Avvio: npm run test:unit */
import { CueDirector, type CueHost } from '../../src/controller/CueDirector';
import type { PlayOutcome } from '../../src/engine/types';
import type { AvatarState } from '../../src/controller/types';
import type { CueRules } from '../../src/config/types';

/** regole di prova: coprono attesa, priorità, varianti per composizione, alternanza e congedo */
const RULES: CueRules = {
  goodbye: { clip: 'goodbye', priority: 100, ttlMs: 3000, then: 'leave' },
  error: { clip: 'error', priority: 90, ttlMs: 1500 },
  language: { clip: { desktop: 'language-desktop', mobile: 'language-mobile' }, priority: 80, ttlMs: 1500 },
  confirm: { clip: 'confirm', priority: 60, ttlMs: 1200 },
  welcome: { clip: 'welcome', priority: 50, ttlMs: 4000, oncePerEntry: true },
  smile: { clip: 'smile', priority: 40, ttlMs: 1200 },
  explain: { clip: ['explain', 'explain2'], priority: 30, ttlMs: 800 },
};

let failures = 0;
const ok = (cond: boolean, msg: string) => {
  console.log(`${cond ? 'ok  ' : 'FAIL'} ${msg}`);
  if (!cond) failures++;
};
const tick = () => new Promise((r) => setTimeout(r, 0));

class FakeHost implements CueHost {
  state: AvatarState = 'IDLE';
  played: string[] = [];
  states: AvatarState[] = [];
  visible: boolean[] = [];
  private cur: ((o: PlayOutcome) => void) | null = null;
  play(name: string) {
    this.cur?.('interrupted');
    this.played.push(name);
    return new Promise<PlayOutcome>((r) => (this.cur = r));
  }
  finish() {
    const c = this.cur;
    this.cur = null;
    c?.('ended');
  }
  setState(s: AvatarState) {
    this.states.push(s);
    this.state = s;
    return Promise.resolve();
  }
  setVisible(v: boolean) {
    this.visible.push(v);
  }
}

async function main() {
  let now = 0;
  const mk = (layout: 'desktop' | 'mobile' = 'desktop') => {
    const h = new FakeHost();
    return { h, d: new CueDirector(h, RULES, { layout, now: () => now }) };
  };

  {
    const { h, d } = mk();
    const p1 = d.trigger('welcome');
    h.finish();
    ok((await p1) === 'played', 'il benvenuto suona');
    ok((await d.trigger('welcome')) === 'once', 'il benvenuto non si ripete nello stesso ingresso');
    d.enterExperience();
    const p2 = d.trigger('welcome');
    h.finish();
    ok((await p2) === 'played', 'dopo un nuovo ingresso il benvenuto torna disponibile');
    ok(h.states.at(-1) === 'IDLE', 'a fine cue si torna a riposo');
  }
  {
    const { h, d } = mk();
    const pSmile = d.trigger('smile');
    const pErr = d.trigger('error');
    ok((await pSmile) === 'interrupted', 'un errore interrompe un sorriso');
    ok(h.played.join() === 'smile,error', 'parte la clip di errore');
    const pConfirm = d.trigger('confirm');
    await tick();
    ok(h.played.length === 2, 'una conferma attende la fine dell’errore');
    const pSmile2 = d.trigger('smile');
    ok((await pSmile2) === 'dropped', 'un cue meno importante di quello in attesa viene scartato');
    h.finish();
    ok((await pErr) === 'played', 'l’errore finisce');
    await tick();
    ok(h.played.at(-1) === 'confirm', 'la conferma in attesa parte subito dopo');
    h.finish();
    ok((await pConfirm) === 'played', 'e finisce');
  }
  {
    const { h, d } = mk();
    const pErr = d.trigger('error');
    const pA = d.trigger('confirm');
    const pB = d.trigger('confirm');
    ok((await pA) === 'superseded', 'a parità di priorità l’ultimo cue in attesa sostituisce il precedente');
    now += 5000;
    h.finish();
    await pErr;
    ok((await pB) === 'stale', 'un cue in attesa oltre ttlMs è obsoleto e non parte');
    ok(h.played.join() === 'error', 'nessuna coda obsoleta riprodotta');
  }
  {
    const desk = mk('desktop');
    const mob = mk('mobile');
    void desk.d.trigger('language');
    void mob.d.trigger('language');
    ok(desk.h.played[0] === 'language-desktop' && mob.h.played[0] === 'language-mobile', 'il gesto del cambio lingua segue la composizione');
  }
  {
    const { h, d } = mk();
    const seen: string[] = [];
    for (let i = 0; i < 6; i++) {
      const p = d.trigger('explain');
      h.finish();
      await p;
      seen.push(h.played.at(-1)!);
    }
    ok(seen.every((n, i) => i === 0 || n !== seen[i - 1]), 'le clip esplicative si alternano senza ripetersi');
  }
  {
    const { h, d } = mk();
    const p = d.trigger('goodbye');
    h.finish();
    ok((await p) === 'played', 'il congedo suona');
    ok(h.visible.at(-1) === false && d.isOffstage, 'dopo il congedo il personaggio esce di scena');
    ok((await d.trigger('smile')) === 'dropped', 'fuori scena gli altri cue sono ignorati');
    d.enterExperience();
    ok(h.visible.at(-1) === true, 'al nuovo ingresso torna visibile');
  }
  {
    const { d } = mk();
    ok((await d.trigger('inesistente' as never)) === 'error', 'un cue sconosciuto dà errore senza bloccare');
  }
  console.log(failures ? `\n${failures} test falliti` : '\nTutti i test superati');
  process.exit(failures ? 1 : 0);
}
void main();
