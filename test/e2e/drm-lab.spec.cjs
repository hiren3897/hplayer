const { test, expect } = require('@playwright/test');

for (const viewport of [{ width: 1440, height: 900 }, { width: 375, height: 812 }]) {
  test(`DRM lab configures key systems and reports errors at ${viewport.width}px`, async({ page }) => {
    await page.setViewportSize(viewport);
    await page.route('**/js/HPlayer.bundle.js', (route) => route.fulfill({
      contentType: 'application/javascript',
      body: `class HPlayer {
        static ASSET_LOADED = 'asset-loaded';
        static H_PLAYER_ERROR = 'player-error';
        constructor(video, container, options) {
          this.controls_ = new EventTarget();
          window.configurations = [...(window.configurations || []), options];
        }
        async init_() {
          const event = new Event(window.configurations.length === 1 ? HPlayer.ASSET_LOADED : HPlayer.H_PLAYER_ERROR);
          event.code = 6001;
          this.controls_.dispatchEvent(event);
        }
        async destroy() { window.destroyed = (window.destroyed || 0) + 1; }
      }`
    }));
    await page.goto('/demo/index.html');
    await page.getByLabel('Search examples').fill('DRM lab');
    await page.getByRole('link', { name: 'Explore DRM lab example' }).click();
    await expect(page.getByText(/External services required/)).toBeVisible();
    await page.getByRole('button', { name: /use shaka.s public widevine sample/i }).click();
    await expect(page.getByLabel('Protected manifest URL')).toHaveValue('https://storage.googleapis.com/shaka-demo-assets/sintel-widevine/dash.mpd');
    await expect(page.getByLabel('License server URL')).toHaveValue('https://cwip-shaka-proxy.appspot.com/no_auth');
    expect(await page.evaluate(() => window.configurations)).toBeUndefined();
    await page.getByLabel('Protected manifest URL').fill('http://example.test/stream.mpd');
    await page.getByLabel('License server URL').fill('https://example.test/license');
    await page.getByRole('button', { name: /load protected stream/i }).click();
    await expect(page.locator('#drm-status')).toContainText('valid HTTPS URLs');
    expect(await page.evaluate(() => window.configurations)).toBeUndefined();

    await page.getByLabel('Protected manifest URL').fill('https://example.test/stream.mpd');
    await page.getByRole('button', { name: /load protected stream/i }).click();
    await expect(page.locator('#drm-status')).toContainText('Stream loaded');
    await expect(page.locator('#drm-code')).toContainText('com.widevine.alpha');
    expect(await page.evaluate(() => window.configurations[0])).toEqual({
      basic: { source: 'https://example.test/stream.mpd' },
      player_configurations: { drm: { servers: { 'com.widevine.alpha': 'https://example.test/license' } } }
    });

    await page.getByLabel('Key system').selectOption('com.apple.fps');
    await expect(page.getByLabel('FairPlay certificate URL')).toBeVisible();
    await page.getByLabel('FairPlay certificate URL').fill('https://example.test/cert');
    await page.getByRole('button', { name: /load protected stream/i }).click();
    await expect(page.locator('#drm-status')).toContainText('Playback error (6001)');
    expect(await page.evaluate(() => window.destroyed)).toBe(1);
    expect(await page.evaluate(() => window.configurations[1].player_configurations.drm)).toEqual({
      servers: { 'com.apple.fps': 'https://example.test/license' },
      advanced: { 'com.apple.fps': { serverCertificateUri: 'https://example.test/cert' } }
    });
    await expect(page.getByRole('button', { name: /load protected stream/i })).toBeEnabled();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}

test('DRM lab reports a real failed stream load', async({ page }) => {
  await page.route('https://example.test/**', (route) => route.abort());
  await page.goto('/demo/drm-lab.html');
  await page.getByLabel('Protected manifest URL').fill('https://example.test/missing.mpd');
  await page.getByLabel('License server URL').fill('https://example.test/license');
  await page.getByRole('button', { name: /load protected stream/i }).click();
  await expect(page.locator('#drm-status')).toContainText('Playback error', { timeout: 20000 });
  await expect(page.getByRole('button', { name: /load protected stream/i })).toBeEnabled();
});
