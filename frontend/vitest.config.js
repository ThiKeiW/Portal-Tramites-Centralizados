import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Pruebas de componentes y utilidades (jsdom). La cobertura se escribe en
// reports/funcionales/cobertura, junto al resto de reportes del proyecto.
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.js'],
    include: ['src/**/*.test.{js,jsx}'],
    restoreMocks: true,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'json-summary', 'lcov'],
      reportsDirectory: '../reports/funcionales/cobertura',
      include: ['src/**/*.{js,jsx}'],
      exclude: ['src/main.jsx', 'src/test/**'],
    },
  },
});
