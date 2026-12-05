const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');

const temporaryDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'hplayer-e2e-'));
const fixture = path.join(temporaryDirectory, 'video.mp4');
const generated = spawnSync('ffmpeg', [
  '-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=160x90:rate=15',
  '-t', '4', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', fixture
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
  } else if (url.pathname === '/video.mp4') {
    content = fs.readFileSync(fixture);
    contentType = 'video/mp4';
  } else if (/^\/dash\/(?:manifest\.mpd|(?:init|chunk)-stream\d+-\d+\.m4s|init-stream\d+\.m4s)$/.test(url.pathname)) {
    const file = path.join(dashDirectory, path.basename(url.pathname));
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
  response.writeHead(200, { 'Content-Type': contentType, 'Content-Length': content.length });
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
