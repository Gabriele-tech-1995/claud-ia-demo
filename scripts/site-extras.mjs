// Copia pubblicata della demo per GitHub Pages in modalità "Deploy from a branch" (cartella site/).
// Se in Settings → Pages la sorgente è "GitHub Actions", site/ non serve: la pubblica .github/workflows/pages.yml.
import { writeFileSync } from 'node:fs';
writeFileSync('site/README.md', '# site/\n\nCopia **generata** della pagina dimostrativa (`npm run build:site`), servita da GitHub Pages.\nNon modificare a mano: rigenerare dopo ogni cambiamento di `src/` o `demo/`.\n');
console.log('site/ pronto');
