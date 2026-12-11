import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // 127.0.0.1, not localhost: on Windows localhost can resolve to IPv6 first.
  test: { environment: 'jsdom', setupFiles: './src/test/setup.ts' },
  server: { host: '127.0.0.1', port: 5173, proxy: { '/api': 'http://127.0.0.1:8000' } },
});
