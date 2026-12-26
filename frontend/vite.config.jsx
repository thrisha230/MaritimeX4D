import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import postcssConfig from './postcss.config.jsx';

export default defineConfig({
  plugins: [react()],
  css: {
    postcss: postcssConfig
  },
  optimizeDeps: {
    exclude: ['maplibre-gl']
  },
  server: {
    port: 3000,
    host: true,
    proxy: {
      '/api': {
        target: process.env.VITE_BACKEND_TARGET || 'http://localhost:8000',
        changeOrigin: true,
        ws: true
      },
      '/ws': {
        target: (process.env.VITE_BACKEND_TARGET || 'http://localhost:8000').replace(/^http/, 'ws'),
        changeOrigin: true,
        ws: true,
        rewrite: (path) => path
      }
    }
  }
});
