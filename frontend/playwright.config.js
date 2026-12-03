import { defineConfig, devices } from '@playwright/test';

// E2E sobre el build de producción servido con `vite preview` (4173). El
// archivo .env.e2e apunta la API a la misma origen para interceptarla con
// page.route y no depender del backend real.
export default defineConfig({
  testDir: './e2e',
  outputDir: '../reports/funcionales/playwright-artefactos',
  fullyParallel: false,
  workers: process.env.CI ? 1 : undefined,
  retries: process.env.CI ? 1 : 0,
  reporter: [
    ['list'],
    ['html', { outputFolder: '../reports/funcionales/playwright', open: 'never' }],
    ['json', { outputFile: '../reports/funcionales/playwright-resultados.json' }],
  ],
  use: {
    baseURL: 'http://localhost:4173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    launchOptions: {
      args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
    },
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: 'npm run build:e2e && npm run preview -- --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 240000,
  },
});
