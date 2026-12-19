import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Rutas relativas: la app funciona abierta desde cualquier carpeta o subcarpeta de un servidor estático.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { target: 'es2022', chunkSizeWarningLimit: 4000 },
});
