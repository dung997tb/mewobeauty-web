import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';

const root = (p: string): string => fileURLToPath(new URL(p, import.meta.url));

/** MewoBeauty web build. `base: './'` chạy được từ GitHub Pages/subpath bất kỳ. */
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@photoditor-buddy/core': root('../../packages/core/src/index.ts'),
      '@photoditor-buddy/ui': root('../../packages/ui/src/index.ts'),
    },
  },
  build: { target: 'es2022', chunkSizeWarningLimit: 1500 },
  optimizeDeps: { exclude: ['@mediapipe/tasks-vision'] },
  server: { port: 5173 },
  preview: { port: 4173 },
});
