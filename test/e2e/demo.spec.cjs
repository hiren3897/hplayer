const { test, expect } = require('@playwright/test');

const localExamples = [
  'basic-usage', 'poster', 'big-play-button', 'chapters-vod', 'subtitles',
  'picture-in-picture', 'auto-pip', 'popup-list', 'image-overlay', 'manage-alerts',
  'volume-vertical', 'context-menu-demo', 'time-tooltip-demo', 'backward-button',
  'forward-button', 'playback', 'express-mode', 'rewind', 'fast-forward', 'loop',
  'keyboard-control-demo', 'chromecast', 'airplay', 'share-button', 'screenshot',
  'custom-buttons', 'playlist', 'switch-channel', 'redirect', 'redirect2',
  'language', 'player-statistics-demo', 'mini-player', 'multiplayer', 'iOS-fullscreen', 'hplayer-api', 'notification',
  'thumbnails'
];

for (const name of localExamples) {
  test(`local example ${name} loads and plays`, async({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error' && /No .*configuration|Thumbnail capture requires/.test(message.text())) {
        errors.push(message.text());
      }
    });
    await page.addInitScript(() => {
      window.Asciidoctor = () => ({ convert: () => '' });
      window.hljs = { highlightAll() {} };
    });
    await page.route('**/*', (route) => {
      if (new URL(route.request().url()).origin === 'http://127.0.0.1:8765') return route.continue();
      return route.abort();
    });
    await page.goto(`/demo/${name}.html`);
    const video = page.locator('video').first();
    await expect.poll(() => video.evaluate((element) => element.readyState)).toBeGreaterThanOrEqual(2);
    await video.evaluate(async(element) => {
      element.muted = true;
      await element.play();
    });
    await expect.poll(() => video.evaluate((element) => element.currentTime)).toBeGreaterThan(0.1);
    expect(errors).toEqual([]);
  });
}

test('playlist demo switches to the second local sample', async({ page }) => {
  await page.addInitScript(() => {
    window.Asciidoctor = () => ({ convert: () => '' });
    window.hljs = { highlightAll() {} };
  });
  await page.route('**/*', (route) => {
    if (new URL(route.request().url()).origin === 'http://127.0.0.1:8765') return route.continue();
    return route.abort();
  });
  await page.goto('/demo/playlist.html');
  await page.locator('.player-notification-button').click();
  await page.locator('.playlist-video-row').nth(1).click();
  await expect.poll(() => page.evaluate(() => hplayer.options_.basic.source)).toBe('assets/demo-alt.mp4');
  await expect.poll(() => page.locator('video').first().evaluate((element) => element.currentSrc))
    .toContain('/demo/assets/demo-alt.mp4');
});

test('channel demo switches to the alternate sample', async({ page }) => {
  await page.addInitScript(() => {
    window.Asciidoctor = () => ({ convert: () => '' });
    window.hljs = { highlightAll() {} };
  });
  await page.route('**/*', (route) => {
    if (new URL(route.request().url()).origin === 'http://127.0.0.1:8765') return route.continue();
    return route.abort();
  });
  await page.goto('/demo/switch-channel.html');
  await page.locator('.h_player-dropdown-layout-button').click();
  await page.locator('.h_player-dropdown-items').nth(1).click();
  await expect.poll(() => page.locator('video').first().evaluate((element) => element.currentSrc))
    .toContain('/demo/assets/demo-alt.mp4');
});

test('channel selection preserves optional live and DRM configuration types', async({ page }) => {
  await page.addInitScript(() => {
    window.Asciidoctor = () => ({ convert: () => '' });
    window.hljs = { highlightAll() {} };
  });
  await page.route('**/*', (route) => {
    if (new URL(route.request().url()).origin === 'http://127.0.0.1:8765') return route.continue();
    return route.abort();
  });
  await page.goto('/demo/switch-channel.html');
  await page.locator('.h_player-dropdown-layout-button').click();
  await page.evaluate(() => {
    window.channelAssets = [];
    hplayer.controls_.removeEventListener(HPlayer.LOAD_ASSET, hplayer.onLoadAsset_);
    hplayer.controls_.addEventListener(HPlayer.LOAD_ASSET, (event) => window.channelAssets.push(event.asset));
  });
  const channel = page.locator('.h_player-dropdown-items').nth(1);
  await channel.click();
  await page.locator('.h_player-dropdown-layout-button').click();
  await channel.evaluate((element) => {
    element.setAttribute('data-livePlugin', 'true');
    element.setAttribute('data-drmProtected', 'false');
    element.setAttribute('data-availableFormats', 'hls,dash');
  });
  await channel.click();
  const assets = await page.evaluate(() => window.channelAssets);
  expect(assets[0].source).toBe('assets/demo-alt.mp4');
  expect(assets[0].livePlugin).toBeUndefined();
  expect(assets[0].drmProtected).toBeUndefined();
  expect(assets[0].availableFormats).toBeUndefined();
  expect(assets[1].livePlugin).toBe(true);
  expect(assets[1].drmProtected).toBe(false);
  expect(assets[1].availableFormats).toEqual(['hls', 'dash']);
});

test('subtitle demo loads local English and French tracks', async({ page }) => {
  await page.addInitScript(() => {
    window.Asciidoctor = () => ({ convert: () => '' });
    window.hljs = { highlightAll() {} };
  });
  await page.route('**/*', (route) => {
    if (new URL(route.request().url()).origin === 'http://127.0.0.1:8765') return route.continue();
    return route.abort();
  });
  await page.goto('/demo/subtitles.html');
  await expect.poll(() => page.evaluate(() => hplayer.player_.getTextTracks().map((track) => track.language).sort()))
    .toEqual(['en', 'fr']);
});

test('all showcase example links resolve to built demo pages', async({ page, request }) => {
  await page.goto('/demo/index.html');
  const links = await page.locator('#example-library a').evaluateAll((anchors) => anchors.map((anchor) => anchor.href));
  expect(links.length).toBeGreaterThan(30);
  const responses = await Promise.all(links.map((url) => request.get(url)));
  expect(responses.filter((response) => !response.ok()).map((response) => response.url())).toEqual([]);
});

for (const viewport of [{ width: 1440, height: 900 }, { width: 375, height: 812 }]) {
  test(`showcase plays and searches examples at ${viewport.width}px`, async({ page }) => {
    await page.setViewportSize(viewport);
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.route('**/*', (route) => {
      if (new URL(route.request().url()).origin === 'http://127.0.0.1:8765') return route.continue();
      return route.abort();
    });
    await page.goto('/demo/index.html');
    await expect(page.getByRole('heading', { name: 'Make every frame count.' })).toBeVisible();
    await expect(page.locator('#player-status')).toHaveText('Ready to play.');
    const video = page.locator('#showcase-video');
    await video.evaluate((element) => { element.muted = true; });
    await page.locator('#showcase-player').getByRole('button', { name: 'Play', exact: true }).first().click();
    await expect.poll(() => video.evaluate((element) => element.currentTime)).toBeGreaterThan(0.1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

    const search = page.getByRole('searchbox', { name: 'Search examples' });
    await search.fill('playlist');
    await expect(page.getByRole('link', { name: 'Explore Playlist example' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Explore Quality example' })).toBeHidden();
    await search.fill('unfindable-example');
    await expect(page.getByText('No examples found. Try a different search.')).toBeVisible();
    await search.clear();
    await expect(page.getByRole('link', { name: 'Explore Quality example' })).toBeVisible();
    expect(errors).toEqual([]);
  });
}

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
