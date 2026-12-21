import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig({
  root: path.resolve('./web'),
  base: process.env.BASE_PATH || '/games/bomb-contest/',
  plugins: [react()],
  resolve: {
    alias: { '@shared': path.resolve('./shared') },
  },
  server: { port: 5180 },
  build: {
    modulePreload: {
      // 大块依赖（CloudBase / Monaco）不预加载：先让页面画出来，用到时再拉
      resolveDependencies: (f, deps) => deps.filter((d) => !/cloudbase|monaco/i.test(d)),
    },
    outDir: path.resolve('./dist'),
    emptyOutDir: true,
    chunkSizeWarningLimit: 4096,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          // monaco 交给 Rollup 跟着动态 import 走，避免主包静态引用它
          if (id.includes('monaco')) return undefined;
          if (id.includes('@cloudbase')) return 'cloudbase';
          if (id.includes('marked') || id.includes('dompurify')) return 'md';
          if (id.includes('react-dom') || /node_modules[\\/]react[\\/]/.test(id) || id.includes('scheduler')) return 'react';
          return 'vendor';
        },
      },
    },
  },
});