import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// 自制游戏平台：发布在 https://bitbat123.github.io/class-sim/custom-games/
export default defineConfig({
  // Two deploy targets: default /games/custom-games/, override with BASE_PATH (old path uses /class-sim/custom-games/)
  base: process.env.BASE_PATH || '/games/custom-games/',
  plugins: [react()],
  server: { port: 5197 },
});

