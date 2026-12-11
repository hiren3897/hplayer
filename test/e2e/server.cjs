const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');

const temporaryDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'hplayer-e2e-'));
const fixture = path.join(temporaryDirectory, 'video.mp4');
const generated = spawnSync('ffmpeg', [
  '-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=160x90:rate=15',
  '-t', '4', '-c:v', 'libx264', '-g', '15', '-keyint_min', '15', '-sc_threshold', '0',
  '-pix_fmt', 'yuv420p', '-movflags', '+faststart', fixture
], { encoding: 'utf8' });
if (generated.error || generated.status !== 0) {
  fs.rmSync(temporaryDirectory, { recursive: true });
  throw new Error(`Unable to generate video fixture: ${generated.error?.message || generated.stderr}`);
}

const dashDirectory = path.join(temporaryDirectory, 'dash');
fs.mkdirSync(dashDirectory);
const dash = spawnSync('ffmpeg', [
  '-hide_banner', '-loglevel', 'error', '-i', fixture, '-map', '0:v:0', '-c', 'copy',
  '-f', 'dash', '-seg_duration', '1', path.join(dashDirectory, 'manifest.mpd')
], { encoding: 'utf8' });
if (dash.error || dash.status !== 0) {
  fs.rmSync(temporaryDirectory, { recursive: true });
  throw new Error(`Unable to generate DASH fixture: ${dash.error?.message || dash.stderr}`);
}

const encryptedDashDirectory = path.join(temporaryDirectory, 'encrypted-dash');
fs.mkdirSync(encryptedDashDirectory);
const encryptedDash = spawnSync('ffmpeg', [
  '-hide_banner', '-loglevel', 'error', '-i', fixture, '-map', '0:v:0', '-c', 'copy',
  '-f', 'dash', '-seg_duration', '1',
  '-format_options', 'encryption_scheme=cenc-aes-ctr:encryption_key=00112233445566778899aabbccddeeff:encryption_kid=000102030405060708090a0b0c0d0e0f',
  path.join(encryptedDashDirectory, 'manifest.mpd')
], { encoding: 'utf8' });
if (encryptedDash.error || encryptedDash.status !== 0) {
  fs.rmSync(temporaryDirectory, { recursive: true });
  throw new Error(`Unable to generate encrypted DASH fixture: ${encryptedDash.error?.message || encryptedDash.stderr}`);
}
const encryptedManifestPath = path.join(encryptedDashDirectory, 'manifest.mpd');
const encryptedManifest = fs.readFileSync(encryptedManifestPath, 'utf8');
const representation = '<Representation id="0"';
if (!encryptedManifest.includes(representation)) {
  fs.rmSync(temporaryDirectory, { recursive: true });
  throw new Error('Encrypted DASH fixture has an unexpected manifest.');
}
fs.writeFileSync(encryptedManifestPath, encryptedManifest.replace(representation,
  '<ContentProtection schemeIdUri="urn:mpeg:dash:mp4protection:2011" value="cenc" ' +
  'xmlns:cenc="urn:mpeg:cenc:2013" cenc:default_KID="00010203-0405-0607-0809-0a0b0c0d0e0f"/>' + representation));

const hlsDirectory = path.join(temporaryDirectory, 'hls');
fs.mkdirSync(hlsDirectory);
const hls = spawnSync('ffmpeg', [
  '-hide_banner', '-loglevel', 'error', '-i', fixture, '-map', '0:v:0', '-c', 'copy',
  '-f', 'hls', '-hls_time', '1', '-hls_list_size', '0', path.join(hlsDirectory, 'vod.m3u8')
], { encoding: 'utf8' });
if (hls.error || hls.status !== 0) {
  fs.rmSync(temporaryDirectory, { recursive: true });
  throw new Error(`Unable to generate HLS fixture: ${hls.error?.message || hls.stderr}`);
}
const hlsPlaylist = fs.readFileSync(path.join(hlsDirectory, 'vod.m3u8'), 'utf8');
const hlsSegments = [...hlsPlaylist.matchAll(/#EXTINF:([^\n]+),\r?\n(vod\d+\.ts)/g)]
  .map((match) => ({ duration: match[1], file: match[2] }));
if (hlsSegments.length < 4) {
  throw new Error('HLS fixture must contain at least four segments.');
}
let livePlaylistRequests = 0;

process.on('exit', () => fs.rmSync(temporaryDirectory, { recursive: true, force: true }));
const packed = spawnSync('npm', ['pack', '--ignore-scripts', '--json', '--pack-destination', temporaryDirectory], {
  cwd: path.resolve(__dirname, '../..'), encoding: 'utf8'
});
if (packed.error || packed.status !== 0) {
  throw new Error(`Unable to pack SDK: ${packed.error?.message || packed.stderr}`);
}
const archive = path.join(temporaryDirectory, JSON.parse(packed.stdout)[0].filename);
const extracted = spawnSync('tar', ['-xzf', archive, '-C', temporaryDirectory], { encoding: 'utf8' });
if (extracted.error || extracted.status !== 0) {
  throw new Error(`Unable to extract SDK package: ${extracted.error?.message || extracted.stderr}`);
}
const packageDirectory = path.join(temporaryDirectory, 'package');
const manifest = JSON.parse(fs.readFileSync(path.join(packageDirectory, 'package.json'), 'utf8'));
if (manifest.main !== 'dist/HPlayer.bundle.js') {
  throw new Error(`Unexpected package entry point: ${manifest.main}`);
}
const bundle = path.join(packageDirectory, manifest.main);
const css = path.join(packageDirectory, 'dist/index.css');
fs.accessSync(bundle, fs.constants.R_OK);
fs.accessSync(css, fs.constants.R_OK);
const html = Buffer.from(`<!doctype html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="/index.css"></head><body>
<script src="/HPlayer.bundle.js"></script></body></html>`);

const server = http.createServer((request, response) => {
  const url = new URL(request.url, 'http://127.0.0.1');
  if (url.pathname === '/health') {
    response.writeHead(200).end('ok');
    return;
  }
  let content;
  let contentType;
  if (url.pathname === '/') {
    content = html;
    contentType = 'text/html; charset=utf-8';
  } else if (url.pathname === '/HPlayer.bundle.js') {
    content = fs.readFileSync(bundle);
    contentType = 'text/javascript';
  } else if (url.pathname === '/index.css') {
    content = fs.readFileSync(css);
    contentType = 'text/css';
  } else if (url.pathname.startsWith('/demo/')) {
    const demoDirectory = path.resolve(__dirname, '../../dist/demo');
    const file = path.resolve(demoDirectory, `.${url.pathname.slice('/demo'.length)}`);
    if (!file.startsWith(`${demoDirectory}${path.sep}`) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      response.writeHead(404).end('Not found');
      return;
    }
    content = fs.readFileSync(file);
    contentType = {
      '.html': 'text/html; charset=utf-8',
      '.js': 'text/javascript',
      '.css': 'text/css',
      '.vtt': 'text/vtt',
      '.svg': 'image/svg+xml',
      '.mp4': 'video/mp4'
    }[path.extname(file)] || 'application/octet-stream';
  } else if (url.pathname === '/video.mp4') {
    content = fs.readFileSync(fixture);
    contentType = 'video/mp4';
  } else if (url.pathname === '/hls/live.m3u8') {
    const first = Math.min(livePlaylistRequests++, hlsSegments.length - 3);
    const segments = hlsSegments.slice(first, first + 3);
    content = Buffer.from([
      '#EXTM3U', '#EXT-X-VERSION:3', '#EXT-X-TARGETDURATION:1',
      `#EXT-X-MEDIA-SEQUENCE:${first}`,
      ...segments.flatMap((segment) => [`#EXTINF:${segment.duration},`, segment.file]), ''
    ].join('\n'));
    contentType = 'application/vnd.apple.mpegurl';
  } else if (/^\/hls\/(?:vod\.m3u8|vod\d+\.ts)$/.test(url.pathname)) {
    const file = path.join(hlsDirectory, path.basename(url.pathname));
    if (!fs.existsSync(file)) {
      response.writeHead(404).end('Not found');
      return;
    }
    content = fs.readFileSync(file);
    contentType = url.pathname.endsWith('.m3u8') ? 'application/vnd.apple.mpegurl' : 'video/mp2t';
  } else if (/^\/(?:dash|encrypted-dash)\/(?:manifest\.mpd|(?:init|chunk)-stream\d+-\d+\.m4s|init-stream\d+\.m4s)$/.test(url.pathname)) {
    const directory = url.pathname.startsWith('/encrypted-dash/') ? encryptedDashDirectory : dashDirectory;
    const file = path.join(directory, path.basename(url.pathname));
    if (!fs.existsSync(file)) {
      response.writeHead(404).end('Not found');
      return;
    }
    content = fs.readFileSync(file);
    contentType = url.pathname.endsWith('.mpd') ? 'application/dash+xml' : 'video/mp4';
  } else {
    response.writeHead(404).end('Not found');
    return;
  }
  if (contentType === 'video/mp4' && request.headers.range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(request.headers.range);
    if (!match || (!match[1] && !match[2])) {
      response.writeHead(416, { 'Content-Range': `bytes */${content.length}` }).end();
      return;
    }
    const start = match[1] ? Number(match[1]) : Math.max(0, content.length - Number(match[2]));
    const end = match[1] && match[2] ? Math.min(Number(match[2]), content.length - 1) : content.length - 1;
    if (start >= content.length || end < start) {
      response.writeHead(416, { 'Content-Range': `bytes */${content.length}` }).end();
      return;
    }
    response.writeHead(206, {
      'Content-Type': contentType,
      'Content-Length': end - start + 1,
      'Content-Range': `bytes ${start}-${end}/${content.length}`,
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'no-store'
    });
    response.end(content.subarray(start, end + 1));
    return;
  }
  response.writeHead(200, { 'Content-Type': contentType, 'Content-Length': content.length, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-store' });
  response.end(content);
});

server.listen(8765, '127.0.0.1');
function shutdown() {
  server.close(() => {
    process.exit(0);
  });
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
