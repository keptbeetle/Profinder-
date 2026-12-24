import { defineConfig, devices } from '@playwright/test'

const host = '127.0.0.1'
const port = '4174'
const baseURL = `http://${host}:${port}`

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.e2e.js',
  use: { baseURL, trace: 'retain-on-failure' },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
    { name: 'mobile-webkit', use: { ...devices['iPhone 13'] } },
  ],
  webServer: {
    command: 'npm run build && npm start',
    url: `${baseURL}/api/community`,
    reuseExistingServer: false,
    env: { HOST: host, PORT: port, APP_ORIGIN: baseURL, DB_PATH: ':memory:' },
  },
})
