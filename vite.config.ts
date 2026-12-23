import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Base path: '/' for local dev / Vercel / Cloudflare (root deploys).
// GitHub Pages project site builds with VITE_BASE=/Dincharya/ (see
// .github/workflows/pages.yml) so assets resolve under the repo subpath.
export default defineConfig({
  plugins: [react()],
  base: process.env.VITE_BASE ?? '/',
});
