/**
 * Segni grafici originali della demo (nessun logo ufficiale riprodotto):
 * una foglia d'olivo stilizzata — il filo conduttore del mondo Evergreen Life — e una firma tipografica.
 */
import type { SVGProps } from 'react';

export function LeafMark({ size = 28, ...p }: { size?: number } & SVGProps<SVGSVGElement>) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden {...p}>
      <path d="M6 26C9 15 16 7.5 27 5c-1.4 10.8-8.4 18.2-21 21Z" fill="currentColor" opacity=".92" />
      <path d="M7.5 24.5C12 18 17.5 12 25 7" stroke="var(--leaf-vein, #F7F3EA)" strokeWidth="1.1" strokeLinecap="round" opacity=".75" />
      <path d="M4 28.5c1-1.6 2-2.7 3.4-3.8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

export function Wordmark({ sub }: { sub?: string }) {
  return (
    <div className="wm">
      <LeafMark size={26} className="wm-leaf" />
      <div className="wm-text">
        <span className="wm-name">
          Evergreen <em>Life</em>
        </span>
        {sub && <span className="wm-sub">{sub}</span>}
      </div>
    </div>
  );
}

/** ramo d'olivo a linea sottile, usato come decorazione di sfondo */
export function OliveBranch(p: SVGProps<SVGSVGElement>) {
  const leaves: [number, number, number][] = [
    [120, 92, -38], [168, 128, 28], [214, 150, -30], [262, 192, 34], [306, 210, -24], [352, 252, 38], [396, 268, -20], [440, 306, 30], [478, 320, -16],
  ];
  return (
    <svg viewBox="0 0 560 380" fill="none" aria-hidden {...p}>
      <path d="M40 40C160 110 300 180 520 350" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
      {leaves.map(([x, y, r], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(${r})`}>
          <path d="M0 0C14-10 40-14 64-10C42 2 18 6 0 0Z" stroke="currentColor" strokeWidth="1.1" />
          <path d="M4 -1C22-5 40-8 58-9" stroke="currentColor" strokeWidth=".6" opacity=".7" />
        </g>
      ))}
      <ellipse cx="500" cy="336" rx="9" ry="12" stroke="currentColor" strokeWidth="1.1" />
      <ellipse cx="286" cy="216" rx="7" ry="9.5" stroke="currentColor" strokeWidth="1.1" />
    </svg>
  );
}

type IconName = 'arrow' | 'box' | 'truck' | 'clock' | 'person' | 'leaf' | 'shield' | 'globe' | 'mic' | 'logout' | 'check' | 'spark' | 'doc' | 'flask' | 'drop' | 'route' | 'history' | 'plus' | 'sound' | 'mute' | 'sliders' | 'close';
const PATHS: Record<IconName, string> = {
  arrow: 'M5 12h14M13 6l6 6-6 6',
  box: 'M4 7.5 12 3l8 4.5v9L12 21l-8-4.5v-9ZM4 7.5l8 4.5 8-4.5M12 12v9',
  truck: 'M3 6h11v10H3zM14 9h4l3 3.5V16h-7M7 19a1.8 1.8 0 1 0 0-.01M17 19a1.8 1.8 0 1 0 0-.01',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 7.5V12l3 2',
  person: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.5 20.5c1.3-3.6 4.2-5.5 7.5-5.5s6.2 1.9 7.5 5.5',
  leaf: 'M5 19C7 11 12 6.5 20 4.5 19 12.5 14 17.5 5 19ZM6 18c3.5-4.5 7.5-8.5 12.5-12',
  shield: 'M12 3 4.5 6v5.5c0 4.6 3.1 8.2 7.5 9.5 4.4-1.3 7.5-4.9 7.5-9.5V6L12 3ZM8.8 12.2l2.2 2.2 4.3-4.4',
  globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM3.5 12h17M12 3c2.6 2.6 3.8 5.6 3.8 9s-1.2 6.4-3.8 9c-2.6-2.6-3.8-5.6-3.8-9S9.4 5.6 12 3Z',
  mic: 'M12 3.5a3 3 0 0 0-3 3V12a3 3 0 0 0 6 0V6.5a3 3 0 0 0-3-3ZM6 11.5a6 6 0 0 0 12 0M12 17.5V21',
  logout: 'M14 4h4.5A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5H14M10 16l-4-4 4-4M6 12h10',
  check: 'M5 12.5 10 17.5 19.5 7',
  spark: 'M12 3.5 13.8 10.2 20.5 12 13.8 13.8 12 20.5 10.2 13.8 3.5 12 10.2 10.2Z',
  doc: 'M7 3.5h7l4 4v13H7zM14 3.5v4h4M9.5 12h6M9.5 15.5h6',
  flask: 'M9.5 3.5h5M10.5 3.5v5.2L5.6 17.4A2 2 0 0 0 7.3 20.5h9.4a2 2 0 0 0 1.7-3.1l-4.9-8.7V3.5M8 14.5h8',
  drop: 'M12 3.5c3 3.8 5.5 7.1 5.5 10a5.5 5.5 0 0 1-11 0c0-2.9 2.5-6.2 5.5-10Z',
  history: 'M4 12a8 8 0 1 0 2.4-5.7M4 4.5v3.8h3.8M12 8v4.2l2.8 1.8',
  plus: 'M12 5v14M5 12h14',
  sound: 'M4 9.5h3.5L12 5.5v13l-4.5-4H4zM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11',
  mute: 'M4 9.5h3.5L12 5.5v13l-4.5-4H4zM16 10l5 5M21 10l-5 5',
  sliders: 'M4 7h10M18 7h2M4 17h4M12 17h8M14 5v4M8 15v4',
  close: 'M6 6l12 12M18 6 6 18',
  route: 'M6 18.5a2 2 0 1 0 0-.01M18 5.5a2 2 0 1 0 0-.01M6 16.5V12a3 3 0 0 1 3-3h6a3 3 0 0 0 3-3',
};

export function Icon({ name, size = 18, weight = 1.6, ...p }: { name: IconName; size?: number; weight?: number } & Omit<SVGProps<SVGSVGElement>, "name">) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={weight} strokeLinecap="round" strokeLinejoin="round" aria-hidden {...p}>
      <path d={PATHS[name]} />
    </svg>
  );
}
