/** La fotografia dell'uliveto nei sei momenti: stessa inquadratura, luce diversa (tools/atmosfere.py). */
import mattina from '../assets/uliveto.jpg';
import alba from '../assets/atmosfere/uliveto-alba.webp';
import pomeriggio from '../assets/atmosfere/uliveto-pomeriggio.webp';
import tramonto from '../assets/atmosfere/uliveto-tramonto.webp';
import crepuscolo from '../assets/atmosfere/uliveto-crepuscolo.webp';
import notte from '../assets/atmosfere/uliveto-notte.webp';
import type { Phase } from './phases';

/** Solo indirizzi: il browser scarica un'immagine quando viene davvero messa in scena (due alla volta al massimo). */
export const PHOTOS: Record<Phase, string> = { alba, mattina, pomeriggio, tramonto, crepuscolo, notte };
