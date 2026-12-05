import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// PathForge：发布在 https://bitbat123.github.io/class-sim/pathforge/
export default defineConfig({
  // Two deploy targets: default /games/pathforge/, override with BASE_PATH (old path uses /class-sim/pathforge/)
  base: process.env.BASE_PATH || '/games/pathforge/',
  plugins: [react()],
  server: { port: 5230 },
});

