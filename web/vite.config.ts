import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  build: { sourcemap: false }, // don't publish the source alongside the bundle
  server: {
    // `npm run dev` here plus `npm start` in ../api: same-origin /api, like production
    proxy: { '/api': 'http://127.0.0.1:3000' },
  },
});
