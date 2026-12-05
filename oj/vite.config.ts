import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// 信息学 OJ：发布在 https://bitbat123.github.io/class-sim/oj/
export default defineConfig({
  // Two deploy targets: default /games/oj/, override with BASE_PATH (old path uses /class-sim/oj/)
  base: process.env.BASE_PATH || '/games/oj/',
  plugins: [react()],
  server: { port: 5260 },
  build: {
    // 拆包：CloudBase SDK 体积最大，单独成 chunk。
    // 首屏可以先渲染 UI，SDK 在后台继续下载。
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('@cloudbase')) return 'cloudbase';
          if (id.includes('node_modules/react') || id.includes('node_modules/scheduler')) return 'react';
          return undefined;
        },
      },
    },
    chunkSizeWarningLimit: 1200,
  },
});

