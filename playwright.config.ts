import { defineConfig, devices } from '@playwright/test'

// O teste sobe os emuladores e o app sozinho. Se já estiverem ligados, aproveita.
export default defineConfig({
  testDir: 'tests/e2e',
  // Todos usam a mesma conta local e limpam o emulador antes de começar: um de cada vez.
  workers: 1,
  forbidOnly: !!process.env.CI,
  globalSetup: './tests/e2e/preparar.ts',
  use: {
    baseURL: 'http://localhost:5175',
    actionTimeout: 30_000,
    trace: 'retain-on-failure',
    locale: 'pt-BR',
  },
  projects: [
    { name: 'computador', testIgnore: 'pwa.spec.ts', use: { ...devices['Desktop Chrome'] } },
    { name: 'celular', use: { ...devices['Pixel 7'], viewport: { width: 375, height: 812 } } },
  ],
  webServer: [
    {
      command: 'npm run emuladores',
      url: 'http://127.0.0.1:8080',
      reuseExistingServer: true,
      timeout: 120_000,
    },
    {
      command: 'npm run dev -- --port 5175 --strictPort',
      url: 'http://localhost:5175',
      env: { VITE_USAR_EMULADORES: 'true' },
      reuseExistingServer: true,
    },
    // O service worker só existe no app compilado, no mesmo tipo de endereço do GitHub Pages.
    {
      command:
        'npx vite build --logLevel error --outDir node_modules/.tmp/pwa && npx vite preview --outDir node_modules/.tmp/pwa --port 4175 --strictPort',
      url: 'http://localhost:4175/painel/',
      env: { VITE_USAR_EMULADORES: 'true', BASE_PATH: '/painel' },
      reuseExistingServer: true,
    },
  ],
})
