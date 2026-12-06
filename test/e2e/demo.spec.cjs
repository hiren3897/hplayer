const { test, expect } = require('@playwright/test');
const fs = require('node:fs/promises');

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

test('image overlay demo keeps playback controls usable and cleans up on source changes', async({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => {
    window.Asciidoctor = () => ({ convert: () => '' });
    window.hljs = { highlightAll() {} };
  });
  await page.route('**/*', (route) => {
    if (new URL(route.request().url()).origin === 'http://127.0.0.1:8765') return route.continue();
    return route.abort();
  });
  await page.goto('/demo/image-overlay.html');
  const overlay = page.locator('.h_player-image-overlay');
  await expect(overlay).toHaveCount(1);
  await expect(overlay).toHaveCSS('pointer-events', 'none');
  const video = page.locator('video').first();
  await video.evaluate((element) => { element.pause(); element.muted = true; });
  await page.getByRole('button', { name: 'Play', exact: true }).first().click();
  await expect.poll(() => video.evaluate((element) => element.currentTime)).toBeGreaterThan(0.1);
  await page.locator('#update_image').click();
  await expect(overlay).toHaveCSS('background-image', /transparent_image2\.png/);
  await page.locator('#clear_image').click();
  await expect(overlay).toHaveCSS('background-image', 'none');
  const feature = { name: 'image_overlay', visible: true, data: { imageUrls: ['assets/transparent_image3.png'] } };
  await page.evaluate((config) => hplayer.loadAssets_({
    basic: { source: 'assets/demo-alt.mp4' }, advanced_features: [config]
  }), feature);
  await expect(overlay).toHaveCount(1);
  await expect(overlay).toHaveCSS('background-image', /transparent_image3\.png/);
  await page.evaluate(() => hplayer.loadAssets_({ basic: { source: 'assets/demo.mp4' } }));
  await expect(overlay).toHaveCount(0);
  expect(await page.evaluate(() => Boolean(hplayer.controls_.getPlayer().image_overlay_container))).toBe(false);
  expect(errors).toEqual([]);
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

test('subtitle demo switches languages through the player menu and renders captions', async({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => { window.Asciidoctor = () => ({ convert: () => '' }); });
  await page.route('**/*', (route) => {
    if (new URL(route.request().url()).origin === 'http://127.0.0.1:8765') return route.continue();
    return route.abort();
  });
  await page.goto('/demo/subtitles.html');
  await expect.poll(() => page.evaluate(() => hplayer.player_.getTextTracks().length)).toBe(2);
  const video = page.locator('video').first();
  await video.evaluate(async(element) => {
    element.muted = true;
    await element.play();
    element.pause();
    element.currentTime = 1;
  });
  await page.getByRole('button', { name: 'More settings' }).click();
  await page.getByRole('button', { name: 'Captions', exact: true }).click();
  await page.getByRole('button', { name: 'Language', exact: true }).click();
  await page.getByRole('menuitemradio', { name: 'French' }).click();
  await expect(page.getByText('[Mire coloree en mouvement]', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Language', exact: true }).click();
  await page.getByRole('menuitemradio', { name: 'English' }).click();
  await expect(page.getByText('[Colorful test pattern in motion]', { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test('custom button demo runs both callbacks and closes their notifications', async({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => { window.Asciidoctor = () => ({ convert: () => '' }); });
  await page.route('**/*', (route) => {
    if (new URL(route.request().url()).origin === 'http://127.0.0.1:8765') return route.continue();
    return route.abort();
  });
  await page.goto('/demo/custom-buttons.html');
  const first = page.getByRole('button', { name: 'MyCustomButton', exact: true });
  const second = page.getByRole('button', { name: 'MyCustomButton2', exact: true });
  await first.focus();
  await page.keyboard.press('Enter');
  const firstMessage = page.getByText('Hello! From custom button', { exact: true });
  await expect(firstMessage).toBeVisible();
  await firstMessage.locator('..').getByRole('button', { name: 'Close Toast Notification' }).click();
  await expect(firstMessage).toHaveCount(0);
  await second.click();
  await expect(page.getByText('Hello! From custom button 2', { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test('chapter demo displays both markers and navigates to the next chapter', async({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => { window.Asciidoctor = () => ({ convert: () => '' }); });
  await page.route('**/*', (route) => {
    if (new URL(route.request().url()).origin === 'http://127.0.0.1:8765') return route.continue();
    return route.abort();
  });
  await page.goto('/demo/chapters-vod.html');
  const video = page.locator('video').first();
  await expect.poll(() => video.evaluate((element) => element.readyState)).toBeGreaterThanOrEqual(2);
  await expect(page.locator('.h_player-vod-chapter-markers > *')).toHaveCount(2);
  await video.evaluate((element) => { element.pause(); element.currentTime = 1; });
  await expect.poll(() => video.evaluate((element) => element.seeking)).toBe(false);
  await expect.poll(() => page.evaluate(() => hplayer.player_.activeChapter?.startTime)).toBe(0);
  await video.evaluate((element) => {
    window.chapterSeek = new Promise((resolve) => {
      element.addEventListener('seeking', () => resolve(element.currentTime), { once: true });
    });
  });
  await page.locator('.next-chapter-button').click();
  expect(await page.evaluate(() => window.chapterSeek)).toBeCloseTo(5, 1);
  expect(errors).toEqual([]);
});

test('playback speed demo changes and restores the actual playback rate', async({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => { window.Asciidoctor = () => ({ convert: () => '' }); });
  await page.route('**/*', (route) => {
    if (new URL(route.request().url()).origin === 'http://127.0.0.1:8765') return route.continue();
    return route.abort();
  });
  await page.goto('/demo/playback.html');
  const video = page.locator('video').first();
  await expect.poll(() => video.evaluate((element) => element.readyState)).toBeGreaterThanOrEqual(2);
  await page.locator('.shaka-controls-button-panel .shaka-playbackrate-button').click();
  const menu = page.locator('.shaka-playback-rates:visible');
  await menu.locator('[data-rate="1.5"]').click();
  await expect.poll(() => video.evaluate((element) => element.playbackRate)).toBe(1.5);
  await menu.locator('[data-rate="1"]').click();
  await expect.poll(() => video.evaluate((element) => element.playbackRate)).toBe(1);
  expect(errors).toEqual([]);
});

for (const example of [
  { name: 'fast-forward', button: '.shaka-fast-forward-button', rates: [2, 4, 8, 1], start: 1 },
  { name: 'rewind', button: '.shaka-rewind-button', rates: [-1, -2, -4, -5, -8, 1], start: 8 }
]) {
  test(`${example.name} demo cycles its configured rates and returns to normal speed`, async({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript(() => { window.Asciidoctor = () => ({ convert: () => '' }); });
    await page.route('**/*', (route) => {
      if (new URL(route.request().url()).origin === 'http://127.0.0.1:8765') return route.continue();
      return route.abort();
    });
    await page.goto(`/demo/${example.name}.html`);
    const video = page.locator('video').first();
    await expect.poll(() => video.evaluate((element) => element.readyState)).toBeGreaterThanOrEqual(2);
    await video.evaluate((element, start) => { element.muted = true; element.currentTime = start; }, example.start);
    const button = page.locator(example.button);
    for (const [index, rate] of example.rates.entries()) {
      await button.click();
      await expect.poll(() => page.evaluate(() => hplayer.player_.getPlaybackRate())).toBe(rate);
      if (example.name === 'rewind' && index === 0) {
        await expect.poll(() => video.evaluate((element) => element.currentTime)).toBeLessThan(7.5);
      }
    }
    await video.evaluate((element) => { element.currentTime = 4; });
    await expect.poll(() => video.evaluate((element) => !element.seeking && element.currentTime >= 4)).toBe(true);
    const position = await video.evaluate((element) => element.currentTime);
    await expect.poll(() => video.evaluate((element) => element.currentTime)).toBeGreaterThan(position + 0.1);
    expect(errors).toEqual([]);
  });
}

test('loop demo repeats the video and can be turned off', async({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => { window.Asciidoctor = () => ({ convert: () => '' }); });
  await page.route('**/*', (route) => {
    if (new URL(route.request().url()).origin === 'http://127.0.0.1:8765') return route.continue();
    return route.abort();
  });
  await page.goto('/demo/loop.html');
  const video = page.locator('video').first();
  await expect.poll(() => video.evaluate((element) => element.readyState)).toBeGreaterThanOrEqual(2);
  const button = page.locator('.shaka-controls-button-panel .shaka-loop-button');
  await expect(button).toHaveAttribute('aria-pressed', 'false');
  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await video.evaluate((element) => {
    element.muted = true;
    element.currentTime = element.duration - 0.4;
  });
  await expect.poll(() => video.evaluate((element) => !element.seeking && element.currentTime > element.duration - 1)).toBe(true);
  await video.evaluate((element) => element.play());
  await expect.poll(() => video.evaluate((element) => element.currentTime), { timeout: 5000 }).toBeLessThan(3);
  expect(await video.evaluate((element) => element.paused)).toBe(false);
  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'false');
  expect(await video.evaluate((element) => element.loop)).toBe(false);
  await video.evaluate((element) => { element.currentTime = element.duration - 0.4; });
  await expect.poll(() => video.evaluate((element) => element.ended)).toBe(true);
  expect(errors).toEqual([]);
});

test('express mode changes speed within its range and cleans up on source changes', async({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => { window.Asciidoctor = () => ({ convert: () => '' }); });
  await page.route('**/*', (route) => {
    if (new URL(route.request().url()).origin === 'http://127.0.0.1:8765') return route.continue();
    return route.abort();
  });
  await page.goto('/demo/express-mode.html');
  const video = page.locator('video').first();
  await expect.poll(() => video.evaluate((element) => element.readyState)).toBeGreaterThanOrEqual(2);
  const button = page.locator('.express-mode-button');
  await button.click();
  await expect(page.locator('.h_player-express-start-tag')).toBeVisible();
  await expect(page.locator('.h_player-express-end-tag')).toBeVisible();
  await video.evaluate(async(element) => { element.muted = true; element.currentTime = 2; await element.play(); });
  await expect.poll(() => video.evaluate((element) => element.playbackRate)).toBe(3.5);
  await video.evaluate((element) => element.pause());
  await video.evaluate((element) => { element.currentTime = 9; });
  await expect.poll(() => video.evaluate((element) => element.playbackRate)).toBe(1);
  await video.evaluate((element) => { element.currentTime = 2; });
  await expect.poll(() => video.evaluate((element) => element.playbackRate)).toBe(3.5);
  await button.click();
  await expect.poll(() => video.evaluate((element) => element.playbackRate)).toBe(1);
  await expect(page.locator('.h_player-express-start-tag')).toBeHidden();
  await button.click();
  await video.evaluate((element) => { element.currentTime = 3; });
  await expect.poll(() => video.evaluate((element) => element.playbackRate)).toBe(3.5);
  await page.evaluate(() => hplayer.loadAssets_({ basic: { source: 'assets/demo-alt.mp4' } }));
  await expect(page.locator('.express-mode-button')).toHaveCount(0);
  await expect(page.locator('.h_player-express-start-tag, .h_player-express-end-tag, .h_player-express-speed-label')).toHaveCount(0);
  expect(await video.evaluate((element) => element.playbackRate)).toBe(1);
  expect(errors).toEqual([]);
});

test('express mode cannot be activated before its video loads', async({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  let releaseVideo;
  let videoRequested = false;
  const waitForVideo = new Promise((resolve) => { releaseVideo = resolve; });
  await page.addInitScript(() => { window.Asciidoctor = () => ({ convert: () => '' }); });
  await page.route('**/*', async(route) => {
    const url = new URL(route.request().url());
    if (url.origin !== 'http://127.0.0.1:8765') return route.abort();
    if (url.pathname === '/demo/assets/demo.mp4') {
      videoRequested = true;
      await waitForVideo;
    }
    return route.continue();
  });
  try {
    await page.goto('/demo/express-mode.html', { waitUntil: 'domcontentloaded' });
    await expect.poll(() => videoRequested).toBe(true);
    const button = page.locator('.express-mode-button');
    await expect(button).toBeDisabled();
    releaseVideo();
    await expect(button).toBeEnabled();
    await button.click();
    await expect(page.locator('.h_player-express-start-tag')).toBeVisible();
    expect(errors).toEqual([]);
  } finally {
    releaseVideo();
  }
});

test('express mode remains usable when UI is reconfigured after loading', async({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => { window.Asciidoctor = () => ({ convert: () => '' }); });
  await page.route('**/*', (route) => {
    if (new URL(route.request().url()).origin === 'http://127.0.0.1:8765') return route.continue();
    return route.abort();
  });
  await page.goto('/demo/express-mode.html');
  await expect(page.locator('.express-mode-button')).toBeEnabled();
  await page.locator('.express-mode-button').click();
  await page.locator('video').first().evaluate(async(element) => {
    element.muted = true;
    element.currentTime = 2;
    await element.play();
  });
  await expect.poll(() => page.locator('video').first().evaluate((element) => element.playbackRate)).toBe(3.5);
  await page.evaluate(() => hplayer.reConfigureUI({
    controlPanelElements: ['play_pause', 'express_mode', 'fullscreen']
  }));
  await expect(page.locator('.express-mode-button')).toBeEnabled();
  expect(await page.locator('video').first().evaluate((element) => element.playbackRate)).toBe(1);
  await page.locator('.express-mode-button').click();
  await expect(page.locator('.h_player-express-start-tag')).toBeVisible();
  await expect(page.locator('.h_player-express-start-tag')).toHaveCount(1);
  await expect(page.locator('.h_player-express-end-tag')).toHaveCount(1);
  await expect(page.locator('.h_player-express-speed-label')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('express mode refreshes its markers for a replacement source', async({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => { window.Asciidoctor = () => ({ convert: () => '' }); });
  await page.route('**/*', (route) => {
    if (new URL(route.request().url()).origin === 'http://127.0.0.1:8765') return route.continue();
    return route.abort();
  });
  await page.goto('/demo/express-mode.html');
  await expect(page.locator('.express-mode-button')).toBeEnabled();
  await page.evaluate(() => hplayer.loadAssets_({
    basic: { source: 'assets/demo-alt.mp4' },
    advanced_features: [{
      name: 'express_mode', visible: true,
      data: { begin: '20%', end: '15%', express_speed: 2 }
    }]
  }));
  await expect(page.locator('.express-mode-button')).toBeEnabled();
  await page.locator('.express-mode-button').click();
  const marker = page.locator('.h_player-express-start-tag');
  await expect(marker).toHaveCount(1);
  expect(parseFloat(await marker.evaluate((element) => element.style.left))).toBeCloseTo(19, 1);
  await expect(page.locator('.h_player-express-end-tag')).toHaveCount(1);
  await expect(page.locator('.h_player-express-speed-label')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('share demo opens a keyboard-accessible panel and preserves full share parameters', async({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => {
    window.Asciidoctor = () => ({ convert: () => '' });
    window.openedShares = [];
    window.open = (url) => {
      window.openedShares.push(url);
      return { focus() {} };
    };
  });
  await page.route('**/*', (route) => {
    if (new URL(route.request().url()).origin === 'http://127.0.0.1:8765') return route.continue();
    return route.abort();
  });
  await page.goto('/demo/share-button.html');
  const toggle = page.locator('.share-button');
  const panel = page.locator('.share-container');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(panel).toBeHidden();
  await toggle.focus();
  await page.keyboard.press('Enter');
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(panel).toBeVisible();
  await expect(panel.getByRole('button')).toHaveCount(8);
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(toggle).toBeFocused();
  await page.keyboard.press('Enter');
  const twitter = panel.getByRole('button', { name: 'Share on twitter' });
  await expect(twitter).toHaveAttribute('role', 'button');
  await twitter.focus();
  await page.keyboard.press('Enter');
  await expect.poll(() => page.evaluate(() => window.openedShares.length)).toBe(1);
  const url = new URL(await page.evaluate(() => window.openedShares[0]));
  expect(url.searchParams.get('text')).toContain('hello from hplayer');
  expect(url.searchParams.get('hashtags')).toBe('IT, Telecom');
  await expect(panel).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(toggle).toBeFocused();
  expect(errors).toEqual([]);
});

test('share menu remains usable in a small player', async({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.addInitScript(() => { window.Asciidoctor = () => ({ convert: () => '' }); });
  await page.route('**/*', (route) => {
    if (new URL(route.request().url()).origin === 'http://127.0.0.1:8765') return route.continue();
    return route.abort();
  });
  await page.goto('/demo/share-button.html');
  await page.locator('.share-button').click();
  const panel = page.locator('.share-container');
  await expect(panel).toBeVisible();
  const geometry = await panel.evaluate((element) => {
    const panelRect = element.getBoundingClientRect();
    const playerRect = element.closest('.shaka-video-container').getBoundingClientRect();
    return {
      top: panelRect.top - playerRect.top,
      bottom: panelRect.bottom - playerRect.bottom,
      height: element.clientHeight,
      scrollHeight: element.scrollHeight
    };
  });
  expect(geometry.top).toBeGreaterThanOrEqual(0);
  expect(geometry.bottom).toBeLessThanOrEqual(1);
  expect(geometry.height).toBeGreaterThan(30);
  expect(geometry.scrollHeight).toBeGreaterThanOrEqual(geometry.height);
});

test('share widgets keep configured text intact and remain isolated across players', async({ page }) => {
  await page.addInitScript(() => {
    window.Asciidoctor = () => ({ convert: () => '' });
    window.openedShares = [];
    window.open = (url) => {
      window.openedShares.push(url);
      return { focus() {} };
    };
  });
  await page.route('**/*', (route) => {
    if (new URL(route.request().url()).origin === 'http://127.0.0.1:8765') return route.continue();
    return route.abort();
  });
  await page.goto('/demo/share-button.html');
  await page.evaluate(async() => {
    const host = document.createElement('div');
    host.id = 'second-share-player';
    const video = document.createElement('video');
    host.appendChild(video);
    document.body.appendChild(host);
    window.secondSharePlayer = new HPlayer(video, host, {
      basic: { source: '/video.mp4' },
      advanced_features: [{
        name: 'share', visible: true, data: { medias: [{
          name: 'twitter',
          contents: {
            url: 'https://example.com/watch?a=1&b=2',
            title: 'A "quoted" title <img src=x onerror=alert(1)>',
            hashtags: 'one,two'
          }
        }] }
      }]
    });
    await window.secondSharePlayer.init_();
  });
  const first = page.locator('#video-container');
  const second = page.locator('#second-share-player');
  await first.locator('.share-button').click();
  await expect(first.locator('.share-container')).toBeVisible();
  await expect(second.locator('.share-container')).toBeHidden();
  await second.locator('.share-button').evaluate((button) => button.click());
  const panel = second.locator('.share-container');
  await expect(panel).toBeVisible();
  await expect(panel.locator('img')).toHaveCount(0);
  await panel.getByRole('button', { name: 'Share on twitter' }).evaluate((button) => button.click());
  const url = new URL(await page.evaluate(() => window.openedShares[0]));
  expect(url.searchParams.get('text')).toBe('A "quoted" title <img src=x onerror=alert(1)>:');
  expect(url.searchParams.get('url')).toBe('https://example.com/watch?a=1&b=2');
  expect(url.searchParams.get('hashtags')).toBe('one,two');
  await page.evaluate(() => window.secondSharePlayer.destroy());
  await expect(second.locator('.share-container')).toHaveCount(0);
  await expect(first.locator('.share-container')).toBeVisible();
});

for (const example of [
  { name: 'forward-button', button: '.forward-button', setting: 'forwardSeconds', start: 2, expected: 5, edge: 9, boundary: 10 },
  { name: 'backward-button', button: '.backward-button', setting: 'backwardSeconds', start: 7, expected: 4, edge: 1, boundary: 0 }
]) {
  test(`${example.name} moves the demo video by three seconds and stops at its boundary`, async({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript(() => {
      window.chrome = window.chrome || {};
      window.Asciidoctor = () => ({ convert: () => '' });
    });
    await page.route('**/*', (route) => {
      if (new URL(route.request().url()).origin === 'http://127.0.0.1:8765') return route.continue();
      return route.abort();
    });
    await page.goto(`/demo/${example.name}.html`);
    const video = page.locator('video').first();
    await expect.poll(() => video.evaluate((element) => element.readyState)).toBeGreaterThanOrEqual(2);
    expect(await page.evaluate(() => hplayer.controls_.getVideo() !== hplayer.controls_.getLocalVideo())).toBe(true);
    await expect(page.locator('#experience')).toContainText('3-second');
    await expect(page.locator('#example-code')).toContainText(`${example.setting}: 3`);
    const button = page.locator(example.button);
    await expect(button).toContainText('3');
    await expect(button).toHaveAttribute('aria-label', /3/);
    await video.evaluate((element, time) => { element.pause(); element.currentTime = time; }, example.start);
    await expect.poll(() => video.evaluate((element) => element.currentTime)).toBeCloseTo(example.start, 1);
    await button.focus();
    await page.keyboard.press('Enter');
    await expect.poll(() => video.evaluate((element) => element.currentTime)).toBeCloseTo(example.expected, 1);
    await video.evaluate((element, time) => { element.currentTime = time; }, example.edge);
    await expect.poll(() => video.evaluate((element) => element.currentTime)).toBeCloseTo(example.edge, 1);
    await button.click();
    await expect.poll(() => video.evaluate((element) => element.currentTime)).toBeCloseTo(example.boundary, 1);
    expect(errors).toEqual([]);
  });
}

test('screenshot demo downloads the decoded frame through Shaka Cast proxy', async({ page }) => {
  const errors = [];
  const logged = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error' && !message.text().includes('net::ERR_FAILED')) logged.push(message.text());
  });
  await page.addInitScript(() => {
    window.chrome = window.chrome || {};
    window.Asciidoctor = () => ({ convert: () => '' });
  });
  await page.route('**/*', (route) => {
    if (new URL(route.request().url()).origin === 'http://127.0.0.1:8765') return route.continue();
    return route.abort();
  });
  await page.goto('/demo/screenshot.html');
  await expect.poll(() => page.locator('video').first().evaluate((video) => video.readyState)).toBeGreaterThanOrEqual(2);
  expect(await page.evaluate(() => hplayer.controls_.getVideo() !== hplayer.controls_.getLocalVideo())).toBe(true);
  const button = page.locator('.snapshot-button').first();
  await button.focus();
  const keyboardDownload = page.waitForEvent('download');
  await page.keyboard.press('Enter');
  const first = await keyboardDownload;
  expect(first.suggestedFilename()).toBe('download.png');
  const image = await fs.readFile(await first.path());
  expect(image.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  expect(image.readUInt32BE(16)).toBe(320);
  expect(image.readUInt32BE(20)).toBe(180);
  const colors = await page.evaluate(async(base64) => {
    const picture = new Image();
    picture.src = `data:image/png;base64,${base64}`;
    await picture.decode();
    const canvas = document.createElement('canvas');
    canvas.width = picture.width;
    canvas.height = picture.height;
    const context = canvas.getContext('2d');
    context.drawImage(picture, 0, 0);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    const unique = new Set();
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i + 3] !== 255) return 0;
      unique.add(`${pixels[i]},${pixels[i + 1]},${pixels[i + 2]}`);
    }
    return unique.size;
  }, image.toString('base64'));
  expect(colors).toBeGreaterThan(10);

  await page.evaluate(async() => {
    const host = document.createElement('div');
    host.style.width = '80px';
    const video = document.createElement('video');
    video.crossOrigin = 'use-credentials';
    host.appendChild(video);
    document.body.appendChild(host);
    window.secondSnapshotPlayer = new HPlayer(video, host, {
      basic: { source: '/video.mp4' },
      advanced_features: [{ name: 'snapshot', visible: true }]
    });
    await window.secondSnapshotPlayer.init_();
  });
  await expect.poll(() => page.locator('video').nth(1).evaluate((video) => video.readyState)).toBeGreaterThanOrEqual(2);
  await expect(page.locator('video').nth(1)).toHaveAttribute('crossorigin', 'use-credentials');
  const secondDownload = page.waitForEvent('download');
  await page.locator('.snapshot-button').nth(1).evaluate((element) => element.click());
  const secondImage = await fs.readFile(await (await secondDownload).path());
  expect(secondImage.readUInt32BE(16)).toBe(160);
  expect(secondImage.readUInt32BE(20)).toBe(90);

  const originalDownload = page.waitForEvent('download');
  await button.evaluate((element) => element.click());
  const originalImage = await fs.readFile(await (await originalDownload).path());
  expect(originalImage.readUInt32BE(16)).toBe(320);
  expect(originalImage.readUInt32BE(20)).toBe(180);
  await page.evaluate(() => window.secondSnapshotPlayer.destroy());
  expect(errors).toEqual([]);
  expect(logged).toEqual([]);
});

test('screenshot capture failures are reported without an uncaught error', async({ page }) => {
  const errors = [];
  const logged = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') logged.push(message.text()); });
  await page.addInitScript(() => { window.Asciidoctor = () => ({ convert: () => '' }); });
  await page.route('**/*', (route) => {
    if (new URL(route.request().url()).origin === 'http://127.0.0.1:8765') return route.continue();
    return route.abort();
  });
  await page.goto('/demo/screenshot.html');
  await expect.poll(() => page.locator('video').first().evaluate((video) => video.readyState)).toBeGreaterThanOrEqual(2);
  const event = await page.evaluate(() => {
    const received = [];
    hplayer.controls_.addEventListener(HPlayer.H_PLAYER_ERROR, (error) => received.push({
      message: error.message, name: error.object.name, cause: error.object.message
    }));
    const original = HTMLCanvasElement.prototype.toDataURL;
    const castProxy = hplayer.controls_.getCastProxy();
    const isCasting = castProxy.isCasting;
    castProxy.isCasting = () => true;
    document.querySelector('.snapshot-button').click();
    castProxy.isCasting = isCasting;
    const isRemotePlayback = hplayer.player_.isRemotePlayback;
    hplayer.player_.isRemotePlayback = () => true;
    document.querySelector('.snapshot-button').click();
    hplayer.player_.isRemotePlayback = isRemotePlayback;
    const video = document.querySelector('video');
    Object.defineProperty(video, 'readyState', { configurable: true, value: 0 });
    document.querySelector('.snapshot-button').click();
    delete video.readyState;
    HTMLCanvasElement.prototype.toDataURL = () => { throw new DOMException('Canvas is tainted', 'SecurityError'); };
    try {
      document.querySelector('.snapshot-button').click();
    } finally {
      HTMLCanvasElement.prototype.toDataURL = original;
    }
    return received;
  });
  expect(event).toEqual([
    { message: 'Unable to capture video screenshot.', name: 'Error', cause: 'Screenshots are unavailable during remote playback.' },
    { message: 'Unable to capture video screenshot.', name: 'Error', cause: 'Screenshots are unavailable during remote playback.' },
    { message: 'Unable to capture video screenshot.', name: 'Error', cause: 'A decoded video frame is required to capture a screenshot.' },
    { message: 'Unable to capture video screenshot.', name: 'SecurityError', cause: 'Canvas is tainted' }
  ]);
  expect(logged.some((message) => message.includes('Unable to capture video screenshot'))).toBe(true);
  expect(errors).toEqual([]);
});

test('tags demo renders colored markers and refreshes without duplicates', async({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => { window.Asciidoctor = () => ({ convert: () => '' }); });
  await page.route('**/*', (route) => {
    if (new URL(route.request().url()).origin === 'http://127.0.0.1:8765') return route.continue();
    return route.abort();
  });
  await page.goto('/demo/tags.html');
  const marker = page.locator('.h_player-tag-marker');
  await expect(marker).toHaveCount(1);
  await expect(marker).toHaveAttribute('aria-label', 'Example tag');
  await expect(marker).toHaveCSS('background-color', 'rgb(255, 0, 0)');
  await page.evaluate(() => hplayer.loadAssets_({
    basic: { source: 'assets/demo-alt.mp4' },
    advanced_features: [{ name: 'tags', visible: true, data: { tagWebVtt: 'assets/tags.vtt' } }]
  }));
  await expect(marker).toHaveCount(1);
  await expect(marker).toHaveAttribute('aria-label', 'Example tag');
  expect(errors).toEqual([]);
});

test('tags support plain text, nested styles, and cues extending past the video', async({ page }) => {
  await page.addInitScript(() => { window.Asciidoctor = () => ({ convert: () => '' }); });
  await page.route('**/assets/tags.vtt', (route) => route.fulfill({
    contentType: 'text/vtt',
    body: 'WEBVTT\n\n00:00:02.000 --> 00:00:04.000\nPlain tag\n\n00:00:05.000 --> 00:00:12.000\n<c.red><b>Nested tag</b></c>\n'
  }));
  await page.goto('/demo/tags.html');
  const markers = page.locator('.h_player-tag-marker');
  await expect(markers).toHaveCount(2);
  await expect(markers.nth(0)).toHaveAttribute('aria-label', 'Plain tag');
  await expect(markers.nth(0)).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await expect(markers.nth(1)).toHaveAttribute('aria-label', 'Nested tag');
  await expect(markers.nth(1)).toHaveCSS('background-color', 'rgb(255, 0, 0)');
});

test('tags report VTT load errors without unhandled rejections', async({ page }) => {
  const errors = [];
  const logged = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') logged.push(message.text()); });
  await page.addInitScript(() => { window.Asciidoctor = () => ({ convert: () => '' }); });
  await page.route('**/assets/tags.vtt', (route) => route.fulfill({ status: 404, body: 'not found' }));
  await page.goto('/demo/tags.html');
  await expect.poll(() => logged.some((message) => message.includes('Unable to load timeline tags')), { timeout: 15000 }).toBe(true);
  await expect(page.locator('.h_player-tag-marker')).toHaveCount(0);
  expect(errors).toEqual([]);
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
