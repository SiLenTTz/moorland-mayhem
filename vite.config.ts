import { defineConfig } from 'vitest/config';

// Dev port 5273 (5173–5183 are taken on the host). strictPort=false so Vite may fall back.
export default defineConfig({
  base: './',
  resolve: {
    alias: {
      // Pre-bundled ESM build: much faster cold start than Phaser's thousand-file src/ tree.
      phaser: 'phaser/dist/phaser.esm.js',
    },
  },
  server: {
    port: 5273,
    strictPort: false,
  },
  preview: {
    port: 5273,
    strictPort: false,
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    chunkSizeWarningLimit: 2000,
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    clearMocks: true,
  },
});
