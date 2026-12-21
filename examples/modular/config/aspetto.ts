/**
 * Configurazione della personalizzazione: un oggetto JSON semplice, validato, serializzabile nell'indirizzo.
 * È l'unica cosa che l'interfaccia (o, in futuro, il backend) deve conoscere per vestire Claudia.
 * Identità (volto, corpo) e animazioni non sono qui: non si possono cambiare dalla configurazione.
 *
 * Stagioni: `aspettoPerStagione` usa la stessa stagione di Roots (emisfero dal riferimento geografico,
 * examples/roots/atmosphere/season.ts), così a dicembre Claudia veste invernale a Roma e estivo a Sydney.
 */
import { seasonOf, type Season } from '../../roots/atmosphere/season';
import type { Fabric } from '../wardrobe/fabric';
import type { Hairstyle } from '../wardrobe/hair';
import type { Earrings, Glasses, Ring, Watch } from '../wardrobe/accessories';
import type { Sleeve } from '../wardrobe/garments';

export type Camicia = 'rouches' | 'seta' | 'dolcevita' | 'lino';
export type Giacca = 'doppiopetto' | 'corta' | 'nessuna';
export type Sotto = 'ampi' | 'sigaretta' | 'gonna';
export interface Capo<M extends string> { modello: M; colore: string; tessuto: Fabric }

export interface Aspetto {
  camicia: Capo<Camicia>;
  giacca: Capo<Giacca>;
  sotto: Capo<Sotto>;
  maniche: Sleeve;
  scarpe: string;
  capelli: Hairstyle;
  orecchini: Earrings;
  orologio: Watch;
  anello: Ring;
  occhiali: Glasses;
}

export const CATALOGO = {
  camicia: [
    { id: 'rouches', label: 'Camicia con rouches' }, { id: 'seta', label: 'Blusa di seta' },
    { id: 'dolcevita', label: 'Dolcevita' }, { id: 'lino', label: 'Blusa di lino' },
  ],
  giacca: [{ id: 'doppiopetto', label: 'Doppiopetto' }, { id: 'corta', label: 'Giacca corta' }, { id: 'nessuna', label: 'Nessuna' }],
  sotto: [{ id: 'ampi', label: 'Pantaloni ampi' }, { id: 'sigaretta', label: 'Pantaloni a sigaretta' }, { id: 'gonna', label: 'Gonna midi' }],
  maniche: [{ id: 'lunghe', label: 'Lunghe' }, { id: 'tre-quarti', label: 'Tre quarti' }, { id: 'corte', label: 'Corte' }],
  capelli: [{ id: 'coda-bassa', label: 'Coda bassa' }, { id: 'chignon', label: 'Chignon' }, { id: 'caschetto', label: 'Caschetto' }],
  orecchini: [{ id: 'cerchi-oro', label: 'Cerchi oro' }, { id: 'perle', label: 'Perle' }, { id: 'nessuno', label: 'Nessuno' }],
  orologio: [{ id: 'acciaio', label: 'Acciaio' }, { id: 'oro', label: 'Oro' }, { id: 'nessuno', label: 'Nessuno' }],
  anello: [{ id: 'fede-oro', label: 'Fede oro' }, { id: 'nessuno', label: 'Nessuno' }],
  occhiali: [{ id: 'nessuno', label: 'Nessuno' }, { id: 'sottili', label: 'Montatura sottile' }],
} as const;

/** colori ammessi per i capi: sobri e professionali (niente nero, blu notte, mimetico, cerimonia) */
export const PALETTE = [
  { id: '#4b5135', label: 'Oliva (approvato)' }, { id: '#7d8a6a', label: 'Salvia' }, { id: '#8a7a68', label: 'Tortora' },
  { id: '#c9b79a', label: 'Sabbia' }, { id: '#a0573d', label: 'Terracotta' }, { id: '#6b3b3a', label: 'Vinaccia' },
  { id: '#f1eadb', label: 'Avorio' }, { id: '#e9e2d6', label: 'Panna' }, { id: '#dfe5df', label: 'Verde acqua chiaro' },
] as const;

/** l'abbigliamento del master approvato */
export const APPROVATO: Aspetto = {
  camicia: { modello: 'rouches', colore: '#f1eadb', tessuto: 'seta' },
  giacca: { modello: 'doppiopetto', colore: '#4b5135', tessuto: 'lana' },
  sotto: { modello: 'ampi', colore: '#4b5135', tessuto: 'lana' },
  maniche: 'lunghe',
  scarpe: '#3b2a22',
  capelli: 'coda-bassa',
  orecchini: 'cerchi-oro',
  orologio: 'acciaio',
  anello: 'fede-oro',
  occhiali: 'nessuno',
};

export const STAGIONI: Record<Exclude<Season, 'equatoriale'>, Aspetto> = {
  inverno: { ...APPROVATO, camicia: { modello: 'dolcevita', colore: '#e9e2d6', tessuto: 'maglia' }, giacca: { modello: 'doppiopetto', colore: '#4b5135', tessuto: 'lana' }, sotto: { modello: 'ampi', colore: '#4b5135', tessuto: 'lana' } },
  primavera: { ...APPROVATO, camicia: { modello: 'rouches', colore: '#f1eadb', tessuto: 'seta' }, giacca: { modello: 'corta', colore: '#7d8a6a', tessuto: 'crepe' }, sotto: { modello: 'sigaretta', colore: '#c9b79a', tessuto: 'crepe' }, orecchini: 'perle' },
  estate: { ...APPROVATO, camicia: { modello: 'lino', colore: '#f1eadb', tessuto: 'lino' }, giacca: { modello: 'nessuna', colore: '#c9b79a', tessuto: 'lino' }, sotto: { modello: 'gonna', colore: '#c9b79a', tessuto: 'lino' }, maniche: 'corte', capelli: 'chignon', scarpe: '#b08a6a', orologio: 'oro' },
  autunno: { ...APPROVATO, camicia: { modello: 'seta', colore: '#e9e2d6', tessuto: 'seta' }, giacca: { modello: 'doppiopetto', colore: '#a0573d', tessuto: 'velluto' }, sotto: { modello: 'ampi', colore: '#8a7a68', tessuto: 'lana' } },
};
/** fascia equatoriale: niente inverno né estate, mezza stagione */
const EQUATORIALE: Aspetto = STAGIONI.primavera;

export function aspettoPerStagione(date: Date, lat?: number): { stagione: Season; aspetto: Aspetto } {
  const stagione = seasonOf(date, lat);
  return { stagione, aspetto: stagione === 'equatoriale' ? EQUATORIALE : STAGIONI[stagione] };
}

const ids = <K extends keyof typeof CATALOGO>(k: K) => CATALOGO[k].map((x) => x.id as string);
const FABRIC_IDS = ['lana', 'crepe', 'lino', 'seta', 'maglia', 'velluto'];
const isColor = (c: unknown) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);

/** Corregge una configurazione qualsiasi (da URL, da backend): i valori sconosciuti tornano a quelli approvati. */
export function valida(input: unknown): { aspetto: Aspetto; avvisi: string[] } {
  const avvisi: string[] = [];
  const src = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const pick = <K extends keyof typeof CATALOGO>(k: K, v: unknown, d: string) => {
    if (typeof v === 'string' && ids(k).includes(v)) return v;
    if (v !== undefined) avvisi.push(`${k}: «${String(v)}» non esiste, uso «${d}»`);
    return d;
  };
  const capo = <M extends string>(k: 'camicia' | 'giacca' | 'sotto', d: Capo<M>): Capo<M> => {
    const c = (src[k] ?? {}) as Partial<Capo<M>>;
    return {
      modello: pick(k, c.modello, d.modello) as M,
      colore: isColor(c.colore) ? c.colore! : d.colore,
      tessuto: FABRIC_IDS.includes(c.tessuto as string) ? (c.tessuto as Fabric) : d.tessuto,
    };
  };
  const a: Aspetto = {
    camicia: capo('camicia', APPROVATO.camicia),
    giacca: capo('giacca', APPROVATO.giacca),
    sotto: capo('sotto', APPROVATO.sotto),
    maniche: pick('maniche', src.maniche, APPROVATO.maniche) as Sleeve,
    scarpe: isColor(src.scarpe) ? (src.scarpe as string) : APPROVATO.scarpe,
    capelli: pick('capelli', src.capelli, APPROVATO.capelli) as Hairstyle,
    orecchini: pick('orecchini', src.orecchini, APPROVATO.orecchini) as Earrings,
    orologio: pick('orologio', src.orologio, APPROVATO.orologio) as Watch,
    anello: pick('anello', src.anello, APPROVATO.anello) as Ring,
    occhiali: pick('occhiali', src.occhiali, APPROVATO.occhiali) as Glasses,
  };
  return { aspetto: a, avvisi };
}

export const toHash = (a: Aspetto) => encodeURIComponent(JSON.stringify(a));
export function fromHash(h: string): Aspetto | null {
  try {
    return valida(JSON.parse(decodeURIComponent(h))).aspetto;
  } catch {
    return null;
  }
}
