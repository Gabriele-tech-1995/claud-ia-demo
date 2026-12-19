/**
 * Le atmosfere dell'uliveto e tutti i loro colori: un solo posto per luce, interfaccia e Claudia.
 * Sei momenti (alba, mattina, pomeriggio, tramonto, crepuscolo, notte) agganciati ad alba e tramonto veri:
 * tra un momento e il successivo tutto sfuma in modo continuo, senza scatti a ore fisse.
 */
import type { SunTimes } from './sun';

export const PHASES = ['alba', 'mattina', 'pomeriggio', 'tramonto', 'crepuscolo', 'notte'] as const;
export type Phase = (typeof PHASES)[number];

type RGBA = readonly [number, number, number, number];

/** I colori e i dosaggi di un momento. I nomi diventano variabili CSS `--a-…` (vedi `cssVars`). */
export interface Tokens {
  /** interfaccia scura (testi avorio, marchi in negativo) */
  dark: boolean;
  /** testi */
  ink: RGBA;
  inkSoft: RGBA;
  /** il nome nel saluto e il tratto che lo sottolinea */
  name: RGBA;
  stroke: RGBA;
  /** alone dietro il titolo: aiuta la lettura senza pannelli */
  halo: RGBA;
  /** foschia localizzata dietro le parole (centro e bordo) */
  mist: RGBA;
  /** la stessa foschia, più fitta, dietro i marchi in alto */
  mistTop: RGBA;
  mistFar: RGBA;
  /** campo di scrittura, capsula dei comandi, menu */
  surface: RGBA;
  surfaceTop: RGBA;
  panel: RGBA;
  edge: RGBA;
  shadow: RGBA;
  /** accento (verde oliva) e pulsante di invio */
  accent: RGBA;
  btnA: RGBA;
  btnB: RGBA;
  /** su telefono: la pietra che continua sotto il banco */
  ground: RGBA;
  groundDeep: RGBA;
  /** la luce che scende sulla pietra sotto Claudia, e quanto si vede la grana */
  groundLight: RGBA;
  stone: number;
  /** Claudia: luminosità, saturazione, calore, luce di contorno e alone */
  avBright: number;
  avSat: number;
  avWarm: number;
  rim: RGBA;
  aura: RGBA;
  /** oggetti in primo piano (ramo, fronde, bottiglia, foglie) */
  propBright: number;
  propSat: number;
  /** luci della scena: bagliore all'orizzonte, sole basso, raggi, luce radente sul banco, lume serale, vignettatura */
  glow: number;
  sun: number;
  rays: number;
  benchLight: number;
  pool: RGBA;
  vignette: RGBA;
}

const DAY_UI = {
  dark: false,
  ink: [23, 50, 15, 1],
  inkSoft: [29, 42, 24, 0.8],
  name: [33, 67, 26, 1],
  stroke: [94, 155, 60, 1],
  surface: [253, 250, 243, 0.92],
  surfaceTop: [255, 255, 255, 1],
  panel: [251, 247, 238, 0.98],
  edge: [29, 42, 24, 0.16],
  accent: [49, 95, 35, 1],
  btnA: [93, 154, 64, 1],
  btnB: [28, 58, 21, 1],
} as const;

const NIGHT_UI = {
  dark: true,
  ink: [244, 238, 222, 1],
  inkSoft: [232, 228, 214, 0.82],
  name: [226, 236, 200, 1],
  stroke: [158, 196, 112, 1],
  surface: [22, 30, 38, 0.72],
  surfaceTop: [255, 255, 255, 0.1],
  panel: [20, 27, 36, 0.97],
  edge: [226, 232, 214, 0.2],
  accent: [158, 196, 112, 1],
  btnA: [128, 172, 88, 1],
  btnB: [58, 96, 42, 1],
} as const;

export const TOKENS: Record<Phase, Tokens> = {
  alba: {
    ...DAY_UI,
    halo: [255, 240, 232, 0.9], mist: [255, 238, 228, 0.62], mistTop: [255, 240, 232, 0.82], mistFar: [255, 232, 222, 0], shadow: [70, 40, 40, 0.5],
    ground: [232, 216, 204, 1], groundDeep: [222, 204, 194, 1], groundLight: [255, 236, 226, 0.45], stone: 0.45,
    avBright: 0.97, avSat: 0.95, avWarm: 0.04, rim: [255, 206, 190, 0.42], aura: [255, 214, 200, 0.2],
    propBright: 0.86, propSat: 0.85, glow: 0.6, sun: 0.2, rays: 0.15, benchLight: 0.5, pool: [255, 200, 150, 0], vignette: [70, 44, 50, 0.24],
  },
  mattina: {
    ...DAY_UI,
    halo: [250, 246, 236, 0.95], mist: [255, 247, 228, 0.66], mistTop: [255, 248, 232, 0.86], mistFar: [255, 246, 224, 0], shadow: [50, 40, 20, 0.6],
    ground: [243, 236, 221, 1], groundDeep: [238, 229, 211, 1], groundLight: [255, 250, 238, 0.5], stone: 0.5,
    avBright: 1, avSat: 1, avWarm: 0, rim: [255, 246, 214, 0.5], aura: [255, 240, 200, 0.22],
    propBright: 1, propSat: 1, glow: 0.8, sun: 1, rays: 0.5, benchLight: 1, pool: [255, 200, 150, 0], vignette: [70, 52, 24, 0.22],
  },
  pomeriggio: {
    ...DAY_UI,
    halo: [252, 246, 230, 0.95], mist: [255, 246, 222, 0.62], mistTop: [255, 247, 228, 0.86], mistFar: [255, 244, 216, 0], shadow: [50, 40, 20, 0.6],
    ground: [244, 235, 216, 1], groundDeep: [238, 227, 204, 1], groundLight: [255, 248, 230, 0.5], stone: 0.5,
    avBright: 1.01, avSat: 1.03, avWarm: 0.03, rim: [255, 244, 206, 0.5], aura: [255, 238, 190, 0.2],
    propBright: 1.02, propSat: 1.06, glow: 0.4, sun: 0.25, rays: 0.34, benchLight: 0.9, pool: [255, 200, 150, 0], vignette: [70, 52, 24, 0.2],
  },
  tramonto: {
    ...DAY_UI,
    ink: [44, 30, 14, 1], inkSoft: [52, 36, 20, 0.84], name: [70, 44, 14, 1], stroke: [176, 106, 40, 1],
    halo: [255, 226, 196, 0.92], mist: [255, 222, 186, 0.6], mistTop: [255, 230, 204, 0.8], mistFar: [255, 206, 160, 0], shadow: [90, 44, 16, 0.55],
    surface: [255, 246, 234, 0.9],
    ground: [232, 198, 166, 1], groundDeep: [214, 174, 142, 1], groundLight: [255, 224, 190, 0.42], stone: 0.5,
    avBright: 0.97, avSat: 1.04, avWarm: 0.17, rim: [255, 180, 110, 0.58], aura: [255, 170, 100, 0.22],
    propBright: 0.86, propSat: 0.98, glow: 0.25, sun: 0, rays: 0.3, benchLight: 0.7, pool: [255, 190, 130, 0], vignette: [90, 40, 20, 0.3],
  },
  crepuscolo: {
    ...NIGHT_UI,
    surface: [38, 36, 60, 0.66], panel: [34, 32, 54, 0.97],
    halo: [30, 26, 52, 0.75], mist: [36, 32, 62, 0.5], mistTop: [30, 26, 54, 0.55], mistFar: [36, 32, 62, 0], shadow: [10, 8, 26, 0.7],
    ground: [50, 48, 74, 1], groundDeep: [36, 34, 58, 1], groundLight: [120, 108, 160, 0.22], stone: 0.4,
    avBright: 0.91, avSat: 0.9, avWarm: 0.05, rim: [196, 170, 226, 0.22], aura: [150, 130, 200, 0.05],
    propBright: 0.5, propSat: 0.7, glow: 0.05, sun: 0, rays: 0, benchLight: 0.25, pool: [255, 196, 136, 0.14], vignette: [14, 10, 34, 0.42],
  },
  notte: {
    ...NIGHT_UI,
    halo: [8, 14, 28, 0.8], mist: [10, 18, 36, 0.52], mistTop: [8, 14, 30, 0.55], mistFar: [10, 18, 36, 0], shadow: [0, 4, 14, 0.8],
    ground: [22, 30, 46, 1], groundDeep: [13, 19, 32, 1], groundLight: [70, 92, 140, 0.2], stone: 0.36,
    avBright: 0.87, avSat: 0.86, avWarm: 0.02, rim: [156, 182, 236, 0.16], aura: [120, 150, 220, 0.03],
    propBright: 0.34, propSat: 0.55, glow: 0, sun: 0, rays: 0, benchLight: 0.12, pool: [255, 198, 140, 0.32], vignette: [2, 6, 20, 0.5],
  },
};

export interface Atmosphere {
  from: Phase;
  to: Phase;
  /** 0 = tutto `from`, 1 = tutto `to` */
  mix: number;
  tokens: Tokens;
}

const smooth = (t: number) => t * t * (3 - 2 * t);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const mixRGBA = (a: RGBA, b: RGBA, t: number): RGBA => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t), lerp(a[3], b[3], t)];

/** I momenti chiave della giornata (ore di orologio), agganciati ad alba e tramonto. */
export function keyframes(sun: SunTimes): Array<readonly [number, Phase]> {
  const raw: Array<[number, Phase]> = [
    [sun.sunrise - 1.5, 'notte'],
    [sun.sunrise - 0.1, 'alba'],
    [sun.sunrise + 1.3, 'mattina'],
    [sun.noon + 1.2, 'pomeriggio'],
    [sun.sunset - 1.7, 'pomeriggio'],
    [sun.sunset - 0.25, 'tramonto'],
    [sun.sunset + 0.55, 'crepuscolo'],
    [sun.sunset + 1.45, 'notte'],
  ];
  // d'inverno il giorno è corto: i momenti non devono mai scavalcarsi
  for (let i = 1; i < raw.length; i++) raw[i][0] = Math.max(raw[i][0], raw[i - 1][0] + 0.2);
  return raw;
}

/** L'atmosfera a una certa ora (0–24, con decimali). */
export function atmosphereAt(hour: number, sun: SunTimes): Atmosphere {
  const keys = keyframes(sun);
  let from: Phase = 'notte';
  let to: Phase = 'notte';
  let mix = 0;
  for (let i = 0; i < keys.length - 1; i++) {
    if (hour >= keys[i][0] && hour < keys[i + 1][0]) {
      from = keys[i][1];
      to = keys[i + 1][1];
      mix = from === to ? 0 : smooth((hour - keys[i][0]) / (keys[i + 1][0] - keys[i][0]));
      break;
    }
  }
  return { from, to, mix, tokens: blend(TOKENS[from], TOKENS[to], mix) };
}

/**
 * Mescola due momenti. La scena sfuma sempre in modo continuo; l'interfaccia, quando si passa da chiara a scura
 * (o viceversa), cambia a metà strada tutta insieme: una transizione CSS la accompagna, così il testo non resta
 * mai grigio su grigio.
 */
export function blend(a: Tokens, b: Tokens, mix: number): Tokens {
  const ui = a.dark === b.dark ? mix : mix < 0.42 ? 0 : 1;
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(a) as Array<keyof Tokens>) {
    const x = a[key];
    const y = b[key];
    const t = UI_KEYS.has(key) ? ui : mix;
    out[key] = typeof x === 'boolean' ? (t < 0.5 ? x : y) : typeof x === 'number' ? lerp(x, y as number, t) : mixRGBA(x as RGBA, y as RGBA, t);
  }
  return out as unknown as Tokens;
}

const UI_KEYS = new Set<keyof Tokens>(['dark', 'ink', 'inkSoft', 'name', 'stroke', 'halo', 'mist', 'mistTop', 'mistFar', 'surface', 'surfaceTop', 'panel', 'edge', 'shadow', 'accent', 'btnA', 'btnB', 'ground', 'groundDeep', 'groundLight']);

const kebab = (s: string) => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

/** I token come variabili CSS: `--a-ink`, `--a-av-bright`, … (i colori in rgba, i dosaggi come numeri). */
export function cssVars(t: Tokens): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const [key, v] of Object.entries(t)) {
    const name = `--a-${kebab(key)}`;
    if (typeof v === 'boolean') vars[name] = v ? '1' : '0';
    else if (typeof v === 'number') vars[name] = v.toFixed(3);
    else vars[name] = `rgba(${Math.round(v[0])}, ${Math.round(v[1])}, ${Math.round(v[2])}, ${(+v[3]).toFixed(3)})`;
  }
  return vars;
}
