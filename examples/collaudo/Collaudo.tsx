/**
 * Pagina di collaudo del personaggio master: ogni animazione si richiama da un pulsante, a velocità normale o
 * rallentata, e si guarda il ritorno automatico al riposo. Fondi: la scena di Roots, chiaro, scuro, scacchiera
 * (per vedere la trasparenza). Solo dimostrazione: nessun dato raccolto, nessuna rete oltre alle clip.
 */
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { ClaudiaAvatar } from '../../src/index';
import { AvatarController } from '../../src/controller/AvatarController';
import { CueDirector } from '../../src/controller/CueDirector';
import { CLAUDIA_MASTER_INTRO_EDGE, createClaudiaMasterCharacter, type ClaudiaCue } from '../../src/config/claudiaMaster';
import { useAvatarLayout } from '../../src/react/useAvatarCues';
import { Scene } from '../roots/Scene';

const HD = location.hash === '#hd' || new URLSearchParams(location.search).has('hd');

function switchSeries(e: { preventDefault(): void }) {
  e.preventDefault();
  location.hash = HD ? 'serie-720' : 'hd';
  location.reload();
}
const character = createClaudiaMasterCharacter({ baseUrl: './clips', hd: HD, posterSrc: './poster.webp' });

const CUES: [ClaudiaCue, string][] = [
  ['welcome', 'Benvenuto'], ['listen', 'Ascolto'], ['think', 'Riflessione'], ['smile', 'Sorriso'],
  ['confirm', 'Conferma'], ['language', 'Cambio lingua'], ['explain', 'Spiegazione (1 o 2)'],
  ['error', 'Errore'], ['goodbye', 'Congedo'],
];
const CLIPS: [string, string][] = [
  ['intro', 'Entrata (solo clip)'], ['idle', 'Riposo'], ['idle2', 'Riposo 2'], ['welcome', 'Benvenuto'], ['listen', 'Ascolto'], ['think', 'Riflessione'],
  ['smile', 'Sorriso'], ['confirm', 'Conferma'], ['language-desktop', 'Cambio lingua'], ['explain', 'Spiegazione 1'],
  ['explain2', 'Spiegazione 2'], ['error', 'Errore'],
];
const SPEEDS = [1, 0.5, 0.25];
const BACKS = [['roots', 'Roots'], ['chiaro', 'Chiaro'], ['scuro', 'Scuro'], ['scacchi', 'Scacchiera']] as const;
type Back = (typeof BACKS)[number][0];

export function Collaudo() {
  const [ctl] = useState(() => new AvatarController(character.config, { lazyStrategy: 'idle' }));
  const [speed, setSpeed] = useState(1);
  const [back, setBack] = useState<Back>('roots');
  const [busy, setBusy] = useState(false);
  const layout = useAvatarLayout();
  const rate = useMemo(() => ({ v: 1 }), []);
  rate.v = speed;
  // il director usa la velocità scelta per i cue: così si collauda anche la regia al rallentatore
  const [dir] = useState(
    () =>
      new CueDirector<ClaudiaCue>(
        { play: (n, o) => ctl.play(n, { ...o, rate: rate.v }), setState: (s) => ctl.setState(s), setVisible: (v, ms) => ctl.setVisible(v, ms), get state() { return ctl.state; } },
        character.cues,
        { layout },
      ),
  );
  useEffect(() => dir.setLayout(layout), [dir, layout]);
  useEffect(() => () => dir.dispose(), [dir]);
  const log = useSyncExternalStore(
    (cb) => dir.subscribe(cb),
    () => dir.log.length + ':' + (dir.log[dir.log.length - 1]?.at ?? 0),
  );
  const [state, setState] = useState('…');
  const [clip, setClip] = useState('…');
  useEffect(() => {
    const offs = [ctl.on('statechange', (e) => setState(String(e.state))), ctl.on('clipstart', (e) => setClip(e.name))];
    return () => offs.forEach((f) => f());
  }, [ctl]);

  const playClip = async (name: string) => {
    setBusy(true);
    await ctl.play(name, { rate: speed, crossfade: 250 });
    await ctl.setState('IDLE');
    setBusy(false);
  };
  const all = async () => {
    setBusy(true);
    dir.enterExperience();
    for (const [c] of CUES.filter(([c]) => c !== 'goodbye')) await dir.trigger(c);
    setBusy(false);
  };
  // l'entrata come in Roots: affacciata con il bordo della clip sul bordo sinistro dello schermo, poi la figura
  // scorre fino al suo posto mentre lei cammina, infine saluta
  const mover = useRef<HTMLDivElement>(null);
  const entrance = async () => {
    const el = mover.current;
    const stage = el?.closest('.cl-stage');
    if (!el || !stage) return;
    setBusy(true);
    el.style.transition = 'none';
    el.style.translate = '0 0';
    const r = el.getBoundingClientRect();
    const s0 = stage.getBoundingClientRect();
    el.style.translate = `${-(r.left - s0.left + r.width * CLAUDIA_MASTER_INTRO_EDGE)}px 0`;
    void el.offsetWidth;
    dir.enterExperience();
    const walk = ctl.play('intro', { rate: speed, crossfade: 0 });
    await new Promise((ok) => setTimeout(ok, 1400 / speed));
    el.style.transition = `translate ${2600 / speed}ms cubic-bezier(0.45, 0, 0.25, 1)`;
    el.style.translate = '0 0';
    await walk;
    await dir.trigger('welcome');
    setBusy(false);
  };
  const reenter = () => {
    dir.enterExperience();
    void ctl.setState('IDLE');
  };
  void log;
  const rows = dir.log.slice(-8).reverse();

  return (
    <div className={`cl cl--${back}`}>
      <div className="cl-stage">
        {back === 'roots' ? (
          <div className="th th--roots blk-scope blk-scope--light" data-view="entrance" data-at="place">
            <Scene>
              <div className="th-figure">
                <div ref={mover} className="cl-move">
                  <ClaudiaAvatar controller={ctl} character={character} initialState="IDLE" style={{ width: '100%', height: '100%' }} />
                </div>
              </div>
            </Scene>
          </div>
        ) : (
          <div className="cl-plain">
            <div ref={mover} className="cl-move">
              <ClaudiaAvatar controller={ctl} character={character} initialState="IDLE" style={{ width: '100%', height: '100%' }} />
            </div>
          </div>
        )}
      </div>

      <aside className="cl-panel" aria-label="Comandi di collaudo">
        <p className="cl-note">Demo di collaudo · CLAUD-IA è un'assistente virtuale, il personaggio è generato con IA.</p>
        <h2>Eventi (regia automatica)</h2>
        <div className="cl-row">
          {CUES.map(([c, l]) => (
            <button key={c} onClick={() => void dir.trigger(c)}>{l}</button>
          ))}
        </div>
        <div className="cl-row">
          <button onClick={() => void entrance()} disabled={busy}>Entrata come in Roots</button>
          <button onClick={() => void all()} disabled={busy}>Tutti in fila</button>
          <button onClick={reenter}>Nuovo ingresso</button>
        </div>
        <h2>Singole clip</h2>
        <div className="cl-row">
          {CLIPS.map(([c, l]) => (
            <button key={c} onClick={() => void playClip(c)}>{l}</button>
          ))}
        </div>
        <h2>Velocità e fondo</h2>
        <div className="cl-row">
          {SPEEDS.map((s) => (
            <button key={s} aria-pressed={speed === s} onClick={() => setSpeed(s)}>{s === 1 ? 'Normale' : `${s}×`}</button>
          ))}
          {BACKS.map(([b, l]) => (
            <button key={b} aria-pressed={back === b} onClick={() => setBack(b)}>{l}</button>
          ))}
          <a className="cl-link" href={HD ? '#serie-720' : '#hd'} onClick={switchSeries}>{HD ? 'Serie 720' : 'Serie HD'}</a>
        </div>
        <p className="cl-now">Stato: <b>{state}</b> · clip: <b>{clip}</b> · {HD ? 'HD 1080' : '720'} · {layout === 'mobile' ? 'telefono' : 'computer'}</p>
        <ol className="cl-log">
          {rows.map((r, i) => (
            <li key={i}>{new Date(r.at).toLocaleTimeString('it-IT')} · {r.cue} → {r.clip ?? '—'} · {r.outcome}</li>
          ))}
        </ol>
      </aside>
    </div>
  );
}
