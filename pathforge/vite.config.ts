import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// PathForge：发布在 https://bitbat123.github.io/class-sim/pathforge/
export default defineConfig({
  base: '/class-sim/pathforge/',
  plugins: [react()],
  server: { port: 5230 },
});
