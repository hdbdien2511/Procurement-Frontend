import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

export default defineConfig({
  define: { __BUILD_DATE__: JSON.stringify(new Date().toISOString().slice(0, 10)) },
  base: process.env.VITE_BASE_PATH || '/',
  // JSX đi qua lớp chuyển ngữ trong src/i18n.
  plugins: [react({ jsxImportSource: '@hsc/i18n' })],
  resolve: { alias: { '@hsc/i18n': fileURLToPath(new URL('./src/i18n', import.meta.url)) } },
  server: {
    port: 5173,
    proxy: { '/api': 'http://localhost:8080' },
  },
});
