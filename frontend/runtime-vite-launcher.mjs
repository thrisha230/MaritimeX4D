import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import autoprefixer from 'autoprefixer';
import tailwindcss from 'tailwindcss';
import { createServer } from 'vite';

const source = await readFile(new URL('./tailwind.config.jsx', import.meta.url), 'utf8');
const tailwindConfig = (await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`)).default;
const backend = process.env.VITE_BACKEND_TARGET || 'http://127.0.0.1:8001';

const server = await createServer({
  root: fileURLToPath(new URL('.', import.meta.url)),
  configFile: false,
  plugins: [react()],
  css: { postcss: { plugins: [tailwindcss(tailwindConfig), autoprefixer()] } },
  optimizeDeps: { exclude: ['maplibre-gl'] },
  server: {
    host: '127.0.0.1',
    port: 3000,
    strictPort: true,
    proxy: {
      '/api': { target: backend, changeOrigin: true, ws: true },
      '/ws': { target: backend.replace(/^http/, 'ws'), changeOrigin: true, ws: true },
    },
  },
});

await server.listen();
server.printUrls();
