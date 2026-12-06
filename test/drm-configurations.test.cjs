const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const babel = require('@babel/core');
const { UAParser } = require('ua-parser-js');

const sourcePath = path.join(__dirname, '../src/js/drmConfigurations.js');
const compiled = babel.transformSync(fs.readFileSync(sourcePath, 'utf8'), {
  filename: sourcePath,
  babelrc: false,
  configFile: false,
  presets: [['@babel/preset-env', { targets: { node: 'current' } }]]
}).code;

function loadModule(userAgent, fetch) {
  class Parser {
    getResult() { return new UAParser(userAgent).getResult(); }
  }
  const mocks = {
    'ua-parser-js': { UAParser: Parser },
    './const': { drmServerTypes: {}, mimeTypes: {} },
    'shaka-player/dist/shaka-player.ui': {}
  };
  const sandbox = { exports: {}, module: { exports: {} }, require: (name) => mocks[name], fetch, Uint8Array };
  vm.runInNewContext(compiled, sandbox, { filename: sourcePath });
  return sandbox.exports;
}

for (const [device, userAgent] of [
  ['iPhone', 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'],
  ['iPad', 'Mozilla/5.0 (iPad; CPU OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1']
]) {
  test(`${device} Safari selects FairPlay while retaining HLS for clear streams`, () => {
    const drm = loadModule(userAgent);
    const selected = drm.selectStreamFormat();
    assert.equal(selected.browser, 'Safari');
    assert.equal(selected.drmType, 'hlsfairplay');
    assert.deepEqual(Array.from(selected.noDrmType), ['hls']);
    assert.equal(drm.getDrmConfig(selected.drmType, 'license')['com.apple.fps.1_0'], 'license');
  });
}

test('desktop Chrome and Safari retain their existing DRM selection', () => {
  const chrome = loadModule('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
  const safari = loadModule('Mozilla/5.0 (Macintosh; Intel Mac OS X 13_0) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Safari/605.1.15');
  assert.equal(chrome.selectStreamFormat().drmType, 'dashwidevine');
  assert.equal(safari.selectStreamFormat().drmType, 'hlsfairplay');
});

test('certificate fetch returns bytes and rejects HTTP and empty responses', async() => {
  const bytes = new Uint8Array([1, 2, 3]);
  const success = loadModule('', async() => ({ ok: true, arrayBuffer: async() => bytes.buffer }));
  assert.deepEqual(Array.from(await success.getFairPlayCert('https://example.test/cert')), [1, 2, 3]);
  const failure = loadModule('', async() => ({ ok: false, status: 403 }));
  await assert.rejects(failure.getFairPlayCert('https://example.test/cert'), /HTTP 403/);
  const empty = loadModule('', async() => ({ ok: true, arrayBuffer: async() => new ArrayBuffer(0) }));
  await assert.rejects(empty.getFairPlayCert('https://example.test/cert'), /empty/);
});
