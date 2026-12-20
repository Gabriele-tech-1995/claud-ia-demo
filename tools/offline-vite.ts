/**
 * Plugin Vite di Roots offline: a fine build elenca i file prodotti (con dimensione e tipo), ne ricava una
 * versione (impronta dei nomi con hash e delle pagine) e compila examples/roots/offline/sw.ts in ./sw.js alla
 * radice del sito, con il manifesto dentro. Così ogni pubblicazione ha la sua cache, e solo i file della build
 * possono finirci (vedi offline/regole.ts).
 */
import { createHash } from 'node:crypto';
import { build } from 'esbuild';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';
import { tipoDi, type Manifesto } from '../examples/roots/offline/regole';

export function rootsOffline(): Plugin {
  return {
    name: 'roots-offline',
    apply: 'build',
    enforce: 'post', // dopo il plugin HTML di Vite: anche le pagine sono nel manifesto
    async generateBundle(_opts, bundle) {
      const voci = Object.values(bundle)
        .map((f) => {
          const size = f.type === 'chunk' ? Buffer.byteLength(f.code) : typeof f.source === 'string' ? Buffer.byteLength(f.source) : f.source.byteLength;
          const data = f.type === 'chunk' ? f.code : f.source;
          // impronta del CONTENUTO: un file cambiato con lo stesso nome e la stessa dimensione ha un'impronta diversa
          const h = createHash('sha256').update(data).digest('hex').slice(0, 16);
          return { u: f.fileName.replace(/\\/g, '/'), b: size, t: tipoDi(f.fileName), h };
        })
        .filter((v) => !v.u.endsWith('.map') && v.t !== 'altro')
        .sort((a, b) => a.u.localeCompare(b.u));
      // la versione è l'impronta di tutte le impronte: cambia se cambia anche un solo byte di un solo file
      const h = createHash('sha256');
      for (const v of voci) h.update(`${v.u}:${v.b}:${v.h}\n`);
      const manifesto: Manifesto = { versione: h.digest('hex').slice(0, 12), voci };
      const out = await build({
        entryPoints: [resolve(__dirname, '../examples/roots/offline/sw.ts')],
        bundle: true,
        write: false,
        format: 'iife',
        target: 'es2020',
        minify: true,
        define: { __MANIFESTO__: JSON.stringify(manifesto) },
        logLevel: 'silent',
      });
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: `/* Roots offline · versione ${manifesto.versione} · ${voci.length} file */\n${out.outputFiles[0].text}` });
    },
  };
}
