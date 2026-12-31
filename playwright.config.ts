import fs from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

const macChrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const launchOptions = fs.existsSync(macChrome) ? { executablePath: macChrome } : {};

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:5174',
    trace: 'retain-on-failure',
    launchOptions,
  },
  projects: [
    {
      name: 'desktop-chrome',
      testMatch: /.*(public-site|desktop)\.spec\.ts/,
      use: {
        ...devices['Desktop Chrome'],
        launchOptions,
      },
    },
    {
      name: 'mobile-chrome',
      testMatch: /.*(public-site|mobile)\.spec\.ts/,
      use: {
        ...devices['Pixel 5'],
        launchOptions,
      },
    },
  ],
  webServer: [
    {
      command: 'corepack pnpm --filter @utkarsh/api start',
      url: 'http://localhost:4010/api/v1/health/live',
      reuseExistingServer: false,
      timeout: 30_000,
      env: {
        NODE_ENV: 'test',
        APP_PORT: '4010',
        APP_URL: 'http://localhost:5174',
        API_URL: 'http://localhost:4010',
        ALLOWED_ORIGINS: 'http://localhost:5174,http://127.0.0.1:5174',
        DATABASE_URL:
          process.env.DATABASE_URL ||
          'postgresql://utkarsh:utkarsh_dev_pw@localhost:55432/utkarsh_finance',
        REDIS_URL: process.env.REDIS_URL || 'redis://localhost:56379',
      },
    },
    {
      command: 'corepack pnpm --filter @utkarsh/web exec vite --bypass-lock',
      url: 'http://localhost:5174',
      reuseExistingServer: false,
      timeout: 30_000,
      env: {
        WEB_PORT: '5174',
        API_PROXY_TARGET: 'http://localhost:4010',
      },
    },
  ],
});
