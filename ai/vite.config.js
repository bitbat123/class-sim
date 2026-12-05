import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// AI 对话页：发布在 https://bitbat123.github.io/class-sim/ai/
export default defineConfig({
  // Two deploy targets: default /games/ai/, override with BASE_PATH (old path uses /class-sim/ai/)
  base: process.env.BASE_PATH || '/games/ai/',
  plugins: [react()],
  server: { port: 5202 },
});
