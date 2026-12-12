const { test, expect } = require('@playwright/test');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');

for (const outage of ['transient', 'sustained', 'origin']) {
test(`plays a real live HLS encoder and recovers from ${outage} failures`, async({ page }) => {
  test.setTimeout(90000);
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'hplayer-live-encoder-'));
  const encoder = spawn('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-re',
    '-f', 'lavfi', '-i', 'testsrc2=size=160x90:rate=15',
    '-c:v', 'libx264', '-preset', 'ultrafast', '-tune', 'zerolatency',
    '-g', '15', '-keyint_min', '15', '-sc_threshold', '0', '-pix_fmt', 'yuv420p',
    '-f', 'hls', '-hls_time', '1', '-hls_list_size', '12',
    '-hls_flags', 'delete_segments+independent_segments',
    '-hls_segment_filename', path.join(directory, 'segment%05d.ts'),
    path.join(directory, 'live.m3u8')
  ], { stdio: ['ignore', 'ignore', 'pipe'] });
  let encoderError = '';
  let spawnError;
  encoder.stderr.on('data', (data) => { encoderError += data.toString(); });
  encoder.on('error', (error) => { spawnError = error; });
  const encoderExit = new Promise((resolve) => encoder.once('close', resolve));
  let remainingFailures = 0;
  let outageActive = false;
  let blockPlaylist = false;
  let failedRequests = 0;
  let failedPlaylists = 0;
  const failedSegments = new Set();
  const recoveredSegments = new Set();
  const sequences = [];
  let successfulPlaylistsAfterOutage = 0;
  let successfulSegmentsAfterOutage = 0;
  const server = http.createServer((request, response) => {
    const pathname = new URL(request.url, 'http://localhost').pathname;
    if (pathname !== '/live.m3u8' && !/^\/segment\d{5}\.ts$/.test(pathname)) {
      response.writeHead(404).end();
      return;
    }
    response.setHeader('Access-Control-Allow-Origin', '*');
    response.setHeader('Cache-Control', 'no-store');
    if ((pathname.endsWith('.ts') && (outageActive || remainingFailures > 0)) ||
        (pathname.endsWith('.m3u8') && blockPlaylist)) {
      if (remainingFailures > 0) remainingFailures--;
      if (pathname.endsWith('.ts')) {
        failedRequests++;
        failedSegments.add(pathname);
      } else {
        failedPlaylists++;
      }
      response.writeHead(503).end('Temporary origin failure');
      return;
    }
    fs.readFile(path.join(directory, path.basename(pathname)), (error, content) => {
      if (error) {
        response.writeHead(error.code === 'ENOENT' ? 404 : 500).end(error.code);
        return;
      }
      if (pathname.endsWith('.m3u8')) {
        const match = content.toString().match(/#EXT-X-MEDIA-SEQUENCE:(\d+)/);
        if (match) sequences.push(Number(match[1]));
        if (failedPlaylists && !outageActive) successfulPlaylistsAfterOutage++;
      } else if (failedSegments.has(pathname)) {
        recoveredSegments.add(pathname);
      }
      if (pathname.endsWith('.ts') && failedPlaylists && !outageActive) successfulSegmentsAfterOutage++;
      response.writeHead(200, {
        'Content-Type': pathname.endsWith('.m3u8') ? 'application/vnd.apple.mpegurl' : 'video/mp2t'
      }).end(content);
    });
  });
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  try {
    await expect.poll(() => {
      if (spawnError) throw spawnError;
      if (encoder.exitCode !== null) throw new Error(`Live encoder exited: ${encoderError}`);
      return fs.existsSync(path.join(directory, 'live.m3u8'));
    }, { timeout: 15000 }).toBe(true);
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', resolve);
    });
    const source = `http://127.0.0.1:${server.address().port}/live.m3u8`;
    await page.goto('/');
    await page.evaluate(async({ source, outage }) => {
      const host = document.createElement('div');
      const video = document.createElement('video');
      video.muted = true;
      host.appendChild(video);
      document.body.appendChild(host);
      const player = new HPlayer(video, host, {
        basic: { source },
        player_configurations: {
          ...(outage === 'origin' ? {
            manifest: { retryParameters: { maxAttempts: 5, baseDelay: 150, backoffFactor: 1, fuzzFactor: 0 } }
          } : {}),
          streaming: {
            retryParameters: { maxAttempts: 5, baseDelay: 150, backoffFactor: 1, fuzzFactor: 0 }
          }
        }
      });
      window.liveEncoderTest = { player, host, video, errors: [] };
      player.controls_.addEventListener(HPlayer.H_PLAYER_ERROR, (event) => {
        window.liveEncoderTest.errors.push({ code: event.code, message: event.message });
      });
      await player.init_();
      await video.play();
    }, { source, outage });

    await expect.poll(() => page.evaluate(() => window.liveEncoderTest.video.currentTime),
      { timeout: 15000 }).toBeGreaterThan(2);
    expect(await page.evaluate(() => window.liveEncoderTest.player.player_.isLive())).toBe(true);

    const bufferedEnd = await page.evaluate(() => {
      const { buffered, currentTime } = window.liveEncoderTest.video;
      return buffered.length ? buffered.end(buffered.length - 1) : currentTime;
    });
    if (outage === 'transient') {
      remainingFailures = 2;
      await expect.poll(() => failedRequests, { timeout: 15000 }).toBe(2);
    } else {
      outageActive = true;
      if (outage === 'origin') {
        await expect.poll(() => failedRequests, { timeout: 15000 }).toBeGreaterThan(0);
        blockPlaylist = true;
      }
      const outageStarted = Date.now();
      if (outage === 'origin') {
        await expect.poll(() => failedPlaylists, { timeout: 15000 }).toBeGreaterThanOrEqual(5);
      } else {
        await expect.poll(() => failedRequests, { timeout: 15000 }).toBeGreaterThanOrEqual(5);
      }
      await expect.poll(() => page.evaluate(() => window.liveEncoderTest.errors.map((error) => error.code)),
        { timeout: 20000 }).toContain(1001);
      await expect.poll(() => page.evaluate(() => window.liveEncoderTest.player.player_.isBuffering()),
        { timeout: 20000 }).toBe(true);
      const remainingOutage = 8000 - (Date.now() - outageStarted);
      if (remainingOutage > 0) await new Promise((resolve) => setTimeout(resolve, remainingOutage));
      outageActive = false;
      blockPlaylist = false;
    }
    if (outage === 'origin') {
      await expect.poll(() => successfulPlaylistsAfterOutage, { timeout: 15000 }).toBeGreaterThan(0);
      await expect.poll(() => successfulSegmentsAfterOutage, { timeout: 15000 }).toBeGreaterThan(0);
    } else {
      await expect.poll(() => recoveredSegments.size, { timeout: 15000 }).toBeGreaterThan(0);
    }
    const afterRecovery = await page.evaluate(() => ({
      time: window.liveEncoderTest.video.currentTime,
      frames: window.liveEncoderTest.video.getVideoPlaybackQuality().totalVideoFrames
    }));
    await expect.poll(() => page.evaluate(() => window.liveEncoderTest.video.currentTime),
      { timeout: 15000 }).toBeGreaterThan(afterRecovery.time + 2);
    expect(await page.evaluate(() => window.liveEncoderTest.video.currentTime)).toBeGreaterThan(bufferedEnd);
    const result = await page.evaluate(() => ({
      frames: window.liveEncoderTest.video.getVideoPlaybackQuality().totalVideoFrames,
      errors: window.liveEncoderTest.errors,
      mediaError: window.liveEncoderTest.video.error?.message
    }));
    expect(result.frames).toBeGreaterThan(afterRecovery.frames);
    if (outage === 'transient') {
      expect(result.errors).toEqual([]);
    } else {
      expect(result.errors.some((error) => error.code === 1001)).toBe(true);
      expect(result.errors.every((error) => error.code === 1001)).toBe(true);
    }
    expect(result.mediaError).toBeUndefined();
    expect(pageErrors).toEqual([]);
    expect(sequences.length).toBeGreaterThan(1);
    expect(encoder.exitCode).toBeNull();
    expect(encoderError).toBe('');
  } finally {
    try {
      await page.evaluate(async() => {
        if (window.liveEncoderTest) {
          await window.liveEncoderTest.player.destroy();
          window.liveEncoderTest.host.remove();
        }
      });
    } finally {
      if (server.listening) await new Promise((resolve) => server.close(resolve));
      if (encoder.exitCode === null && encoder.signalCode === null) encoder.kill('SIGTERM');
      await encoderExit;
      fs.rmSync(directory, { recursive: true, force: true });
    }
  }
});
}
