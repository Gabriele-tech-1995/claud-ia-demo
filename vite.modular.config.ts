import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

// Prototipo sperimentale «Modular Avatar»: build separata (dist-modular/), NON pubblicata con Roots.
export default defineConfig({
  root: 'demo/modular',
  base: './',
  plugins: [react()],
  build: {
    outDir: '../../dist-modular',
    emptyOutDir: true,
    assetsInlineLimit: 0,
    rollupOptions: { input: resolve(__dirname, 'demo/modular/index.html') },
  },
  server: { fs: { allow: ['../..'] } },
});
