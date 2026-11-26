import { defineConfig, devices } from '@playwright/test';

const base = '/escola/inventario/';
const url = 'http://127.0.0.1:4173' + base;

export default defineConfig({
  testDir: './tests/e2e',
  reporter: 'list',
  use: {
    ...devices['Pixel 7'],
    baseURL: url,
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH || undefined },
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm run build -- --outDir dist && npm run preview -- --outDir dist --host 127.0.0.1 --port 4173 --strictPort',
    env: { INVENTARIO_BASE: base },
    url,
    timeout: 60_000,
  },
});
