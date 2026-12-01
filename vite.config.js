import { defineConfig } from 'vite';

// У dev-режимі Vite віддає фронтенд, а /api і /bot проксуються
// на `wrangler pages dev` (npm run dev:functions, порт 8788).
export default defineConfig({
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://127.0.0.1:8788',
      '/bot': 'http://127.0.0.1:8788',
    },
  },
  build: {
    target: 'es2020',
    outDir: 'dist',
  },
});
