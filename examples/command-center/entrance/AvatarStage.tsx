/**
 * Un solo personaggio per tutta l'esperienza. Il canvas dell'avatar vive in un contenitore stabile che viene
 * spostato (non ricreato) dalla soglia d'ingresso al Command Center: così, attraversando la soglia,
 * Claudia non sparisce e non riparte mai da capo.
 */
import { useLayoutEffect, useMemo, useRef, type ReactPortal } from 'react';
import { createPortal } from 'react-dom';
import { ClaudiaAvatar, type AvatarController } from '../../../src/index';
import { CLAUDIA_FALLBACK_SRC } from '../../../src/config/bundled';

export function useAvatarStage(avatar: AvatarController): { host: HTMLElement; portal: ReactPortal } {
  const host = useMemo(() => {
    const el = document.createElement('div');
    el.style.cssText = 'width:100%;height:100%';
    return el;
  }, []);
  const portal = createPortal(<ClaudiaAvatar controller={avatar} fallbackSrc={CLAUDIA_FALLBACK_SRC} style={{ width: '100%', height: '100%' }} />, host);
  return { host, portal };
}

/** punto della scena in cui il personaggio si trova in questo momento */
export function AvatarSlot({ host, className }: { host: HTMLElement; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    ref.current?.appendChild(host);
  }, [host]);
  return <div ref={ref} className={className} />;
}
