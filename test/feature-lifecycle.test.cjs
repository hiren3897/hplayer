const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const babel = require('@babel/core');

function loadFeature(file) {
  const sourcePath = path.join(__dirname, '../src/js/features', file);
  const source = fs.readFileSync(sourcePath, 'utf8');
  const compiled = babel.transformSync(source, {
    filename: sourcePath,
    babelrc: false,
    configFile: false,
    presets: [['@babel/preset-env', { targets: { node: 'current' } }]]
  }).code;
  let factory;
  const timers = new Map();
  let nextTimer = 0;
  class Element {
    constructor(parent, controls) {
      this.parent = parent;
      this.controls = controls;
      this.player = controls.getPlayer();
      this.video = controls.video;
      this.eventManager = { listen: (target, type, callback) => target.listeners.set(type, callback) };
    }
    release() { this.released = true; }
  }
  const shaka = { ui: { Element, Controls: { registerElement: (name, value) => { factory = value; } } } };
  const dom = {
    createHTMLElement: () => ({
      classList: { add() {}, remove() {} },
      style: {},
      appendChild() {},
      contains: () => false,
      insertAdjacentHTML() {},
      querySelector: () => ({ style: {}, textContent: '' })
    }),
    createPlayAndStopButtons: () => ({
      playButtonElement: { listeners: new Map() },
      stopButtonElement: { listeners: new Map() }
    }),
    createNextVideoPopupDialog: () => ({})
  };
  const sandbox = {
    module: { exports: {} },
    exports: {},
    require: (name) => {
      if (name.startsWith('shaka-player')) return shaka;
      if (name.endsWith('domUtils')) return dom;
      return { NotificationService: { LOAD_NOTIFICATION: 'notification' } };
    },
    setInterval: (callback) => { const id = ++nextTimer; timers.set(id, callback); return id; },
    setTimeout: (callback) => { const id = ++nextTimer; timers.set(id, callback); return id; },
    clearInterval: (id) => timers.delete(id),
    clearTimeout: (id) => timers.delete(id),
    window: { location: { href: '' } },
    document: { activeElement: null }
  };
  vm.runInNewContext(compiled, sandbox, { filename: sourcePath });
  return { factory, timers, exports: sandbox.exports };
}

function controlsFor(config) {
  const player = { ...config, listeners: new Map() };
  const container = { style: {}, querySelector: () => null };
  return {
    player,
    container,
    controls: { getPlayer: () => player, getControlsContainer: () => container, video: { listeners: new Map() } }
  };
}

test('redirect popup and timers are cleared on unload and release', () => {
  const { factory, timers } = loadFeature('redirect.js');
  const { player, controls } = controlsFor({ redirect: { auto_second: 2, url: 'https://example.test' } });
  const feature = factory.create({ appendChild() {} }, controls);
  controls.video.listeners.get('ended')();
  assert.equal(timers.size, 2);
  assert.equal(feature.redirectContainer_.hidden, false);
  player.listeners.get('unloading')();
  assert.equal(timers.size, 0);
  assert.equal(feature.redirectContainer_.hidden, true);
  controls.video.listeners.get('ended')();
  feature.release();
  assert.equal(timers.size, 0);
  assert.equal(feature.released, true);
});

test('auto-disconnect timers are cancelled on unload and release', () => {
  const { factory, timers } = loadFeature('autoDisconnect.js');
  const { player, controls } = controlsFor({ auto_disconnect: { sessionTimeout: 1 }, playerNotificationService: {} });
  const feature = factory.create({}, controls);
  player.listeners.get('loaded')();
  assert.equal(timers.size, 1);
  player.listeners.get('unloading')();
  assert.equal(timers.size, 0);
  player.listeners.get('loaded')();
  feature.release();
  assert.equal(timers.size, 0);
  assert.equal(feature.released, true);
});

test('native thumbnail adapter loads configured VOD tracks and leaves manifest tracks alone', async() => {
  const { exports } = loadFeature('services/nativeThumbnailTrack.js');
  const { player, controls } = controlsFor({});
  const calls = [];
  player.addThumbnailsTrack = async(...args) => { calls.push(args); };
  new exports.NativeThumbnailTrack({}, controls, {
    withWebVtt: true,
    webVttInfo: { url: '/thumbnails.vtt', mimeType: 'text/vtt' }
  });
  player.listeners.get('loaded')();
  await Promise.resolve();
  assert.deepEqual(calls, [['/thumbnails.vtt', 'text/vtt']]);

  player.listeners.clear();
  new exports.NativeThumbnailTrack({}, controls);
  assert.equal(player.listeners.has('loaded'), false);
  assert.equal(calls.length, 1);
});
