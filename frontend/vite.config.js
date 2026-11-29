import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': path.resolve(import.meta.dirname, './src') } },
  // API_TARGET lets a second copy talk to a different backend (used for testing); default is php artisan serve.
  server: { proxy: { '/api': process.env.API_TARGET ?? 'http://127.0.0.1:8000' } },
});
