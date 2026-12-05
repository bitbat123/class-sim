import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// OJ：默认发布在 /oj/，设置 BASE_PATH 可覆盖（旧地址用 /class-sim/oj/）
export default defineConfig({
  base: process.env.BASE_PATH || '/oj/',
  plugins: [react()],
  server: { port: 5260 },
  build: {
    // 不拆分 CloudBase SDK。
    // GitHub Pages 的 CDN 在国内经常限速到几 KB/s，
    // 拆成 940KB 的独立 chunk 后动态 import 极容易加载失败（模块加载失败）。
    // 合进主包只需要一次请求，成功率高得多。
    chunkSizeWarningLimit: 2000,
  },
});
