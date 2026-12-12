const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './test/manual',
  workers: 1,
  retries: 0,
  timeout: 60000,
  reporter: 'list',
  use: {
    baseURL: 'https://hiren3897.github.io/hplayer/',
    channel: 'chrome',
    headless: false,
    launchOptions: {
      ignoreDefaultArgs: ['--disable-component-update'],
      args: ['--autoplay-policy=no-user-gesture-required']
    },
    trace: 'retain-on-failure'
  }
});
