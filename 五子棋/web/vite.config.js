import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig({
  root: path.resolve('./web'),
  // Two deploy targets: default /games/gomoku/, override with BASE_PATH (old path uses /class-sim/gomoku/)
  base: process.env.BASE_PATH || '/games/gomoku/',
  plugins: [react()],
  resolve: {
    alias: {
      '@shared': path.resolve('./shared'),
    },
  },
  server: { port: 5182 },
  build: { outDir: path.resolve('./dist'), emptyOutDir: true, chunkSizeWarningLimit: 4096 },
});
