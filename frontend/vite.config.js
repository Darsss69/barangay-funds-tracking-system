import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': path.resolve(import.meta.dirname, './src') } },
  // Pages are split per route (see App.jsx). The remaining shared bundle (React + UI kit) is ~170 kB gzipped.
  build: { chunkSizeWarningLimit: 700 },
  // API_TARGET lets a second copy talk to a different backend (used for testing); default is php artisan serve.
  server: { proxy: { '/api': process.env.API_TARGET ?? 'http://127.0.0.1:8000' } },
});
