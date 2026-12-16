/**
 * Pagina dimostrativa: comandi manuali per ogni animazione e per ogni stato, verifica delle transizioni,
 * registro degli eventi. Non contiene chat, API o risposte simulate.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AVATAR_STATES,
  ClaudiaAvatar,
  useAvatarController,
  useAvatarStatus,
  type AvatarState,
} from '../src/index';
import { CLAUDIA_FALLBACK_SRC, claudiaBundledConfig } from '../src/config/bundled';

type Bg = 'checker' | 'dark' | 'light' | 'brand';
interface LogLine {
  id: number;
  t: string;
  kind: string;
  text: string;
}

const STATE_LABEL: Record<AvatarState, string> = {
  OFFSTAGE: 'Fuori scena',
  INTRO: 'Ingresso',
  GREETING: 'Saluto',
  IDLE: 'Riposo',
  LISTENING: 'Ascolto',
  THINKING: 'Riflessione',
  SPEAKING: 'Parlato',
  UNCERTAIN: 'Incertezza',
  ERROR: 'Errore',
  GOODBYE: 'Congedo',
};

const STATE_TOUR: AvatarState[] = ['INTRO', 'GREETING', 'IDLE', 'LISTENING', 'THINKING', 'SPEAKING', 'IDLE', 'UNCERTAIN', 'IDLE', 'GOODBYE'];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function Demo() {
  const ctl = useAvatarController(claudiaBundledConfig, { lazyStrategy: 'idle' });
  const status = useAvatarStatus(ctl);
  const [loop, setLoop] = useState(false);
  const [crossfade, setCrossfade] = useState(250);
  const [rate, setRate] = useState(1);
  const [speaking, setSpeaking] = useState(true);
  const [bg, setBg] = useState<Bg>('checker');
  const [forceFallback, setForceFallback] = useState(false);
  const [loaded, setLoaded] = useState<Record<string, boolean>>({});
  const [progress, setProgress] = useState({ loaded: 0, total: 0 });
  const [log, setLog] = useState<LogLine[]>([]);
  const [test, setTest] = useState<string | null>(null);
  const testRun = useRef(0);
  const logId = useRef(0);

  const push = useCallback((kind: string, text: string) => {
    const d = new Date();
    const t = `${d.toLocaleTimeString('it-IT')}.${String(d.getMilliseconds()).padStart(3, '0')}`;
    setLog((l) => [{ id: ++logId.current, t, kind, text }, ...l].slice(0, 200));
  }, []);

  useEffect(() => {
    const offs = [
      ctl.on('progress', (e) => setProgress({ loaded: e.loaded, total: e.total })),
      ctl.on('load', (e) => setLoaded((m) => ({ ...m, [e.name]: true }))),
      ctl.on('ready', (e) => push('ready', `clip principali pronte: ${e.loaded.length}${e.failed.length ? ` · fallite: ${e.failed.join(', ')}` : ''}`)),
      ctl.on('clipstart', (e) => push('start', `${e.name}${e.loop ? ' (loop)' : ''}${e.state ? ` · stato ${e.state}` : ''}`)),
      ctl.on('clipend', (e) => push('end', `${e.name} → ${e.outcome}`)),
      ctl.on('cliploop', (e) => push('loop', `${e.name} · iterazione ${e.iteration}`)),
      ctl.on('statechange', (e) => push('state', `${e.prev} → ${e.state}`)),
      ctl.on('error', (e) => push('error', `${e.name ?? 'player'}: ${e.error.message}${e.fatal ? ' (fatale)' : ''}`)),
      ctl.on('blocked', (e) => push('error', `riproduzione bloccata dal browser: ${e.name} (tocca la pagina)`)),
      ctl.on('fallback', (e) => push('error', `immagine di fallback: ${e.reason}`)),
      ctl.on('visibility', (e) => push('info', e.visible ? 'in scena' : 'fuori scena')),
    ];
    return () => offs.forEach((f) => f());
  }, [ctl, push]);

  useEffect(() => ctl.setSpeaking(speaking), [ctl, speaking]);

  const stopTest = () => {
    testRun.current++;
    setTest(null);
  };

  const playClip = (name: string) => {
    stopTest();
    void ctl.play(name, { loop, crossfade, rate });
  };

  const goState = (s: AvatarState) => {
    stopTest();
    void ctl.setState(s);
  };

  /** ogni clip fino alla fine, una dopo l'altra: verifica i raccordi sulla posa master */
  const testEndToEnd = async () => {
    const run = ++testRun.current;
    setTest('Raccordi a fine clip');
    push('test', 'inizio: ogni clip termina e la successiva parte dalla stessa posa');
    for (const n of ctl.clipNames) {
      if (run !== testRun.current) return;
      const out = await ctl.play(n, { crossfade, rate });
      if (run !== testRun.current) return;
      if (out === 'error') push('error', `test: ${n} non riprodotta`);
    }
    push('test', 'fine: raccordi a fine clip');
    setTest(null);
  };

  /** ogni coppia ordinata (A → B), con B che interrompe A a metà: verifica le dissolvenze incrociate */
  const testInterruptions = async () => {
    const run = ++testRun.current;
    setTest('Interruzioni a metà');
    const names = ctl.clipNames;
    await ctl.preload(names).catch(() => undefined);
    let n = 0;
    const tot = names.length * (names.length - 1);
    push('test', `inizio: ${tot} coppie con interruzione a metà (dissolvenza ${crossfade} ms)`);
    for (const a of names)
      for (const b of names) {
        if (a === b) continue;
        if (run !== testRun.current) return;
        setTest(`Interruzioni a metà · ${++n}/${tot} · ${a} → ${b}`);
        void ctl.play(a, { crossfade, rate });
        await sleep(900 + Math.random() * 1200);
        if (run !== testRun.current) return;
        void ctl.play(b, { crossfade, rate });
        await sleep(crossfade + 450);
      }
    push('test', 'fine: interruzioni a metà');
    setTest(null);
  };

  /** percorso completo della regia semantica */
  const testStates = async () => {
    const run = ++testRun.current;
    setTest('Percorso degli stati');
    ctl.reset();
    setSpeaking(true);
    for (const s of STATE_TOUR) {
      if (run !== testRun.current) return;
      setTest(`Percorso degli stati · ${STATE_LABEL[s]}`);
      const p = ctl.setState(s);
      if (s === 'SPEAKING') await sleep(7000);
      else if (s === 'GREETING') await sleep(5500);
      else await Promise.race([p, sleep(s === 'IDLE' ? 5500 : 6000)]);
      if (s === 'IDLE') await sleep(600);
    }
    push('test', 'fine: percorso degli stati');
    setTest(null);
  };

  return (
    <div className="demo">
      <header className="demo-head">
        <div>
          <p className="eyebrow">Componente di produzione · direzione Cinema</p>
          <h1>CLAUD-IA · banco di prova</h1>
        </div>
        <p className="disclosure">
          CLAUD-IA è un <strong>assistente virtuale basato su intelligenza artificiale</strong>; il personaggio è generato con AI. Pagina tecnica:
          nessuna chat, nessuna API, nessuna risposta simulata.
        </p>
      </header>

      <main className="demo-main">
        <section className={`stage bg-${bg}`} aria-label="Anteprima del personaggio">
          <ClaudiaAvatar
            controller={ctl}
            initialState="INTRO"
            fallbackSrc={CLAUDIA_FALLBACK_SRC}
            forceFallback={forceFallback}
            className="avatar"
          />
          <div className="stage-meta">
            <span>
              Stato <b>{STATE_LABEL[status.state]}</b>
            </span>
            <span>
              Clip <b>{status.clip ?? '—'}</b>
            </span>
            <span>{status.ready ? 'pronto' : `caricamento ${progress.loaded}/${progress.total}`}</span>
          </div>
        </section>

        <aside className="panel">
          <fieldset>
            <legend>Animazioni</legend>
            <div className="grid">
              {ctl.clipNames.map((n) => {
                const c = ctl.getClip(n)!;
                const isLoaded = loaded[n] || ctl.isLoaded(n);
                return (
                  <button key={n} className={status.clip === n ? 'on' : ''} onClick={() => playClip(n)} data-clip={n}>
                    <span className="name">{n}</span>
                    <span className="sub">{c.label}</span>
                    <span className={`dot ${isLoaded ? 'ok' : c.preload === 'eager' ? 'wait' : 'lazy'}`} title={isLoaded ? 'scaricata' : `non ancora scaricata (${c.preload})`} />
                  </button>
                );
              })}
            </div>
            <div className="row">
              <label className="check">
                <input type="checkbox" checked={loop} onChange={(e) => setLoop(e.target.checked)} /> In loop
              </label>
              <button onClick={() => (stopTest(), ctl.stop())}>Ferma</button>
              <button onClick={() => ctl.setVisible(false, 400)}>Nascondi</button>
              <button onClick={() => ctl.setVisible(true, 400)}>Mostra</button>
            </div>
            <label className="range">
              Dissolvenza <output>{crossfade} ms</output>
              <input type="range" min={0} max={800} step={10} value={crossfade} onChange={(e) => setCrossfade(+e.target.value)} />
            </label>
            <label className="range">
              Velocità <output>{rate.toFixed(2)}×</output>
              <input type="range" min={0.5} max={2} step={0.05} value={rate} onChange={(e) => setRate(+e.target.value)} />
            </label>
          </fieldset>

          <fieldset>
            <legend>Stati (regia automatica)</legend>
            <div className="grid states">
              {AVATAR_STATES.map((s) => (
                <button key={s} className={status.state === s ? 'on' : ''} onClick={() => goState(s)} data-state={s}>
                  {STATE_LABEL[s]}
                </button>
              ))}
            </div>
            <div className="row">
              <label className="check">
                <input type="checkbox" checked={speaking} onChange={(e) => setSpeaking(e.target.checked)} /> Parlato attivo
              </label>
              <button onClick={() => (stopTest(), ctl.reset())}>Reimposta</button>
            </div>
          </fieldset>

          <fieldset>
            <legend>Verifica delle transizioni</legend>
            <div className="grid tests">
              <button onClick={testEndToEnd} data-test="end">Raccordi a fine clip</button>
              <button onClick={testInterruptions} data-test="mid">Interruzioni a metà</button>
              <button onClick={testStates} data-test="states">Percorso degli stati</button>
              <button onClick={stopTest} disabled={!test}>Interrompi test</button>
            </div>
            {test && <p className="test-run">▶ {test}</p>}
          </fieldset>

          <fieldset>
            <legend>Ambiente</legend>
            <div className="row">
              {(['checker', 'dark', 'light', 'brand'] as Bg[]).map((b) => (
                <button key={b} className={bg === b ? 'on' : ''} onClick={() => setBg(b)}>
                  {{ checker: 'Scacchiera', dark: 'Scuro', light: 'Chiaro', brand: 'Verde' }[b]}
                </button>
              ))}
            </div>
            <label className="check">
              <input type="checkbox" checked={forceFallback} onChange={(e) => setForceFallback(e.target.checked)} /> Immagine statica di fallback
            </label>
          </fieldset>

          <fieldset className="log">
            <legend>
              Eventi <button onClick={() => setLog([])}>svuota</button>
            </legend>
            <ol>
              {log.map((l) => (
                <li key={l.id} className={`k-${l.kind}`}>
                  <time>{l.t}</time> <b>{l.kind}</b> {l.text}
                </li>
              ))}
            </ol>
          </fieldset>
        </aside>
      </main>
    </div>
  );
}
