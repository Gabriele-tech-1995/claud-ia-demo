/**
 * Quale ripresa dell'entrata usa questa sessione: «telefono» (verticale) o «computer» (orizzontale, più strada).
 * Si decide una volta, all'apertura della pagina: la clip scaricata e le tabelle dello spostamento (walk.ts)
 * devono restare le stesse anche se poi la finestra cambia forma.
 */
import { ROOTS_PHONE } from '../direction/useRegia';
import type { Ripresa } from './walk';

export const RIPRESA: Ripresa = typeof window !== 'undefined' && window.matchMedia?.(ROOTS_PHONE).matches ? 'telefono' : 'computer';
