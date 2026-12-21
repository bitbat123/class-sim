import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// PathForge：发布在 https://bitbat123.github.io/games/pathforge/
export default defineConfig({
  base: process.env.BASE_PATH || '/games/pathforge/',
  plugins: [react()],
  server: { port: 5230 },
  build: {
    modulePreload: {
      // 大块依赖（CloudBase / Monaco）不预加载：先让页面画出来，用到时再拉
      resolveDependencies: (f, deps) => deps.filter((d) => !/cloudbase|monaco/i.test(d)),
    },
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('monaco-editor') || id.includes('@monaco-editor')) return 'monaco';
          if (id.includes('@cloudbase')) return 'cloudbase';
          if (id.includes('marked') || id.includes('dompurify')) return 'md';
          if (id.includes('react-dom') || /node_modules[\\/]react[\\/]/.test(id) || id.includes('scheduler')) return 'react';
          return 'vendor';
        },
      },
    },
    chunkSizeWarningLimit: 4096,
  },});