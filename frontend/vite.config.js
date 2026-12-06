import path from 'node:path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => {
  // API_TARGET can come from the shell or from frontend/.env (see .env.example). Default: php artisan serve.
  const env = loadEnv(mode, import.meta.dirname, '');
  const apiTarget = process.env.API_TARGET ?? env.API_TARGET ?? 'http://127.0.0.1:8000';

  return {
    plugins: [react(), tailwindcss()],
    resolve: { alias: { '@': path.resolve(import.meta.dirname, './src') } },
    // Pages are split per route (see App.jsx). The remaining shared bundle (React + UI kit) is ~170 kB gzipped.
    build: { chunkSizeWarningLimit: 700 },
    // The browser calls /api/...; Vite forwards those requests to Laravel.
    server: { proxy: { '/api': apiTarget } },
  };
});
