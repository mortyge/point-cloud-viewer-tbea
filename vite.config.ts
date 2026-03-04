import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

/**
 * Vite 配置 - 点云渲染项目
 * 针对 Three.js / Potree 大资源优化
 */
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5173,
    headers: {
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'require-corp',
    },
  },
  build: {
    target: 'esnext',
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
          potree: ['@pnext/three-loader'],
          onnx: ['onnxruntime-web'],
        },
      },
    },
  },
  optimizeDeps: {
    include: ['three', '@pnext/three-loader'],
  },
});
