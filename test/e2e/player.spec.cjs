const { test, expect } = require('@playwright/test');

test.beforeEach(async({ page }) => {
  await page.route('**/*', (route) => {
    if (new URL(route.request().url()).origin === 'http://127.0.0.1:8765') return route.continue();
    return route.abort();
  });
  await page.goto('/');
});

test('subtitle track registration reports failures and continues with remaining tracks', async({ page }) => {
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  const result = await page.evaluate(async() => {
    const host = document.createElement('div');
    const video = document.createElement('video');
    host.appendChild(video);
    document.body.appendChild(host);
    const player = new HPlayer(video, host, {
      basic: { source: '/video.mp4' },
      advanced_features: [{ name: 'subtitles', visible: true, data: [
        { url: '/missing.vtt', language: 'en', mimeType: 'text/vtt' },
        { url: '/captions.vtt', language: 'fr', mimeType: 'text/vtt' }
      ] }]
    });
    const registered = [];
    const received = [];
    let finishRegistration;
    const registrationDone = new Promise((resolve) => { finishRegistration = resolve; });
    player.controls_.addEventListener(HPlayer.H_PLAYER_ERROR, (event) => {
      received.push({ message: event.message, cause: event.object?.message });
    });
    player.player_.addTextTrackAsync = async(url) => {
      registered.push(url);
      if (url === '/missing.vtt') throw new Error('registration failed');
      finishRegistration();
    };
    try {
      await player.init_();
      await registrationDone;
      return { registered, received };
    } finally {
      await player.destroy();
      host.remove();
    }
  });
  expect(result.registered).toEqual(['/missing.vtt', '/captions.vtt']);
  expect(result.received).toEqual([{ message: 'Unable to load subtitle track.', cause: 'registration failed' }]);
  expect(pageErrors).toEqual([]);
});

test('destroying a player stops pending subtitle registration without stale errors', async({ page }) => {
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  const result = await page.evaluate(async() => {
    const host = document.createElement('div');
    const video = document.createElement('video');
    host.appendChild(video);
    document.body.appendChild(host);
    const player = new HPlayer(video, host, {
      basic: { source: '/video.mp4' },
      advanced_features: [{ name: 'subtitles', visible: true, data: [
        { url: '/first.vtt', language: 'en', mimeType: 'text/vtt' },
        { url: '/second.vtt', language: 'fr', mimeType: 'text/vtt' }
      ] }]
    });
    const registered = [];
    const errors = [];
    let start;
    let rejectRegistration;
    const started = new Promise((resolve) => { start = resolve; });
    const pending = new Promise((resolve, reject) => { rejectRegistration = reject; });
    player.controls_.addEventListener(HPlayer.H_PLAYER_ERROR, (event) => errors.push(event.message));
    player.player_.addTextTrackAsync = (url) => {
      registered.push(url);
      start();
      return pending;
    };
    await player.init_();
    await started;
    await player.destroy();
    rejectRegistration(new Error('registration interrupted'));
    await new Promise((resolve) => setTimeout(resolve, 0));
    host.remove();
    return { registered, errors };
  });
  expect(result.registered).toEqual(['/first.vtt']);
  expect(result.errors).toEqual([]);
  expect(pageErrors).toEqual([]);
});

for (const outcome of ['resolves', 'rejects']) {
test(`switching sources ignores an old subtitle registration that ${outcome}`, async({ page }) => {
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  const result = await page.evaluate(async(outcome) => {
    const host = document.createElement('div');
    const video = document.createElement('video');
    host.appendChild(video);
    document.body.appendChild(host);
    const subtitles = (urls) => [{ name: 'subtitles', visible: true, data: urls.map((url) => ({
      url, language: 'en', mimeType: 'text/vtt'
    })) }];
    const player = new HPlayer(video, host, {
      basic: { source: '/video.mp4' },
      advanced_features: subtitles(['/old-first.vtt', '/old-second.vtt'])
    });
    const registered = [];
    const errors = [];
    let start;
    let finishNewTrack;
    let resolveOldTrack;
    let rejectOldTrack;
    const started = new Promise((resolve) => { start = resolve; });
    const newTrackRegistered = new Promise((resolve) => { finishNewTrack = resolve; });
    const oldTrack = new Promise((resolve, reject) => { resolveOldTrack = resolve; rejectOldTrack = reject; });
    player.controls_.addEventListener(HPlayer.H_PLAYER_ERROR, (event) => errors.push(event.message));
    player.player_.addTextTrackAsync = (url) => {
      registered.push(url);
      if (url === '/old-first.vtt') {
        start();
        return oldTrack;
      }
      finishNewTrack();
      return Promise.resolve();
    };
    try {
      await player.init_();
      await started;
      await player.loadAssets_({
        basic: { source: '/video.mp4?new' },
        advanced_features: subtitles(['/new.vtt'])
      });
      await newTrackRegistered;
      if (outcome === 'rejects') rejectOldTrack(new Error('old registration interrupted'));
      else resolveOldTrack();
      await new Promise((resolve) => setTimeout(resolve, 0));
      return { registered, errors };
    } finally {
      await player.destroy();
      host.remove();
    }
  }, outcome);
  expect(result.registered).toEqual(['/old-first.vtt', '/new.vtt']);
  expect(result.errors).toEqual([]);
  expect(pageErrors).toEqual([]);
});
}

test('loads and plays a local video, then destroys the player', async({ page }) => {
  const result = await page.evaluate(async() => {
    const host = document.createElement('div');
    const video = document.createElement('video');
    video.muted = true;
    host.appendChild(video);
    document.body.appendChild(host);
    const player = new HPlayer(video, host, { basic: { source: '/video.mp4' } });
    const events = [];
    player.controls_.addEventListener(HPlayer.ASSET_LOADED, (event) => events.push(event.asset.source));
    try {
      await player.init_();
      await video.play();
      await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error('Video playback did not advance')), 5000);
        video.addEventListener('timeupdate', () => {
          if (video.currentTime > 0.1) {
            clearTimeout(timeout);
            resolve();
          }
        });
      });
      return { events, paused: video.paused, duration: video.duration, currentTime: video.currentTime };
    } finally {
      await player.destroy();
      host.remove();
    }
  });
  expect(result.events).toEqual(['/video.mp4']);
  expect(result.paused).toBe(false);
  expect(result.duration).toBeGreaterThan(0);
  expect(result.currentTime).toBeGreaterThan(0.1);
});

test('packaged UMD entry exports a usable player to CommonJS consumers', async({ page }) => {
  const result = await page.evaluate(async() => {
    const source = await (await fetch('/HPlayer.bundle.js')).text();
    const module = { exports: {} };
    new Function('module', 'exports', source)(module, module.exports);
    const host = document.createElement('div');
    const video = document.createElement('video');
    host.appendChild(video);
    document.body.appendChild(host);
    const player = new module.exports(video, host, { basic: { source: '/video.mp4' } });
    try {
      await player.init_();
      return { exportedType: typeof module.exports, duration: video.duration };
    } finally {
      await player.destroy();
      host.remove();
    }
  });
  expect(result.exportedType).toBe('function');
  expect(result.duration).toBeGreaterThan(0);
});

test('metadata updates can target one player while legacy events still broadcast', async({ page }) => {
  const result = await page.evaluate(async() => {
    const hosts = [document.createElement('div'), document.createElement('div')];
    const players = hosts.map((host) => {
      const video = document.createElement('video');
      host.appendChild(video);
      document.body.appendChild(host);
      return new HPlayer(video, host, { basic: { source: '/video.mp4' } });
    });
    const received = [];
    const listener = (event) => received.push({
      player: players.indexOf(event.player),
      name: event.videoMetaData.name
    });
    document.addEventListener(HPlayer.METADATA_LOADED, listener);
    try {
      const state = () => players.map((player) => player.videoMetadata_.name || null);
      players[0].setVideoMetaData({ name: 'direct' });
      const afterDirect = state();
      const targeted = new Event(HPlayer.LOAD_METADATA);
      targeted.player = players[1];
      targeted.videoMetaData = { name: 'targeted' };
      document.dispatchEvent(targeted);
      const afterTargeted = state();
      const missingTarget = new Event(HPlayer.LOAD_METADATA);
      missingTarget.player = null;
      missingTarget.videoMetaData = { name: 'invalid target' };
      document.dispatchEvent(missingTarget);
      const broadcast = new Event(HPlayer.LOAD_METADATA);
      broadcast.videoMetaData = { name: 'broadcast' };
      document.dispatchEvent(broadcast);
      return { received, afterDirect, afterTargeted, afterBroadcast: state() };
    } finally {
      document.removeEventListener(HPlayer.METADATA_LOADED, listener);
      await Promise.all(players.map((player) => player.destroy()));
      hosts.forEach((host) => host.remove());
    }
  });
  expect(result.afterDirect).toEqual(['direct', null]);
  expect(result.afterTargeted).toEqual(['direct', 'targeted']);
  expect(result.afterBroadcast).toEqual(['broadcast', 'broadcast']);
  expect(result.received).toEqual([
    { player: 0, name: 'direct' },
    { player: 1, name: 'targeted' },
    { player: 0, name: 'broadcast' },
    { player: 1, name: 'broadcast' }
  ]);
});

test('channel labels and sources are rendered as data in both layouts', async({ page }) => {
  const result = await page.evaluate(async() => {
    const name = 'Channel "A" <img src=x onerror=alert(1)>';
    const source = '/video.mp4?label=a&other=b';
    const players = [];
    try {
      for (const ui of ['list', 'circle']) {
        const host = document.createElement('div');
        const video = document.createElement('video');
        host.appendChild(video);
        document.body.appendChild(host);
        const player = new HPlayer(video, host, {
          basic: { source: '/video.mp4' },
          advanced_features: [{
            name: 'switch_channels', visible: true,
            data: { ui, channels: [{ name, source, logo: '/image.png' }] }
          }]
        });
        players.push({ player, host });
        await player.init_();
      }
      return players.map(({ host }) => {
        const channel = host.querySelector('[data-channel-id]');
        return {
          name: channel.getAttribute('data-channel-id'),
          title: channel.getAttribute('title'),
          source: channel.getAttribute('data-source'),
          htmlImages: channel.querySelectorAll('img').length
        };
      });
    } finally {
      await Promise.all(players.map(({ player }) => player.destroy()));
      players.forEach(({ host }) => host.remove());
    }
  });
  expect(result).toEqual(Array(2).fill({
    name: 'Channel "A" <img src=x onerror=alert(1)>',
    title: 'Channel "A" <img src=x onerror=alert(1)>',
    source: '/video.mp4?label=a&other=b',
    htmlImages: 0
  }));
});

test('loads and plays a local DASH manifest and segments', async({ page }) => {
  const requests = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.pathname.startsWith('/dash/')) requests.push(url.pathname);
  });
  const result = await page.evaluate(async() => {
    const host = document.createElement('div');
    const video = document.createElement('video');
    video.muted = true;
    host.appendChild(video);
    document.body.appendChild(host);
    const player = new HPlayer(video, host, { basic: { source: '/dash/manifest.mpd' } });
    const events = [];
    player.controls_.addEventListener(HPlayer.ASSET_LOADED, (event) => events.push(event.asset.source));
    try {
      await player.init_();
      await video.play();
      await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error('DASH playback did not advance')), 5000);
        video.addEventListener('timeupdate', () => {
          if (video.currentTime > 0.1) {
            clearTimeout(timeout);
            resolve();
          }
        });
      });
      return { events, currentTime: video.currentTime, duration: video.duration };
    } finally {
      await player.destroy();
      host.remove();
    }
  });
  expect(result.events).toEqual(['/dash/manifest.mpd']);
  expect(result.duration).toBeGreaterThan(0);
  expect(result.currentTime).toBeGreaterThan(0.1);
  expect(requests).toContain('/dash/manifest.mpd');
  expect(requests.some((url) => url.endsWith('.m4s'))).toBe(true);
});

for (const [name, source, live] of [
  ['HLS VOD', '/hls/vod.m3u8', false],
  ['simulated sliding HLS live', '/hls/live.m3u8', true]
]) {
  test(`loads and plays ${name}`, async({ page }) => {
    const requests = [];
    const sequences = [];
    page.on('request', (request) => {
      const url = new URL(request.url());
      if (url.pathname.startsWith('/hls/')) requests.push(url.pathname);
    });
    page.on('response', async(response) => {
      if (new URL(response.url()).pathname === '/hls/live.m3u8') {
        const match = (await response.text()).match(/#EXT-X-MEDIA-SEQUENCE:(\d+)/);
        if (match) sequences.push(Number(match[1]));
      }
    });
    const result = await page.evaluate(async({ source, live }) => {
      const host = document.createElement('div');
      const video = document.createElement('video');
      video.muted = true;
      host.appendChild(video);
      document.body.appendChild(host);
      const player = new HPlayer(video, host, { basic: { source } });
      const events = [];
      player.controls_.addEventListener(HPlayer.ASSET_LOADED, (event) => events.push(event.asset.source));
      try {
        await player.init_();
        await video.play();
        await new Promise((resolve, reject) => {
          const timeout = setTimeout(() => reject(new Error('HLS playback did not advance')), 8000);
          video.addEventListener('timeupdate', () => {
            if (video.currentTime > 0.1) {
              clearTimeout(timeout);
              resolve();
            }
          });
        });
        if (live) await new Promise((resolve) => setTimeout(resolve, 3000));
        return { events, isLive: player.player_.isLive(), currentTime: video.currentTime };
      } finally {
        await player.destroy();
        host.remove();
      }
    }, { source, live });
    expect(result.events).toEqual([source]);
    expect(result.isLive).toBe(live);
    expect(result.currentTime).toBeGreaterThan(0.1);
    expect(requests).toContain(source);
    expect(requests.some((url) => url.endsWith('.ts'))).toBe(true);
    if (live) {
      expect(sequences.length).toBeGreaterThanOrEqual(2);
      expect(sequences[0]).toBe(0);
      expect(sequences.some((sequence) => sequence > sequences[0])).toBe(true);
    }
  });
}

for (const [name, selector] of [
  ['small_live_button', '.player-live-button'],
  ['big_live_button', '.big-player-live-button']
]) {
  test(`${name} preserves the rate on updates and cancels trick play when going live`, async({ page }) => {
    const result = await page.evaluate(async({ name, selector }) => {
      const host = document.createElement('div');
      const video = document.createElement('video');
      video.muted = true;
      host.appendChild(video);
      document.body.appendChild(host);
      const player = new HPlayer(video, host, {
        basic: { source: '/hls/live.m3u8' },
        advanced_features: [{ name, visible: true }]
      });
      try {
        await player.init_();
        await video.play();
        player.player_.trickPlay(1.1, false);
        const before = video.playbackRate;
        player.controls_.dispatchEvent(new Event('timeandseekrangeupdated'));
        const after = video.playbackRate;
        const originalSeekRange = player.player_.seekRange;
        const originalGoToLive = player.player_.goToLive;
        let goLiveCalls = 0;
        player.player_.seekRange = () => ({ start: 0, end: video.currentTime + 10 });
        player.player_.goToLive = () => { goLiveCalls++; };
        video.dispatchEvent(new Event('timeupdate'));
        const button = host.querySelector(selector);
        const disabled = button.disabled;
        button.click();
        const clickedRate = player.player_.getPlaybackRate();
        player.player_.seekRange = originalSeekRange;
        player.player_.goToLive = originalGoToLive;
        return { before, after, disabled, clickedRate, goLiveCalls, isLive: player.player_.isLive() };
      } finally {
        await player.destroy();
        host.remove();
      }
    }, { name, selector });
    expect(result).toEqual({ before: 1.1, after: 1.1, disabled: false, clickedRate: 1, goLiveCalls: 1, isLive: true });
  });
}

test('reports a failed source without reporting it as loaded', async({ page }) => {
  const result = await page.evaluate(async() => {
    const host = document.createElement('div');
    const video = document.createElement('video');
    host.appendChild(video);
    document.body.appendChild(host);
    const player = new HPlayer(video, host, { basic: { source: '/video.mp4' } });
    const events = [];
    player.controls_.addEventListener(HPlayer.ASSET_LOADED, (event) => events.push({ type: event.type, source: event.asset.source }));
    player.controls_.addEventListener(HPlayer.H_PLAYER_ERROR, (event) => events.push({ type: event.type, code: event.code }));
    try {
      await player.init_();
      await player.loadSource_({ source: '/missing.mp4' });
      return events;
    } finally {
      await player.destroy();
      host.remove();
    }
  });
  expect(result.filter((event) => event.source === '/missing.mp4')).toHaveLength(0);
  expect(result.some((event) => event.type === 'h_player_player_error')).toBe(true);
});

test('configuration changes requested during initialization are applied in order', async({ page }) => {
  const result = await page.evaluate(async() => {
    const host = document.createElement('div');
    const video = document.createElement('video');
    host.appendChild(video);
    document.body.appendChild(host);
    const player = new HPlayer(video, host, { basic: { source: '/video.mp4?initial' } });
    const events = [];
    player.controls_.addEventListener(HPlayer.ASSET_LOADED, (event) => events.push(event.asset.source));
    const configure = player.configureUI_.bind(player);
    let resume;
    const wait = new Promise((resolve) => { resume = resolve; });
    player.configureUI_ = async() => { await wait; return configure(); };
    try {
      const initialization = player.init_();
      const first = player.loadAssets_({ basic: { source: '/video.mp4?first' } });
      const second = player.loadAssets_({ basic: { source: '/video.mp4?second' } });
      resume();
      await Promise.all([initialization, first, second]);
      return { events, source: player.options_.basic.source };
    } finally {
      await player.destroy();
      host.remove();
    }
  });
  expect(result.events).toEqual(['/video.mp4?initial', '/video.mp4?first', '/video.mp4?second']);
  expect(result.source).toBe('/video.mp4?second');
});

test('playlist and redirect treat configured titles and thumbnails as data, not HTML', async({ page }) => {
  const result = await page.evaluate(async() => {
    const players = [];
    const hosts = [];
    const text = '<img src=x onerror=alert(1)>';
    const thumbnail = 'x")><img src=x onerror=alert(1)>';
    try {
      for (const feature of [
        {
          name: 'playlist', visible: true,
          data: {
            withPlaylist: true, withNextVideoPopup: true, loop: true, auto_second: 5,
            videos: [0, 1].map(() => ({ title: text, description: text, source: '/video.mp4', thumbnail, thumbnailOnHover: '' }))
          }
        },
        { name: 'redirect', visible: true, data: { title: text, url: '/next', thumbnail, auto_second: 5 } }
      ]) {
        const host = document.createElement('div');
        const video = document.createElement('video');
        host.appendChild(video);
        document.body.appendChild(host);
        hosts.push(host);
        const player = new HPlayer(video, host, { basic: { source: '/video.mp4' }, advanced_features: [feature] });
        players.push(player);
        await player.init_();
      }
      return {
        playlistTitle: hosts[0].querySelector('.playlist-video-title').firstChild.textContent,
        playlistDescription: hosts[0].querySelector('.playlist-video-desc').textContent,
        popupTitles: hosts.map((host) => host.querySelector('.redirect-video-card-title').textContent),
        injectedImages: hosts.map((host) => host.querySelectorAll('.playlist-dialog-container img, .redirect-container img').length)
      };
    } finally {
      for (const player of players) await player.destroy();
      for (const host of hosts) host.remove();
    }
  });
  const text = '<img src=x onerror=alert(1)>';
  expect(result.playlistTitle).toBe(text);
  expect(result.playlistDescription).toBe(text);
  expect(result.popupTitles).toEqual([text, text]);
  expect(result.injectedImages).toEqual([0, 0]);
});

test('popup lists render text safely and refresh only the owning player', async({ page }) => {
  const result = await page.evaluate(async() => {
    const players = [];
    const hosts = [];
    const text = '<img src=x onerror=alert(1)>';
    try {
      for (const name of ['First', 'Second']) {
        const host = document.createElement('div');
        const video = document.createElement('video');
        host.appendChild(video);
        document.body.appendChild(host);
        hosts.push(host);
        const player = new HPlayer(video, host, {
          basic: { source: '/video.mp4' },
          advanced_features: [{
            name: 'popup_list', visible: true,
            data: { popup_title: text, popup_desc: text,
              list: [{ title: name, description: text, avatar_url: '' }] }
          }]
        });
        players.push(player);
        await player.init_();
      }
      const popup = (index) => hosts[index].querySelector('.popup-list-container');
      const initial = {
        title: popup(0).querySelector('h2').textContent,
        description: popup(0).querySelector('.popup-list--desc').textContent,
        rowDescription: popup(0).querySelector('.popup-list-avatar--desc').textContent,
        images: popup(0).querySelectorAll('img').length
      };
      players[0].refreshPopupList([{ title: text, description: text, avatar_url: '' }]);
      let invalidError;
      try { players[0].refreshPopupList([null]); } catch (error) { invalidError = error.message; }
      return {
        initial, invalidError,
        titles: hosts.map((host) => host.querySelector('.popup-list--row h3').textContent),
        counts: hosts.map((host) => host.querySelectorAll('.popup-list--row img').length)
      };
    } finally {
      for (const player of players) await player.destroy();
      for (const host of hosts) host.remove();
    }
  });
  const text = '<img src=x onerror=alert(1)>';
  expect(result.initial).toEqual({ title: text, description: text, rowDescription: text, images: 1 });
  expect(result.titles).toEqual([text, 'Second']);
  expect(result.counts).toEqual([1, 1]);
  expect(result.invalidError).toContain('array of objects');
});

test('popup lists are keyboard accessible and fit small embedded players', async({ page }) => {
  await page.evaluate(async() => {
    window.testPlayers = [];
    for (const [index, width, height] of [[0, 240, 135], [1, 320, 180]]) {
      const host = document.createElement('div');
      host.id = `popup-player-${index}`;
      host.style.cssText = `width:${width}px;height:${height}px`;
      const video = document.createElement('video');
      host.appendChild(video);
      document.body.appendChild(host);
      const list = Array.from({ length: 10 }, (_, i) => ({ title: `Entry ${i}`, description: '', avatar_url: '' }));
      const player = new HPlayer(video, host, {
        basic: { source: '/video.mp4' },
        advanced_features: [{ name: 'popup_list', visible: true, data: { popup_title: 'List', popup_desc: '', list } }]
      });
      window.testPlayers.push(player);
      await player.init_();
    }
  });
  try {
    for (const index of [0, 1]) {
      const host = page.locator(`#popup-player-${index}`);
      const toggle = host.locator('.player-popup-list-button');
      const panel = host.locator('.popup-list-container');
      const close = panel.getByRole('button', { name: 'Close popup list' });
      await expect(panel).toBeHidden();
      await expect(panel.getByRole('button')).toHaveCount(0);
      await toggle.focus();
      await page.keyboard.press('Enter');
      await expect(panel).toBeVisible();
      await expect(toggle).toHaveAttribute('aria-expanded', 'true');
      await expect(close).toBeFocused();
      const geometry = await panel.evaluate((element) => {
        const panel = element.getBoundingClientRect();
        const host = element.closest('.shaka-video-container').getBoundingClientRect();
        const close = element.querySelector('.popup-list--close-button').getBoundingClientRect();
        return { left: panel.left - host.left, right: host.right - panel.right,
          top: panel.top - host.top, bottom: host.bottom - panel.bottom,
          closeWidth: close.width, closeHeight: close.height,
          scrollHeight: element.scrollHeight, clientHeight: element.clientHeight };
      });
      expect(Math.min(geometry.left, geometry.right, geometry.top, geometry.bottom)).toBeGreaterThanOrEqual(0);
      expect(geometry.closeWidth).toBeGreaterThanOrEqual(44);
      expect(geometry.closeHeight).toBeGreaterThanOrEqual(44);
      expect(geometry.scrollHeight).toBeGreaterThan(geometry.clientHeight);
      await page.keyboard.press('Escape');
      await expect(panel).toBeHidden();
      await expect(toggle).toBeFocused();
      await expect(toggle).toHaveAttribute('aria-expanded', 'false');
      await expect(page.locator(`#popup-player-${1 - index} .popup-list-container`)).toBeHidden();
      await toggle.click();
      await expect(panel).toBeVisible();
      await close.click();
      await expect(panel).toBeHidden();
      await expect(toggle).toBeFocused();
    }
  } finally {
    await page.evaluate(async() => { for (const player of window.testPlayers) await player.destroy(); });
  }
});

test('playlist can be opened and a video selected with the keyboard', async({ page }) => {
  await page.evaluate(async() => {
    const host = document.createElement('div');
    const video = document.createElement('video');
    host.appendChild(video);
    document.body.appendChild(host);
    const videos = ['first', 'second'].map((name) => ({
      title: name, description: name, source: `/video.mp4?${name}`, thumbnail: '', thumbnailOnHover: ''
    }));
    window.testPlayer = new HPlayer(video, host, {
      basic: { source: '/video.mp4?first' },
      advanced_features: [{
        name: 'playlist', visible: true,
        data: { withPlaylist: true, withNextVideoPopup: false, loop: false, videos }
      }]
    });
    await window.testPlayer.init_();
  });
  const toggle = page.locator('.player-notification-button');
  const second = page.locator('.playlist-video-row').nth(1);
  await expect(second).toHaveAttribute('tabindex', '-1');
  await toggle.focus();
  await page.keyboard.press('Enter');
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(second).toHaveAttribute('tabindex', '0');
  await second.focus();
  await page.keyboard.press('Space');
  await expect(second).toHaveAttribute('aria-current', 'true');
  await expect.poll(() => page.evaluate(() => window.testPlayer.options_.basic.source)).toBe('/video.mp4?second');
  await page.keyboard.press('Escape');
  await expect(toggle).toBeFocused();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(second).toBeHidden();
  await page.evaluate(() => window.testPlayer.destroy());
});

test('playlists fit and scroll within narrow embedded players independently', async({ page }) => {
  await page.evaluate(async() => {
    window.testPlayers = [];
    for (const [index, width, height] of [[0, 240, 135], [1, 320, 180]]) {
      const host = document.createElement('div');
      host.id = `player-${index}`;
      host.style.cssText = `width:${width}px;height:${height}px`;
      const video = document.createElement('video');
      host.appendChild(video);
      document.body.appendChild(host);
      const videos = Array.from({ length: 10 }, (_, i) => ({
        title: `Video ${i}`, description: 'Playlist item', source: `/video.mp4?${i}`,
        thumbnail: '', thumbnailOnHover: ''
      }));
      const player = new HPlayer(video, host, {
        basic: { source: '/video.mp4?0' },
        advanced_features: [{
          name: 'playlist', visible: true,
          data: { withPlaylist: true, withNextVideoPopup: false, loop: false, videos }
        }]
      });
      window.testPlayers.push(player);
      await player.init_();
    }
  });
  try {
    for (const index of [0, 1]) {
      const host = page.locator(`#player-${index}`);
      const panel = host.locator('.playlist-dialog-container');
      const toggle = host.locator('.player-notification-button');
      await expect(panel).toBeHidden();
      await expect(host.getByRole('button', { name: /Video 0/ })).toHaveCount(0);
      await toggle.focus();
      await page.keyboard.press('Enter');
      await expect(panel).toBeVisible();
      const geometry = await panel.evaluate((element) => {
        const panel = element.getBoundingClientRect();
        const host = element.closest('.shaka-video-container').getBoundingClientRect();
        const row = element.querySelector('.playlist-video-row').getBoundingClientRect();
        return { panel: { left: panel.left, right: panel.right, top: panel.top, bottom: panel.bottom },
          host: { left: host.left, right: host.right, top: host.top, bottom: host.bottom },
          rowHeight: row.height, scrollHeight: element.scrollHeight, clientHeight: element.clientHeight };
      });
      expect(geometry.panel.left).toBeGreaterThanOrEqual(geometry.host.left);
      expect(geometry.panel.right).toBeLessThanOrEqual(geometry.host.right);
      expect(geometry.panel.top).toBeGreaterThanOrEqual(geometry.host.top);
      expect(geometry.panel.bottom).toBeLessThanOrEqual(geometry.host.bottom);
      expect(geometry.rowHeight).toBeGreaterThanOrEqual(44);
      expect(geometry.scrollHeight).toBeGreaterThan(geometry.clientHeight);
      await panel.evaluate((element) => { element.scrollTop = element.scrollHeight; });
      expect(await panel.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
      await panel.locator('.playlist-video-row').last().focus();
      await page.keyboard.press('Escape');
      await expect(panel).toBeHidden();
      await expect(toggle).toBeFocused();
      await expect(page.locator(`#player-${1 - index} .playlist-dialog-container`)).toBeHidden();
      await toggle.click();
      await expect(panel).toBeVisible();
      await panel.locator('.playlist-video-row').last().click();
      await expect.poll(() => page.evaluate((i) => window.testPlayers[i].options_.basic.source, index)).toBe('/video.mp4?9');
      await toggle.click();
      await expect(panel).toBeHidden();
    }
  } finally {
    await page.evaluate(async() => { for (const player of window.testPlayers) await player.destroy(); });
  }
});

test('next-video and redirect controls are hidden until their popups open', async({ page }) => {
  await page.evaluate(async() => {
    window.testPlayers = [];
    for (const feature of [
      { name: 'playlist', visible: true, data: { withPlaylist: false, withNextVideoPopup: true,
        loop: false, auto_second: 30, videos: ['First', 'Second'].map((title) => ({
          title, description: '', source: '/video.mp4', thumbnail: '', thumbnailOnHover: ''
        })) } },
      { name: 'redirect', visible: true, data: { title: 'Next', url: '/next', thumbnail: '', auto_second: 30 } }
    ]) {
      const host = document.createElement('div');
      const video = document.createElement('video');
      host.appendChild(video);
      document.body.appendChild(host);
      const player = new HPlayer(video, host, { basic: { source: '/video.mp4' }, advanced_features: [feature] });
      window.testPlayers.push(player);
      await player.init_();
    }
  });
  try {
    const popups = page.locator('.redirect-container');
    await expect(popups).toHaveCount(2);
    for (let index = 0; index < 2; index++) {
      const popup = popups.nth(index);
      await expect(popup).toBeHidden();
      await expect(popup.getByRole('button')).toHaveCount(0);
      await page.evaluate((i) => window.testPlayers[i].video_.dispatchEvent(new Event('ended')), index);
      await expect(popup).toBeVisible();
      await expect(popup.getByRole('button')).toHaveCount(2);
      await page.evaluate((i) => window.testPlayers[i].player_.dispatchEvent(new Event('unloading')), index);
      await expect(popup).toBeHidden();
      await expect(popup.getByRole('button')).toHaveCount(0);
    }
  } finally {
    await page.evaluate(async() => { for (const player of window.testPlayers) await player.destroy(); });
  }
});

test('frame-capture thumbnails render after seeking and are removed on destroy', async({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.evaluate(async() => {
    const host = document.createElement('div');
    host.style.cssText = 'width:640px;height:360px';
    const video = document.createElement('video');
    video.muted = true;
    host.appendChild(video);
    document.body.appendChild(host);
    window.testPlayer = new HPlayer(video, host, {
      basic: { source: '/video.mp4' },
      advanced_features: [{ name: 'thumbnails', visible: true, data: [{ debounce_delay: 30 }] }]
    });
    await window.testPlayer.init_();
    await video.play();
  });
  try {
    const seekbar = page.locator('.shaka-seek-bar');
    const thumbnail = page.locator('.thumbnails-container');
    await expect(thumbnail).toBeHidden();
    let position = 30;
    await expect.poll(async() => {
      position = position === 30 ? 31 : 30;
      await seekbar.hover({ position: { x: position, y: 3 } });
      return thumbnail.isVisible();
    }, { timeout: 15000 }).toBe(true);
    await expect.poll(() => thumbnail.locator('canvas').evaluate((canvas) => {
      const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
      return pixels.some((value, index) => index % 4 === 3 && value > 0);
    }), { timeout: 15000 }).toBe(true);
    await page.evaluate(async() => {
      window.firstCaptureVideo = document.querySelector('.thumbnail-capture-container video');
      await window.testPlayer.loadSource_({ source: '/video.mp4?next' });
    });
    await expect.poll(() => page.evaluate(() => {
      const current = document.querySelector('.thumbnail-capture-container video');
      return !!current && current !== window.firstCaptureVideo && !window.firstCaptureVideo.isConnected;
    })).toBe(true);
    await expect(page.locator('.thumbnail-capture-container')).toHaveCount(1);
  } finally {
    await page.evaluate(() => window.testPlayer.destroy());
  }
  await expect(page.locator('.thumbnails-container')).toHaveCount(0);
  await expect(page.locator('.thumbnail-capture-container')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('thumbnail capture reports failures and cleans up on destruction', async({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.evaluate(async() => {
    const host = document.createElement('div');
    const video = document.createElement('video');
    host.appendChild(video);
    document.body.appendChild(host);
    window.testPlayer = new HPlayer(video, host, {
      basic: { source: '/video.mp4' },
      advanced_features: [{ name: 'thumbnails', visible: true, data: [{ debounce_delay: 30 }] }]
    });
    window.captureErrors = [];
    window.testPlayer.controls_.addEventListener(HPlayer.H_PLAYER_ERROR, (event) => {
      window.captureErrors.push(event.message);
    });
    await window.testPlayer.init_();
    const event = new Event(HPlayer.ASSET_LOADED);
    event.asset = { source: '/missing.mp4' };
    window.testPlayer.controls_.dispatchEvent(event);
  });
  try {
    await expect.poll(() => page.evaluate(() => window.captureErrors.length), { timeout: 15000 }).toBeGreaterThan(0);
    await expect(page.locator('.thumbnails-container')).toBeHidden();
  } finally {
    await page.evaluate(() => window.testPlayer.destroy());
  }
  await expect(page.locator('.thumbnail-capture-container')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('two player playlists keep their popup and countdown independent', async({ page }) => {
  const result = await page.evaluate(async() => {
    const players = [];
    const hosts = [];
    try {
      for (const [prefix, seconds] of [['A', 5], ['B', 9]]) {
        const host = document.createElement('div');
        const video = document.createElement('video');
        host.appendChild(video);
        document.body.appendChild(host);
        hosts.push(host);
        const videos = ['one', 'two'].map((name) => ({
          title: `${prefix} ${name}`, description: name, source: '/video.mp4',
          thumbnail: '', thumbnailOnHover: ''
        }));
        const player = new HPlayer(video, host, {
          basic: { source: '/video.mp4' },
          advanced_features: [{
            name: 'playlist', visible: true,
            data: { withPlaylist: true, withNextVideoPopup: true, loop: true, auto_second: seconds, videos }
          }]
        });
        players.push(player);
        await player.init_();
        video.dispatchEvent(new Event('ended'));
      }
      const popup = (host) => host.querySelector('.redirect-container');
      const titles = hosts.map((host) => popup(host).querySelector('.redirect-video-card-title').textContent.trim());
      popup(hosts[0]).querySelector('.redirect-stop-button').click();
      return { titles, clocks: hosts.map((host) => popup(host).querySelector('#h_player-redirect-clock').style.display) };
    } finally {
      for (const player of players) await player.destroy();
      for (const host of hosts) host.remove();
    }
  });
  expect(result.titles).toEqual(['A two', 'B two']);
  expect(result.clocks).toEqual(['none', 'block']);
});
