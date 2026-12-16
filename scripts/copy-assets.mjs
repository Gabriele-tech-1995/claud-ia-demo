// copia clip e immagine di fallback accanto alla libreria compilata
import { cpSync, mkdirSync } from 'node:fs';
mkdirSync('dist/clips', { recursive: true });
cpSync('src/assets/clips', 'dist/clips', { recursive: true });
cpSync('src/assets/fallback.webp', 'dist/fallback.webp');
console.log('asset copiati in dist/clips e dist/fallback.webp');
