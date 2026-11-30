import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// AI 对话页：发布在 https://bitbat123.github.io/class-sim/ai/
export default defineConfig({
  base: '/class-sim/ai/',
  plugins: [react()],
  server: { port: 5202 },
});