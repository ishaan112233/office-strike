import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  // test machines draw in software, where loading the models and one frame take seconds
  timeout: 900_000,
  expect: { timeout: 60_000 },
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:8787',
    launchOptions: {
      // headless test machines cannot resolve the .local names that hide LAN addresses
      args: ['--disable-features=WebRtcHideLocalIpsWithMdns', '--enable-unsafe-swiftshader', '--no-proxy-server'],
    },
  },
  webServer: {
    command: 'vite build --mode e2e && wrangler dev --ip 127.0.0.1 --port 8787',
    url: 'http://127.0.0.1:8787',
    timeout: 120_000,
  },
});
