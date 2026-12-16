import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Pagina dimostrativa (demo/) → dist-demo/
export default defineConfig({
  root: 'demo',
  base: './',
  plugins: [react()],
  build: { outDir: '../dist-demo', emptyOutDir: true, assetsInlineLimit: 0 },
  server: { fs: { allow: ['..'] } },
});
