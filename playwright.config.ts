import { defineConfig, devices } from '@playwright/test';

const swiftshader = { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] };

export default defineConfig({
  testDir: 'tests',
  timeout: 60_000,
  fullyParallel: false,
  workers: process.env.CI ? 1 : 2, // CI runners draw only a few frames a second with software GL
  reporter: 'list',
  use: { baseURL: 'http://127.0.0.1:4173/standin/', trace: 'off', launchOptions: swiftshader },
  webServer: {
    command: 'npx vite preview --host 127.0.0.1 --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173/standin/',
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1280, height: 720 } } },
    { name: 'phone', use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } } },
  ],
});
