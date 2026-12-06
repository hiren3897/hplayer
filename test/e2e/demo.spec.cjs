const { test, expect } = require('@playwright/test');

test('built basic demo plays its bundled video without startup errors', async({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => {
    window.Asciidoctor = () => ({ convert: () => '' });
    window.hljs = { highlightAll() {} };
  });
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:8765') return route.continue();
    return route.abort();
  });

  await page.goto('/demo/basic-usage.html');
  const video = page.locator('video');
  await expect.poll(() => video.evaluate((element) => element.readyState)).toBeGreaterThanOrEqual(2);
  await video.evaluate(async(element) => {
    element.muted = true;
    await element.play();
  });
  await expect.poll(() => video.evaluate((element) => element.currentTime)).toBeGreaterThan(0.1);
  expect(await video.evaluate((element) => element.currentSrc)).toContain('/demo/assets/demo.mp4');
  expect(errors).toEqual([]);
});
