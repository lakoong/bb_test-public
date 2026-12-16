import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.ts',
  timeout: 45000,
  workers: 3,
  outputDir: '.cache/playwright',
  reporter: 'line',
  webServer: [{
    command: 'node scripts/serve.mjs',
    env: { HOST: '127.0.0.1', PORT: '4193' },
    url: 'http://127.0.0.1:4193',
    reuseExistingServer: false,
  }, {
    command: 'node scripts/serve.mjs --preview',
    env: { HOST: '127.0.0.1', PORT: '4194' },
    url: 'http://127.0.0.1:4194',
    reuseExistingServer: false,
  }],
  use: {
    baseURL: 'http://127.0.0.1:4194',
    locale: 'ko-KR', timezoneId: 'Asia/Seoul',
    hasTouch: true, isMobile: true, screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'iPhone', use: { browserName: 'webkit', viewport: {width:390, height:844} } },
    { name: 'iPad', use: { browserName: 'webkit', viewport: {width:768, height:1024} } },
    { name: 'Galaxy', use: { browserName: 'chromium', viewport: {width:360, height:800} } },
  ],
})
