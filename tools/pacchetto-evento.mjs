#!/usr/bin/env node
/**
 * Prepara la copia locale per il computer dell'evento (cartella dist-evento/): la demo già compilata, il piccolo
 * server senza dipendenze, due file per avviarla con un doppio clic (Mac e Windows) e le istruzioni.
 * Non serve Internet né GitHub Pages: solo Node.js installato su quel computer.
 *   npm run pacchetto:evento   (compila e prepara)    →   poi comprimere dist-evento/ e copiarla sul computer
 */
import { cpSync, rmSync, mkdirSync, writeFileSync, chmodSync, existsSync, readFileSync } from 'node:fs';
import { resolve, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'dist-evento');
if (!existsSync(join(ROOT, 'dist-demo', 'roots', 'index.html'))) {
  console.error('Manca la build: prima npm run build:demo');
  process.exit(1);
}
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
cpSync(join(ROOT, 'dist-demo'), join(OUT, 'demo'), { recursive: true });
cpSync(join(ROOT, 'tools', 'evento.mjs'), join(OUT, 'evento.mjs'));
const versione = /versione ([0-9a-z]+)/.exec(readFileSync(join(OUT, 'demo', 'sw.js'), 'utf8'))?.[1] ?? '?';
const URL_ = 'http://127.0.0.1:4180/roots/?presentazione=1';

writeFileSync(
  join(OUT, 'avvia-mac.command'),
  `#!/bin/bash
# CLAUD-IA · Roots in locale (Mac): doppio clic. Per chiudere: chiudere questa finestra del Terminale.
cd "$(dirname "$0")"
if ! command -v node >/dev/null 2>&1; then echo "Manca Node.js: installarlo da https://nodejs.org (versione LTS) e riprovare."; read -r; exit 1; fi
( sleep 1; open "${URL_}" ) &
node evento.mjs demo --porta 4180
`,
);
chmodSync(join(OUT, 'avvia-mac.command'), 0o755);
writeFileSync(
  join(OUT, 'avvia-windows.bat'),
  `@echo off\r\nREM CLAUD-IA · Roots in locale (Windows): doppio clic. Per chiudere: chiudere questa finestra.\r\ncd /d "%~dp0"\r\nwhere node >nul 2>nul || (echo Manca Node.js: installarlo da https://nodejs.org ^(versione LTS^) e riprovare. & pause & exit /b 1)\r\nstart "" "${URL_}"\r\nnode evento.mjs demo --porta 4180\r\n`,
);
writeFileSync(
  join(OUT, 'LEGGIMI.txt'),
  `CLAUD-IA · Roots — copia locale per il computer dell'evento (versione ${versione})

Cosa serve: Node.js 18 o più recente (https://nodejs.org, versione LTS). Nient'altro: niente Internet,
niente GitHub Pages, nessun servizio esterno. La demo è simulata: nessun dato viene raccolto o inviato.

Avvio
  Mac:      doppio clic su «avvia-mac.command» (la prima volta: clic destro → Apri → Apri).
  Windows:  doppio clic su «avvia-windows.bat».
  A mano:   node evento.mjs demo --porta 4180   poi aprire ${URL_}

Si apre la demo in modalità presentazione su http://127.0.0.1:4180. Il pannello «Presentazione» ha la voce
«Prepara presentazione offline»: premerla una volta (salva tutto anche nel browser, così la demo si riapre
perfino se il server locale viene chiuso). Quando dice «Pronta anche senza rete», è pronta.

Consigli per il giorno dell'evento
  - Provare tutto il giorno prima, su quel computer e con quel browser (Chrome o Edge consigliati).
  - Tenere aperta la finestra del Terminale / del prompt: chiuderla spegne il server locale.
  - Tasto P: nasconde o mostra il pannello. Tasti 1–7: le animazioni di Claudia.
  - La porta 4180 dev'essere libera; se occupata: node evento.mjs demo --porta 4190 (e aprire quell'indirizzo).
`,
);
console.log(`Copia per l'evento pronta in ${OUT} (versione ${versione}).`);
