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

const bundle = path.resolve(__dirname, '../../dist/HPlayer.bundle.js');
const css = path.resolve(__dirname, '../../dist/index.css');
process.on('exit', () => fs.rmSync(temporaryDirectory, { recursive: true, force: true }));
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
