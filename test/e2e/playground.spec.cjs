const { test, expect } = require('@playwright/test');

test.beforeEach(async({ page }) => {
  await page.route('**/*', (route) => {
    if (new URL(route.request().url()).origin === 'http://127.0.0.1:8765') return route.continue();
    return route.abort();
  });
});

for (const viewport of [{ width: 1440, height: 900 }, { width: 375, height: 812 }]) {
  test(`integration guide and playground work at ${viewport.width}px`, async({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/demo/index.html');
    await page.getByRole('link', { name: /view integration/i }).click();
    await expect(page.getByRole('heading', { name: 'From first frame to your app.' })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Guide sections' })).toBeVisible();
    await expect(page.locator('#playground-status')).toContainText('Ready to play');
    await expect(page.locator('#integration-code')).toContainText('player.destroy()');
    await expect(page.locator('video')).toHaveCount(1);
    await page.getByLabel('Choose a source').selectOption('assets/demo-alt.mp4');
    await page.getByRole('button', { name: /load in player/i }).click();
    await expect(page.locator('#integration-code')).toContainText('assets/demo-alt.mp4');
    await expect.poll(() => page.locator('.video').evaluate((video) => video.currentSrc))
      .toContain('/demo/assets/demo-alt.mp4');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

    await page.getByRole('link', { name: /open the playground/i }).click();
    await expect(page.getByRole('heading', { name: 'Make it yours.' })).toBeVisible();
    await expect(page.locator('#playground-status')).toContainText('Ready to play');
    await expect(page.locator('#playground-code')).toContainText('assets/demo.mp4');
    await page.locator('#playground-video').evaluate((video) => { video.muted = true; });
    await page.locator('#playground-player').getByRole('button', { name: 'Play', exact: true }).first().click();
    await expect.poll(() => page.locator('#playground-video').evaluate((video) => video.currentTime)).toBeGreaterThan(0.1);
    await page.getByLabel('Source', { exact: true }).selectOption('assets/demo-alt.mp4');
    await page.getByRole('button', { name: /load source/i }).click();
    await expect(page.locator('#playground-code')).toContainText('assets/demo-alt.mp4');
    await expect.poll(() => page.locator('#playground-video').evaluate((video) => video.currentSrc))
      .toContain('/demo/assets/demo-alt.mp4');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}

test('playground rejects insecure sources and reports failed loads without replacing the snippet', async({ page }) => {
  await page.goto('/demo/playground.html');
  await expect(page.locator('#playground-status')).toContainText('Ready to play');
  await page.getByLabel('Source', { exact: true }).selectOption('custom');
  await page.getByLabel('HTTPS media URL').fill('http://example.test/video.mp4');
  await page.getByRole('button', { name: /load source/i }).click();
  await expect(page.locator('#playground-status')).toContainText('valid HTTPS URL');
  await page.getByLabel('HTTPS media URL').fill('https://user:password@example.test/video.mp4');
  await page.getByRole('button', { name: /load source/i }).click();
  await expect(page.locator('#playground-status')).toContainText('valid HTTPS URL');
  await page.getByLabel('HTTPS media URL').fill('https://example.test/missing.mp4');
  await page.getByRole('button', { name: /load source/i }).click();
  await expect(page.locator('#playground-status')).toContainText('Playback error');
  await expect(page.locator('#playground-code')).toContainText('assets/demo.mp4');
  await expect(page.getByRole('button', { name: /load source/i })).toBeEnabled();
  await page.getByLabel('Source', { exact: true }).selectOption('assets/demo-alt.mp4');
  await page.getByRole('button', { name: /load source/i }).click();
  await expect(page.locator('#playground-status')).toContainText('Ready to play');
  await expect(page.locator('#playground-code')).toContainText('assets/demo-alt.mp4');
});

test('example journey shows the real configuration and opens its reference', async({ page }) => {
  await page.addInitScript(() => {
    window.Asciidoctor = () => ({ convert: () => '<p>Example documentation</p>' });
  });
  await page.goto('/demo/poster.html');
  const source = await (await page.request.get('/demo/js/poster/index.js')).text();
  await expect(page.locator('#example-code')).toHaveText(source);
  await expect(page.getByRole('button', { name: 'Copy code' })).toBeEnabled();
  await page.getByText('Explore the feature reference').click();
  await expect(page.getByText('Example documentation')).toBeVisible();
});

test('generated integration snippet initializes a working player', async({ page }) => {
  await page.goto('/demo/basic-usage.html');
  await expect(page.locator('#playground-status')).toContainText('Ready to play');
  const snippet = await page.locator('#integration-code').textContent();
  await page.setContent(`<!DOCTYPE html><html><head><base href="/demo/"></head><body>${snippet}</body></html>`);
  await expect.poll(() => page.locator('#video').evaluate((video) => video.readyState)).toBeGreaterThan(1);
  await page.locator('#video').evaluate((video) => { video.muted = true; return video.play(); });
  await expect.poll(() => page.locator('#video').evaluate((video) => video.currentTime)).toBeGreaterThan(0.1);
});

test('copy buttons copy the displayed configuration', async({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/demo/playground.html');
  await expect(page.locator('#playground-status')).toContainText('Ready to play');
  await page.getByRole('button', { name: 'Copy code' }).click();
  await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText()))
    .toBe(await page.locator('#playground-code').textContent());
});

test('standard and custom guides expose navigation to the playground', async({ page }) => {
  await page.addInitScript(() => {
    window.Asciidoctor = () => ({ convert: () => '<p>Example documentation</p>' });
    window.hljs = { highlightAll() {} };
  });
  for (const name of ['poster', 'notification', 'multiplayer', 'thumbnails-track']) {
    await page.goto(`/demo/${name}.html`);
    await expect(page.getByRole('link', { name: /playground/i }).first()).toHaveAttribute('href', './playground.html');
    await expect(page.locator('body')).toHaveClass(/guide-page|feature-demo/);
  }
});
