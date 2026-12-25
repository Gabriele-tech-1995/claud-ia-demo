/**
 * <ClaudiaAvatar> — il personaggio CLAUD-IA (direzione Cinema) come componente React autonomo.
 *
 * Responsabilità del componente: SOLO montare il canvas, collegare/scollegare il controller, mostrare l'immagine
 * di fallback e rispettare prefers-reduced-motion. Riproduzione → engine/StackedAlphaPlayer; regia → controller/.
 * Nessuna dipendenza da chat, API, voce o risposte simulate.
 */
import { forwardRef, useEffect, useImperativeHandle, useRef, useState, type CSSProperties } from 'react';
import { AvatarController } from '../controller/AvatarController';
import type { AvatarConfig, CharacterDefinition } from '../config/types';
import type { AvatarEventMap, AvatarState, ControllerOptions } from '../controller/types';

export interface ClaudiaAvatarProps {
  /** mostra il poster finché non c'è il primo fotogramma (default true). false se la prima clip è un'entrata:
   *  il personaggio non deve comparire al suo posto prima di entrare. Il poster resta come riserva senza WebGL. */
  posterWhileLoading?: boolean;
  /** personaggio completo (clip, regia, poster, testo alternativo): alternativa a `config` */
  character?: CharacterDefinition<string>;
  /** configurazione clip (obbligatoria se non si passa `controller` né `character`) */
  config?: AvatarConfig;
  /** controller esterno (da useAvatarController). Se assente il componente ne crea uno interno. */
  controller?: AvatarController;
  /** stato iniziale applicato appena le clip principali sono pronte (es. 'INTRO'). Default: nessuno. */
  initialState?: AvatarState;
  /** immagine statica mostrata se WebGL non è disponibile o il caricamento fallisce */
  fallbackSrc?: string;
  /** forza l'immagine statica (es. modalità risparmio dati) */
  forceFallback?: boolean;
  /** 'auto' (default) segue prefers-reduced-motion del sistema */
  reducedMotion?: boolean | 'auto';
  lazyStrategy?: ControllerOptions['lazyStrategy'];
  /** testo alternativo; deve dichiarare che si tratta di un assistente virtuale AI (AI Act, art. 50) */
  ariaLabel?: string;
  className?: string;
  style?: CSSProperties;
  onReady?: (e: AvatarEventMap['ready']) => void;
  onClipStart?: (e: AvatarEventMap['clipstart']) => void;
  onClipEnd?: (e: AvatarEventMap['clipend']) => void;
  onError?: (e: AvatarEventMap['error']) => void;
  onStateChange?: (e: AvatarEventMap['statechange']) => void;
  onFallback?: (e: AvatarEventMap['fallback']) => void;
}

const DEFAULT_LABEL = 'CLAUD-IA, assistente virtuale AI di Evergreen Life: personaggio animato generato con intelligenza artificiale';

export const ClaudiaAvatar = forwardRef<AvatarController, ClaudiaAvatarProps>(function ClaudiaAvatar(props, ref) {
  const { character, controller: external, initialState, forceFallback = false, reducedMotion = 'auto', lazyStrategy, className, style } = props;
  const config = props.config ?? character?.config;
  const fallbackSrc = props.fallbackSrc ?? character?.posterSrc;
  const ariaLabel = props.ariaLabel ?? character?.ariaLabel ?? DEFAULT_LABEL;

  const [internal] = useState(() => {
    if (external) return null;
    if (!config) throw new Error('<ClaudiaAvatar> richiede `character`, `config` oppure `controller`');
    return new AvatarController(config, { lazyStrategy });
  });
  const ctl = (external ?? internal)!;
  useImperativeHandle(ref, () => ctl, [ctl]);

  const hostRef = useRef<HTMLDivElement>(null);
  const [fallback, setFallback] = useState(false);
  // il poster copre il canvas finché non è disegnato il primo fotogramma (niente riquadro vuoto in caricamento)
  const [drawn, setDrawn] = useState(false);
  // movimento ridotto attivato a sessione aperta: il canvas (fermo su un fotogramma qualsiasi, magari a metà
  // gesto) lascia il posto alla posa statica, finché il personaggio è in scena
  const [rest, setRest] = useState(false);
  const [onStage, setOnStage] = useState(() => ctl.state !== 'OFFSTAGE');
  // contesto grafico perso: il canvas è vuoto, quindi finché non torna si vede la posa statica (mai una scena senza personaggio)
  const [lost, setLost] = useState(false);
  const cb = useRef(props);
  cb.current = props;

  // eventi → callback delle props (sempre le più recenti, senza ri-sottoscrivere)
  useEffect(() => {
    const offs = [
      ctl.on('ready', (e) => cb.current.onReady?.(e)),
      ctl.on('clipstart', (e) => cb.current.onClipStart?.(e)),
      ctl.on('clipend', (e) => cb.current.onClipEnd?.(e)),
      ctl.on('error', (e) => cb.current.onError?.(e)),
      ctl.on('statechange', (e) => cb.current.onStateChange?.(e)),
      ctl.on('firstframe', () => setDrawn(true)),
      ctl.on('visibility', (e) => setOnStage(e.visible)),
      ctl.on('contextlost', () => setLost(true)),
      // al ritorno si lascia al motore il tempo di ridisegnare il fotogramma, poi la posa statica si toglie
      ctl.on('contextrestored', () => window.setTimeout(() => setLost(false), 180)),
      ctl.on('fallback', (e) => {
        setFallback(true);
        cb.current.onFallback?.(e);
      }),
    ];
    return () => offs.forEach((f) => f());
  }, [ctl]);

  // prefers-reduced-motion
  useEffect(() => {
    if (reducedMotion !== 'auto') {
      ctl.setReducedMotion(reducedMotion);
      return;
    }
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return;
    ctl.setReducedMotion(mq.matches);
    const change = () => {
      setRest(mq.matches);
      ctl.setReducedMotion(mq.matches);
    };
    mq.addEventListener?.('change', change);
    return () => mq.removeEventListener?.('change', change);
  }, [ctl, reducedMotion]);

  // canvas dedicato, creato e distrutto con il componente: al rilascio il contesto WebGL viene liberato
  useEffect(() => {
    const host = hostRef.current;
    if (!host || forceFallback) return;
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;';
    host.appendChild(canvas);
    setFallback(false);
    const ok = ctl.attach(canvas, true);
    if (ok && initialState) void ctl.setState(initialState);
    return () => {
      ctl.detach();
      canvas.remove();
    };
    // initialState è letto solo al montaggio
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ctl, forceFallback]);

  const showFallback = forceFallback || fallback;
  const resting = rest && onStage && !showFallback;
  const covering = lost && onStage && !showFallback;
  const showPoster = showFallback || resting || covering || (!drawn && props.posterWhileLoading !== false);
  useEffect(() => {
    const c = hostRef.current?.querySelector('canvas');
    // a contesto perso alcuni browser disegnano il canvas come riquadro pieno: si nasconde finché non torna
    if (c) c.style.visibility = resting || covering ? 'hidden' : '';
  }, [resting, covering]);
  return (
    <div
      ref={hostRef}
      role="img"
      aria-label={ariaLabel}
      className={className}
      data-claudia-avatar=""
      data-fallback={showFallback ? '' : undefined}
      data-rest={resting ? '' : undefined}
      data-lost={covering ? '' : undefined}
      style={{ position: 'relative', aspectRatio: `${ctl.frameWidth} / ${ctl.frameHeight}`, ...style }}
    >
      {showPoster && fallbackSrc && (
        <img
          src={fallbackSrc}
          alt=""
          draggable={false}
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain', pointerEvents: 'none' }}
        />
      )}
    </div>
  );
});
