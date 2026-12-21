/**
 * Identità di Claudia: ciò che NON si personalizza. Proporzioni, volto, incarnato, colore di capelli e occhi.
 * Valori presi dal master approvato (docs/reference/master-definitivo.webp): figura slanciata ~1,68 m,
 * viso lungo, sopracciglia dritte e folte, occhi castano scuro, capelli quasi neri con riga in mezzo,
 * sorriso accennato a labbra chiuse come posa di riposo.
 *
 * Il guardaroba e la configurazione non possono modificare questo file: lo leggono soltanto.
 */
export const CLAUDIA_IDENTITY = {
  name: 'CLAUD-IA',
  /** dichiarazioni obbligatorie mostrate accanto al personaggio */
  declaration: 'Assistente virtuale · personaggio generato con IA · prototipo 3D sperimentale',
  height: 1.68,
  colors: {
    skin: '#eac7b2',
    skinShadow: '#cf9f8a',
    lips: '#c98a83',
    hair: '#2a1d17',
    hairSheen: '#5a4032',
    iris: '#4a3022',
    brows: '#1d1410',
    nails: '#ecd3cb',
  },
  face: {
    /** proporzioni della testa (m): larghezza, altezza mento–vertice, profondità */
    head: { w: 0.142, h: 0.225, d: 0.19 },
    /** viso lungo: mento un po' più basso e affusolato */
    chinDrop: 0.012,
    /** sorriso accennato della posa di riposo (0–1), come nel master */
    restSmile: 0.28,
    /** palpebre leggermente cadenti */
    restLid: 0.12,
  },
} as const;
export type Identity = typeof CLAUDIA_IDENTITY;
