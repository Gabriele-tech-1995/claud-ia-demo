import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

// Pagina dimostrativa (demo/) → dist-demo/: Roots in /roots/, la radice rimanda lì
export default defineConfig({
  root: 'demo',
  base: './',
  plugins: [react()],
  build: {
    outDir: '../dist-demo',
    emptyOutDir: true,
    assetsInlineLimit: 0,
    // una sola esperienza: Roots (/roots/). La pagina principale rimanda lì.
    rollupOptions: { input: { index: resolve(__dirname, 'demo/index.html'), roots: resolve(__dirname, 'demo/roots/index.html') } },
  },
  server: { fs: { allow: ['..'] } },
});
