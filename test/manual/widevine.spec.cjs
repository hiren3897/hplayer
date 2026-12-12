const { test, expect } = require('@playwright/test');

const manifest = 'https://storage.googleapis.com/shaka-demo-assets/sintel-widevine/dash.mpd';
const licenseBase = 'https://cwip-shaka-proxy.appspot.com';

test.beforeEach(async({ page }) => {
  await page.goto('playground.html', { waitUntil: 'domcontentloaded' });
});

test.afterEach(async({ page }) => {
  await page.evaluate(async() => {
    if (window.widevineTest) {
      await window.widevineTest.player.destroy();
      window.widevineTest.host.remove();
    }
  });
});

async function createPlayer(page, endpoint, useHeader) {
  await page.evaluate(async({ manifest, endpoint, useHeader }) => {
    const host = document.createElement('div');
    const video = document.createElement('video');
    video.muted = true;
    host.appendChild(video);
    document.body.appendChild(host);
    const drm = {
      servers: { 'com.widevine.alpha': endpoint },
      retryParameters: { maxAttempts: 1 }
    };
    if (useHeader) {
      drm.advanced = {
        'com.widevine.alpha': { headers: { 'CWIP-Auth-Header': 'VGhpc0lzQVRlc3QK' } }
      };
    }
    const player = new HPlayer(video, host, {
      basic: { source: manifest },
      player_configurations: { drm }
    });
    window.widevineTest = { player, host, video, errors: [] };
    player.controls_.addEventListener(HPlayer.H_PLAYER_ERROR, (event) => {
      window.widevineTest.errors.push({ code: event.code, message: event.message });
    });
    await player.init_();
  }, { manifest, endpoint, useHeader });
}

for (const [name, path, useHeader] of [
  ['unauthenticated', '/no_auth', false],
  ['header-authenticated', '/header_auth', true]
]) {
  test(`plays encrypted video with ${name} Widevine license`, async({ page }) => {
    const responses = [];
    const pageErrors = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));
    page.on('response', (response) => {
      if (response.url() === licenseBase + path && response.request().method() === 'POST') {
        responses.push(response.status());
      }
    });
    await createPlayer(page, licenseBase + path, useHeader);
    const start = await page.evaluate(async() => {
      const { video } = window.widevineTest;
      if (video.readyState < 1) {
        await new Promise((resolve) => video.addEventListener('loadedmetadata', resolve, { once: true }));
      }
      const seeked = new Promise((resolve) => video.addEventListener('seeked', resolve, { once: true }));
      video.currentTime = 20;
      await seeked;
      await video.play();
      return {
        time: video.currentTime,
        frames: video.getVideoPlaybackQuality().totalVideoFrames
      };
    });
    expect(start.time).toBeGreaterThanOrEqual(19);
    await expect.poll(() => page.evaluate(() => window.widevineTest.video.currentTime),
      { timeout: 15000 }).toBeGreaterThan(start.time + 2);
    const result = await page.evaluate(() => ({
      keySystem: window.widevineTest.player.player_.keySystem(),
      frames: window.widevineTest.video.getVideoPlaybackQuality().totalVideoFrames,
      errors: window.widevineTest.errors
    }));
    expect(result.keySystem).toBe('com.widevine.alpha');
    expect(result.frames).toBeGreaterThan(start.frames);
    expect(result.errors).toEqual([]);
    expect(responses).toContain(200);
    expect(pageErrors).toEqual([]);
  });
}

test('reports a rejected license without the required header', async({ page }) => {
  const responses = [];
  page.on('response', (response) => {
    if (response.url() === licenseBase + '/header_auth' && response.request().method() === 'POST') {
      responses.push(response.status());
    }
  });
  await createPlayer(page, licenseBase + '/header_auth', false);
  await page.evaluate(() => {
    const { video } = window.widevineTest;
    video.play().catch((error) => { window.widevineTest.playError = error.message; });
  });
  await expect.poll(() => page.evaluate(() => window.widevineTest.errors.map((error) => error.code)),
    { timeout: 20000 }).toContain(6007);
  expect(responses).toContain(401);
});
