/**
 * Pannello di debug: stato, clip in corso, avanzamento, cue in corso e in attesa, ultimi esiti.
 * Pensato per `?debug=1`: non va mostrato agli utenti finali.
 */
import { useEffect, useReducer, type CSSProperties } from 'react';
import type { AvatarController } from '../controller/AvatarController';
import type { CueDirector } from '../controller/CueDirector';

const box: CSSProperties = {
  position: 'fixed', right: 8, bottom: 8, zIndex: 9999, width: 280, maxHeight: '45vh', overflow: 'auto',
  font: '11px/1.45 ui-monospace, SFMono-Regular, Menlo, monospace', color: '#e8eadf', background: 'rgba(20,28,18,.88)',
  borderRadius: 8, padding: '8px 10px', pointerEvents: 'auto',
};

export function AvatarDebugPanel({ controller, cues }: { controller: AvatarController; cues?: CueDirector<string> }) {
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    const offs = [
      controller.on('clipstart', refresh),
      controller.on('clipend', refresh),
      controller.on('statechange', refresh),
      controller.on('fallback', refresh),
      controller.on('blocked', refresh),
      cues?.subscribe(refresh),
    ];
    const t = window.setInterval(refresh, 250); // avanzamento della clip
    return () => {
      offs.forEach((f) => f?.());
      clearInterval(t);
    };
  }, [controller, cues]);
  const t0 = cues?.log[0]?.at ?? 0;
  return (
    <div style={box} data-avatar-debug="">
      <div>stato: <b>{controller.state}</b>{controller.isFallback ? ' · FALLBACK' : ''}</div>
      <div>clip: <b>{controller.currentClip ?? '—'}</b> {Math.round(controller.progress * 100)}%</div>
      {cues && (
        <>
          <div>cue: <b>{cues.current ?? '—'}</b> · in attesa: <b>{cues.waiting ?? '—'}</b> · {cues.layout}{cues.isOffstage ? ' · fuori scena' : ''}</div>
          <div style={{ marginTop: 6, opacity: 0.85 }}>
            {[...cues.log].reverse().slice(0, 12).map((e, i) => (
              <div key={i}>+{((e.at - t0) / 1000).toFixed(1)}s {e.cue} → {e.outcome}{e.clip ? ` (${e.clip})` : ''}</div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
