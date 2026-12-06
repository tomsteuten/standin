import { defineConfig } from 'vite';

export default defineConfig({
  base: '/standin/',
  build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 800 },
});
