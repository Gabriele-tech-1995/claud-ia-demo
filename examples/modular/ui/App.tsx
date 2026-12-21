/**
 * CLAUD-IA Modular Avatar — pagina sperimentale, separata da Roots.
 * A sinistra l'avatar video di Roots, a destra Claudia 3D: gli STESSI comandi di regia guidano entrambi.
 * Si cambia l'aspetto mentre lei si muove: l'animazione continua sul nuovo abbigliamento.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { ClaudiaAvatar, useAvatarController } from '../../../src/index';
import { CLAUDIA_FALLBACK_SRC, claudiaBundledConfig } from '../../../src/config/bundled';
import { Regia } from '../../roots/direction/Regia';
import { deviceZone, resolveWhere } from '../../roots/atmosphere/where';
import type { ClaudiaCue } from '../../../src/config/claudia';
import { APPROVATO, CATALOGO, PALETTE, STAGIONI, aspettoPerStagione, fromHash, toHash, type Aspetto } from '../config/aspetto';
import { FABRICS } from '../wardrobe/fabric';
import { VISEMES } from '../rig/contract';
import { CLAUDIA_IDENTITY } from '../identity/claudia';
import { Stage3D, type View } from './Stage3D';

const CUES: { cue: ClaudiaCue; label: string }[] = [
  { cue: 'saluto', label: 'Saluta' }, { cue: 'ascolto', label: 'Ascolta' }, { cue: 'sorriso', label: 'Sorride' },
  { cue: 'spiegazione', label: 'Spiega' }, { cue: 'errore', label: 'Errore' }, { cue: 'sguardo', label: 'Sguardo' },
];
const regiaOpts = () => ({
  layout: () => 'desktop' as const,
  reduced: () => false,
  hidden: () => document.hidden,
  ambiente: () => ({ birds: 0, stars: 0 }),
  onMomento: () => undefined,
});
const params = new URLSearchParams(location.search);
const SHOW_VIDEO = params.get('video') !== '0';

export function App() {
  const box = useRef<HTMLDivElement>(null);
  const [stage, setStage] = useState<Stage3D | null>(null);
  const where = useMemo(() => resolveWhere(params.get('fuso') ?? deviceZone()), []);
  const stagioneOggi = useMemo(() => aspettoPerStagione(new Date(), where.place.lat), [where]);
  const [aspetto, setAspetto] = useState<Aspetto>(() => fromHash(location.hash.slice(1)) ?? APPROVATO);
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState<View>('busto');

  // avatar video di Roots (stesse clip, stessa regia)
  const video = useAvatarController(claudiaBundledConfig, { lazyStrategy: 'idle' });
  const regiaVideo = useMemo(() => (SHOW_VIDEO ? new Regia(video, regiaOpts()) : null), [video]);
  useEffect(() => {
    if (!SHOW_VIDEO) return;
    void video.arriveStill();
    return () => regiaVideo?.dispose();
  }, [video, regiaVideo]);

  // Claudia 3D
  useEffect(() => {
    const s = new Stage3D(box.current!);
    setStage(s);
    s.claudia.apply(aspetto);
    void s.claudia.host.setState('IDLE');
    const w = window as unknown as Record<string, unknown>;
    w.__stage = s;
    w.__aspetti = { APPROVATO, STAGIONI };
    return () => {
      s.dispose();
      setStage(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const regia3d = useMemo(() => (stage ? new Regia(stage.claudia.host, regiaOpts()) : null), [stage]);
  useEffect(() => () => regia3d?.dispose(), [regia3d]);
  useEffect(() => {
    (window as unknown as Record<string, unknown>).__regia3d = regia3d;
  }, [regia3d]);

  // ogni cambio di aspetto: solo gli slot toccati si ricostruiscono, l'animazione in corso non si ferma
  useEffect(() => {
    if (!stage) return;
    const r = stage.claudia.apply(aspetto);
    history.replaceState(null, '', '#' + toHash(aspetto));
    const st = stage.claudia.stats();
    if (r.slots.length) setInfo(`Ricostruiti: ${r.slots.join(', ')} in ${Math.round(r.ms)} ms · ${st.tris.toLocaleString('it-IT')} triangoli, ${st.meshes} mesh`);
  }, [stage, aspetto]);

  const dimostra = (cue: ClaudiaCue) => {
    void regia3d?.dimostra(cue);
    void regiaVideo?.dimostra(cue);
  };

  /** La prova decisiva: la stessa animazione prima e dopo ogni cambio, e un cambio DURANTE il saluto. */
  const prova = async () => {
    if (!regia3d || !stage) return;
    setBusy(true);
    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
    const passi: [string, Partial<Aspetto>, ClaudiaCue][] = [
      ['Abito approvato', APPROVATO, 'saluto'],
      ['Inverno: dolcevita', STAGIONI.inverno, 'saluto'],
      ['Primavera: giacca corta, caschetto', { ...STAGIONI.primavera, capelli: 'caschetto' }, 'ascolto'],
      ['Estate: lino, maniche corte, chignon', STAGIONI.estate, 'sorriso'],
      ['Autunno: velluto terracotta, occhiali', { ...STAGIONI.autunno, occhiali: 'sottili' }, 'saluto'],
    ];
    for (const [label, patch, cue] of passi) {
      setInfo(`Prova: ${label} → ${cue}`);
      setAspetto((a) => ({ ...a, ...patch }));
      await wait(400);
      const p = regia3d.dimostra(cue);
      // a metà gesto si cambia il colore della giacca: il movimento non si interrompe
      await wait(1500);
      setAspetto((a) => ({ ...a, giacca: { ...a.giacca, colore: a.giacca.colore === '#7d8a6a' ? '#8a7a68' : '#7d8a6a' } }));
      await p;
    }
    setAspetto(APPROVATO);
    setInfo('Prova completata: stesse animazioni su cinque aspetti, cambio di colore durante ogni gesto.');
    setBusy(false);
  };

  /** labiale futuro: sequenza di visemi senza audio (nessuna voce) */
  const labiale = () => {
    if (!stage) return;
    const seq = ['sil', 'PP', 'aa', 'E', 'I', 'O', 'U', 'FF', 'aa', 'sil'];
    seq.forEach((v, i) =>
      setTimeout(() => {
        const head = stage.claudia.body.head;
        for (const k of ['jawOpen', 'mouthFunnel', 'mouthPucker', 'mouthPressLeft', 'mouthPressRight'] as const) head.set(k, VISEMES[v][k] ?? 0);
        stage.running = true;
      }, i * 140),
    );
  };

  const set = <K extends keyof Aspetto>(k: K, v: Aspetto[K]) => setAspetto((a) => ({ ...a, [k]: v }));
  const capo = (k: 'camicia' | 'giacca' | 'sotto', patch: Partial<Aspetto['camicia']>) =>
    setAspetto((a) => ({ ...a, [k]: { ...a[k], ...patch } }));

  return (
    <div className="mx">
      <header className="mx-head">
        <h1>CLAUD-IA · Modular Avatar <span>prototipo sperimentale</span></h1>
        <p className="mx-decl">{CLAUDIA_IDENTITY.declaration}. Demo, nessun dato raccolto.</p>
      </header>
      <main className={'mx-stage' + (SHOW_VIDEO ? ' mx-stage--two' : '')}>
        {SHOW_VIDEO && (
          <figure className="mx-pane mx-video">
            <ClaudiaAvatar controller={video} fallbackSrc={CLAUDIA_FALLBACK_SRC} style={{ width: '100%', height: '100%' }} />
            <figcaption>Avatar video (Roots, oggi)</figcaption>
          </figure>
        )}
        <figure className="mx-pane mx-3d">
          <div ref={box} className="mx-canvas" data-testid="canvas3d" />
          <figcaption>Claudia 3D: scheletro + guardaroba</figcaption>
          <div className="mx-views">
            {(['volto', 'busto', 'figura'] as View[]).map((v) => (
              <button key={v} aria-pressed={view === v} onClick={() => (setView(v), stage?.setView(v))}>{v}</button>
            ))}
          </div>
        </figure>
      </main>
      <aside className="mx-panel">
        <section>
          <h2>Animazioni (stessa regia per i due avatar)</h2>
          <div className="mx-row">
            {CUES.map((c) => (
              <button key={c.cue} onClick={() => dimostra(c.cue)} data-cue={c.cue}>{c.label}</button>
            ))}
            <button onClick={labiale}>Labiale (prova muta)</button>
          </div>
          <button className="mx-main" onClick={prova} disabled={busy} data-testid="prova">Prova decisiva: cambia aspetto e continua a muoversi</button>
          <p className="mx-info" aria-live="polite">{info}</p>
        </section>
        <section>
          <h2>Stagione</h2>
          <p className="mx-note">Oggi, riferimento «{where.place.name}» ({where.hemisphere}): {stagioneOggi.stagione}.</p>
          <div className="mx-row">
            <button onClick={() => setAspetto(stagioneOggi.aspetto)}>Secondo la stagione</button>
            {(Object.keys(STAGIONI) as (keyof typeof STAGIONI)[]).map((s) => (
              <button key={s} onClick={() => setAspetto(STAGIONI[s])}>{s}</button>
            ))}
            <button onClick={() => setAspetto(APPROVATO)}>Approvato</button>
          </div>
        </section>
        {(['giacca', 'camicia', 'sotto'] as const).map((k) => (
          <section key={k}>
            <h2>{k === 'sotto' ? 'Pantaloni o gonna' : k[0].toUpperCase() + k.slice(1)}</h2>
            <div className="mx-row">
              {CATALOGO[k].map((o) => (
                <button key={o.id} aria-pressed={aspetto[k].modello === o.id} onClick={() => capo(k, { modello: o.id as never })}>{o.label}</button>
              ))}
            </div>
            <div className="mx-swatches">
              {PALETTE.map((c) => (
                <button key={c.id} title={c.label} aria-label={c.label} aria-pressed={aspetto[k].colore === c.id} style={{ background: c.id }} onClick={() => capo(k, { colore: c.id })} />
              ))}
            </div>
            <select value={aspetto[k].tessuto} onChange={(e) => capo(k, { tessuto: e.target.value as never })} aria-label={'Tessuto ' + k}>
              {FABRICS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
            </select>
          </section>
        ))}
        {(['maniche', 'capelli', 'orecchini', 'orologio', 'anello', 'occhiali'] as const).map((k) => (
          <section key={k}>
            <h2>{k[0].toUpperCase() + k.slice(1)}</h2>
            <div className="mx-row">
              {CATALOGO[k].map((o) => (
                <button key={o.id} aria-pressed={aspetto[k] === o.id} onClick={() => set(k, o.id as never)}>{o.label}</button>
              ))}
            </div>
          </section>
        ))}
        <section>
          <h2>Diagnostica</h2>
          <p className="mx-note">Configurazione (JSON, anche nell'indirizzo):</p>
          <pre className="mx-json">{JSON.stringify(aspetto, null, 1)}</pre>
        </section>
      </aside>
    </div>
  );
}
