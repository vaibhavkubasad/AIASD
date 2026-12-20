import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/health': 'http://localhost:3001',
      '/auth': 'http://localhost:3001',
      '/journey': 'http://localhost:3001',
      '/ticket': 'http://localhost:3001',
      '/card': 'http://localhost:3001',
      '/admin': 'http://localhost:3001',
    },
  },
});
