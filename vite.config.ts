import { defineConfig } from 'vite';
// Relative base so the build works from any folder, Cloudflare Pages, Vercel or a preview host.
export default defineConfig({ base: './', build: { target: 'es2022' }, worker: { format: 'es' } });
