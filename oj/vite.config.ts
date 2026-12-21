import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// OJ：默认发布在 /oj/，设置 BASE_PATH 可覆盖（旧地址用 /class-sim/oj/）
export default defineConfig({
  base: process.env.BASE_PATH || '/oj/',
  plugins: [react()],
  server: { port: 5260 },
  build: {
    modulePreload: {
      // 大块依赖（CloudBase / Monaco）不预加载：先让页面画出来，用到时再拉
      resolveDependencies: (f, deps) => deps.filter((d) => !/cloudbase|monaco|katex|hljs/i.test(d)),
    },
    // GitHub Pages 的 CDN 在国内会被限速到几 KB/s。
    // 单个 1.5MB 文件要拉十几分钟 → 页面打不开。
    // 拆成多个小 chunk：浏览器可以**并行**下载，总耗时大幅缩短。
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('@cloudbase')) return 'cloudbase';
          if (id.includes('katex')) return 'katex';
          if (id.includes('highlight.js')) return 'hljs';
          if (id.includes('react-dom') || id.includes('node_modules/react/') || id.includes('scheduler')) {
            return 'react';
          }
          return 'vendor';
        },
      },
    },
    chunkSizeWarningLimit: 1200,
  },
});
