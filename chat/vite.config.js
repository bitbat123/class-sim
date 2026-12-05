import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// 独立的全屏聊天页：发布在 https://bitbat123.github.io/class-sim/chat/
export default defineConfig({
  // Two deploy targets: default /games/chat/, override with BASE_PATH (old path uses /class-sim/chat/)
  base: process.env.BASE_PATH || '/games/chat/',
  plugins: [react()],
  server: { port: 5190 },
});

