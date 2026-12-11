const { test, expect } = require('@playwright/test');

const keyId = '000102030405060708090a0b0c0d0e0f';
const key = '00112233445566778899aabbccddeeff';

test.beforeEach(async({ page }) => {
  await page.goto('/');
});

test('decrypts and plays locally encrypted DASH with Clear Key', async({ page }) => {
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.evaluate(async({ keyId, key }) => {
    const host = document.createElement('div');
    const video = document.createElement('video');
    video.muted = true;
    host.appendChild(video);
    document.body.appendChild(host);
    const player = new HPlayer(video, host, {
      basic: { source: '/encrypted-dash/manifest.mpd' },
      player_configurations: { drm: { clearKeys: { [keyId]: key } } }
    });
    window.clearKeyTest = { player, video, host, errors: [] };
    player.controls_.addEventListener(HPlayer.H_PLAYER_ERROR, (event) => {
      window.clearKeyTest.errors.push({ code: event.code, message: event.message });
    });
    await player.init_();
    await video.play();
  }, { keyId, key });
  try {
    await expect.poll(() => page.evaluate(() => window.clearKeyTest.video.currentTime)).toBeGreaterThan(1);
    const result = await page.evaluate(() => ({
      keySystem: window.clearKeyTest.player.player_.keySystem(),
      frames: window.clearKeyTest.video.getVideoPlaybackQuality().totalVideoFrames,
      errors: window.clearKeyTest.errors
    }));
    expect(result.keySystem).toBe('org.w3.clearkey');
    expect(result.frames).toBeGreaterThan(0);
    expect(result.errors).toEqual([]);
    expect(pageErrors).toEqual([]);
  } finally {
    await page.evaluate(async() => {
      await window.clearKeyTest.player.destroy();
      window.clearKeyTest.host.remove();
    });
  }
});

test('does not decrypt the fixture when the key ID is missing', async({ page }) => {
  await page.evaluate(async({ key }) => {
    const host = document.createElement('div');
    const video = document.createElement('video');
    video.muted = true;
    host.appendChild(video);
    document.body.appendChild(host);
    const player = new HPlayer(video, host, {
      basic: { source: '/encrypted-dash/manifest.mpd' },
      player_configurations: {
        drm: { clearKeys: { '11111111111111111111111111111111': key } }
      }
    });
    window.clearKeyTest = { player, video, host, errors: [], playError: null };
    player.controls_.addEventListener(HPlayer.H_PLAYER_ERROR, (event) => {
      window.clearKeyTest.errors.push({ code: event.code, message: event.message });
    });
    await player.init_();
    video.play().catch((error) => { window.clearKeyTest.playError = error.name; });
  }, { key });
  try {
    await expect.poll(() => page.evaluate(() => window.clearKeyTest.errors.map((error) => error.code)),
      { timeout: 15000 }).toContain(4012);
    const result = await page.evaluate(() => ({
      keySystem: window.clearKeyTest.player.player_.keySystem(),
      frames: window.clearKeyTest.video.getVideoPlaybackQuality().totalVideoFrames
    }));
    expect(result.keySystem).toBe('org.w3.clearkey');
    expect(result.frames).toBe(0);
  } finally {
    await page.evaluate(async() => {
      await window.clearKeyTest.player.destroy();
      window.clearKeyTest.host.remove();
    });
  }
});
