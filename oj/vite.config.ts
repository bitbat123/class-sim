import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// 信息学 OJ：发布在 https://bitbat123.github.io/class-sim/oj/
export default defineConfig({
  base: '/class-sim/oj/',
  plugins: [react()],
  server: { port: 5260 },
});
