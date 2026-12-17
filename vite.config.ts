import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

// Pagine dimostrative (demo/) → dist-demo/: index = esempio con chat, banco/ = banco di prova
export default defineConfig({
  root: 'demo',
  base: './',
  plugins: [react()],
  build: {
    outDir: '../dist-demo',
    emptyOutDir: true,
    assetsInlineLimit: 0,
    // pagina principale = esempio con chat; banco/ = comandi manuali delle animazioni
    rollupOptions: { input: { chat: resolve(__dirname, 'demo/index.html'), banco: resolve(__dirname, 'demo/banco/index.html'), processo: resolve(__dirname, 'demo/processo/index.html'), command: resolve(__dirname, 'demo/command-center/index.html'), aura: resolve(__dirname, 'demo/aura/index.html'), uliveto: resolve(__dirname, 'demo/uliveto/index.html') } },
  },
  server: { fs: { allow: ['..'] } },
});
