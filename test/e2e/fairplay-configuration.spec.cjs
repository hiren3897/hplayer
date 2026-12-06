const { test, expect } = require('@playwright/test');

test.use({
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
});

test('legacy FairPlay setup preserves Shaka DRM configuration', async({ page }) => {
  await page.route('https://example.test/cert', (route) => route.fulfill({
    status: 200, contentType: 'application/octet-stream',
    headers: { 'Access-Control-Allow-Origin': '*' }, body: Buffer.from([1, 2, 3])
  }));
  await page.goto('/');
  const result = await page.evaluate(async() => {
    const container = document.createElement('div');
    const video = document.createElement('video');
    container.append(video);
    document.body.append(container);
    const player = new HPlayer(video, container, {
      basic: { source: '/video.mp4' },
      player_configurations: {
        drm: {
          servers: { 'com.widevine.alpha': 'https://example.test/widevine' },
          advanced: { 'com.widevine.alpha': { videoRobustness: ['SW_SECURE_CRYPTO'] } }
        }
      }
    });
    await player.init_();
    await player.loadAssets_({
      basic: { source: '/video.mp4', drm_licence: 'https://example.test/fairplay', serverCertificate: 'https://example.test/cert' }
    });
    const drm = player.player_.getConfiguration().drm;
    const output = {
      servers: drm.servers,
      widevineRobustness: drm.advanced['com.widevine.alpha'].videoRobustness,
      certificate: Array.from(drm.advanced['com.apple.fps.1_0'].serverCertificate),
      fairplayRobustness: drm.advanced['com.apple.fps.1_0'].videoRobustness
    };
    await player.destroy();
    return output;
  });
  expect(result.servers).toMatchObject({
    'com.widevine.alpha': 'https://example.test/widevine',
    'com.apple.fps.1_0': 'https://example.test/fairplay'
  });
  expect(result.widevineRobustness).toEqual(['SW_SECURE_CRYPTO']);
  expect(result.certificate).toEqual([1, 2, 3]);
  expect(result.fairplayRobustness).toEqual([]);
});
