import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// En desarrollo Vite sirve la tienda (5173) y pasa /api a la API local (3001, npm run dev:api)
export default defineConfig({
  plugins: [react()],
  // changeOrigin: false para que la API vea el mismo Host que el navegador (localhost:5173).
  // Con la forma corta Vite lo cambia a localhost:3001 y la protección CSRF responde «Origen no permitido» al iniciar sesión.
  server: { port: 5173, proxy: { '/api': { target: 'http://localhost:3001', changeOrigin: false } } },
  build: {
    outDir: 'dist', sourcemap: false, chunkSizeWarningLimit: 600,
    // dos páginas: la tienda (index.html) y el panel (admin.html)
    rollupOptions: { input: { main: 'index.html', admin: 'admin.html' } }
  }
});
