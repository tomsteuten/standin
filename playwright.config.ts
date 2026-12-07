import { defineConfig, devices } from '@playwright/test';

const swiftshader = { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] };

export default defineConfig({
  testDir: 'tests',
  timeout: process.env.CI ? 120_000 : 60_000,
  // A small CI runner draws a frame or two a second under swiftshader: give waits room there.
  expect: { timeout: process.env.CI ? 15_000 : 5_000 },
  fullyParallel: false,
  workers: process.env.CI ? 1 : 2, // swiftshader on a small CI runner: one browser at a time
  reporter: 'list',
  use: { baseURL: 'http://127.0.0.1:4173/standin/', trace: 'off', launchOptions: swiftshader },
  webServer: {
    command: 'npx vite preview --host 127.0.0.1 --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173/standin/',
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1280, height: 720 } } },
    // Phone layout and touch at 1x pixels: the tests check behaviour; `npm run shots` checks the look.
    { name: 'phone', use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 } },
  ],
});
