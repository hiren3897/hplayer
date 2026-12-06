const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const babel = require('@babel/core');

const sourcePath = path.join(__dirname, '../src/js/hPlayer.js');
const source = fs.readFileSync(sourcePath, 'utf8');
const compiled = babel.transformSync(source, {
  filename: sourcePath,
  babelrc: false,
  configFile: false,
  presets: [['@babel/preset-env', { targets: { node: 'current' } }]]
}).code;
const mocks = {
  './const': { advancedFeatures: {}, errors: { LOAD_INTERRUPTED: 7000 } },
  './util/sharedUtils': {
    checkPlatformDrmSupport: () => true,
    getUrlExtension: () => 'mpd',
    regexTest: (word, value) => new RegExp(word, 'i').test(value)
  },
  './qoePredictor/P1203DataCollector': { P1203DataCollector: class {} },
  './localization': { Localization: class {} },
  'ua-parser-js': { UAParser: class { getResult() { return { os: {}, browser: {} }; } } }
};
const sandbox = {
  module: { exports: {} },
  exports: {},
  require: (name) => mocks[name] || {},
  Event,
  console,
  window: {},
  setTimeout() {},
  clearTimeout() {},
  document: { removeEventListener() {} }
};
vm.runInNewContext(compiled, sandbox, { filename: sourcePath });
const HPlayer = sandbox.exports.default;

function playerContext(load) {
  const events = [];
  const notifications = [];
  return {
    events,
    notifications,
    options_: { basic: {} },
    player_: { getPlaybackRate: () => 1, load },
    video_: {},
    controls_: { dispatchEvent: (event) => events.push(event) },
    localization_: { setLocale() {} },
    showErrorNotification: (message) => notifications.push(message)
  };
}

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

test('a successful load emits the asset-loaded event', async() => {
  const context = playerContext(async() => {});
  const asset = { source: 'https://example.test/video.mpd' };
  await HPlayer.prototype.loadSource_.call(context, asset);
  assert.equal(context.events.length, 1);
  assert.equal(context.events[0].type, HPlayer.ASSET_LOADED);
  assert.equal(context.events[0].asset, asset);
});

test('a failed load reports an error without emitting success', async() => {
  const context = playerContext(async() => {
    throw { code: 1234, message: 'load failed' };
  });
  await HPlayer.prototype.loadSource_.call(context, { source: 'https://example.test/video.mpd' });
  assert.deepEqual(context.events.map((event) => event.type), [HPlayer.H_PLAYER_ERROR]);
  assert.equal(context.notifications.length, 1);
});

test('a load rejection without an error object is reported safely', async() => {
  const context = playerContext(async() => { throw undefined; });
  await HPlayer.prototype.loadSource_.call(context, { source: 'https://example.test/video.mpd' });
  assert.equal(context.events[0].type, HPlayer.H_PLAYER_ERROR);
  assert.equal(context.events[0].message, 'undefined');
  assert.equal(context.notifications.length, 1);
});

test('an interrupted load does not emit success', async() => {
  const context = playerContext(async() => {
    throw { code: 7000, message: 'interrupted' };
  });
  await HPlayer.prototype.loadSource_.call(context, { source: 'https://example.test/video.mpd' });
  assert.equal(context.events.length, 0);
});

test('only the latest source load emits success when loads overlap', async() => {
  const first = deferred();
  const context = playerContext((source) => source === 'first.mpd' ? first.promise : Promise.resolve());
  const firstLoad = HPlayer.prototype.loadSource_.call(context, { source: 'first.mpd' });
  await Promise.resolve();
  const secondLoad = HPlayer.prototype.loadSource_.call(context, { source: 'second.mpd' });
  await secondLoad;
  first.resolve();
  await firstLoad;
  assert.equal(context.events.length, 1);
  assert.equal(context.events[0].asset.source, 'second.mpd');
});

test('a superseded DRM setup cannot reconfigure or load its old source', async() => {
  const drm = deferred();
  const sources = [];
  const configurations = [];
  const context = playerContext(async(source) => { sources.push(source); });
  context.player_.getConfiguration = () => ({ drm: {} });
  context.player_.configure = (config) => { configurations.push(config); };
  context.drmConfigurations_ = () => drm.promise;
  const firstLoad = HPlayer.prototype.loadSource_.call(context, { source: 'first.mpd', drm_licence: 'license' });
  await Promise.resolve();
  await HPlayer.prototype.loadSource_.call(context, { source: 'second.mpd' });
  drm.resolve({ 'com.example': 'license' });
  await firstLoad;
  assert.deepEqual(sources, ['second.mpd']);
  assert.equal(configurations.length, 0);
});

test('FairPlay certificate setup preserves license servers and other DRM settings', async() => {
  const context = playerContext(async() => {});
  const configurations = [];
  context.player_.getConfiguration = () => ({ drm: { servers: { 'com.widevine.alpha': 'other-license' } } });
  context.player_.configure = (config) => configurations.push(config);
  context.drmConfigurations_ = async() => ({ 'com.apple.fps.1_0': 'fairplay-license' });
  context.fairplayServerCertConfig_ = async() => new Uint8Array([1, 2, 3]);
  await HPlayer.prototype.loadSource_.call(context, {
    source: 'stream.m3u8', drm_licence: 'fairplay-license', serverCertificate: 'certificate'
  });
  assert.equal(configurations[0].drm.servers['com.widevine.alpha'], 'other-license');
  assert.equal(configurations[0].drm.servers['com.apple.fps.1_0'], 'fairplay-license');
  assert.deepEqual(Array.from(configurations[1].drm.advanced['com.apple.fps.1_0'].serverCertificate), [1, 2, 3]);
  assert.equal(configurations[1].drm.servers, undefined);
  assert.equal(configurations[1].drm.advanced['com.apple.fps.1_0'].videoRobustness, undefined);
  assert.equal(context.events[0].type, HPlayer.ASSET_LOADED);
});

test('a non-FairPlay browser ignores the legacy certificate without altering DRM', async() => {
  const context = playerContext(async() => {});
  const configurations = [];
  context.player_.configure = (config) => configurations.push(config);
  context.fairplayServerCertConfig_ = async() => undefined;
  await HPlayer.prototype.loadSource_.call(context, { source: 'video.mpd', serverCertificate: 'certificate' });
  assert.equal(configurations.length, 0);
  assert.equal(context.events[0].type, HPlayer.ASSET_LOADED);
});

test('failed or superseded FairPlay certificate setup never loads or reconfigures the old source', async() => {
  const context = playerContext(async() => { throw new Error('unexpected load'); });
  const configurations = [];
  context.player_.configure = (config) => configurations.push(config);
  context.fairplayServerCertConfig_ = async() => { throw new Error('certificate failed'); };
  await assert.rejects(HPlayer.prototype.loadSource_.call(context, {
    source: 'stream.m3u8', serverCertificate: 'certificate'
  }), /certificate failed/);
  assert.equal(configurations.length, 0);
  assert.equal(context.events.length, 0);

  const pendingCertificate = deferred();
  const loaded = [];
  const concurrent = playerContext(async(source) => loaded.push(source));
  concurrent.player_.configure = (config) => configurations.push(config);
  concurrent.fairplayServerCertConfig_ = () => pendingCertificate.promise;
  const first = HPlayer.prototype.loadSource_.call(concurrent, { source: 'old.m3u8', serverCertificate: 'cert' });
  await Promise.resolve();
  await HPlayer.prototype.loadSource_.call(concurrent, { source: 'new.m3u8' });
  pendingCertificate.resolve(new Uint8Array([1]));
  await first;
  assert.deepEqual(loaded, ['new.m3u8']);
  assert.equal(configurations.length, 0);
});

test('destroying during a source load suppresses late success and errors', async() => {
  const load = deferred();
  const context = playerContext(() => load.promise);
  const pending = HPlayer.prototype.loadSource_.call(context, { source: 'first.mpd' });
  await Promise.resolve();
  context.destroyed_ = true;
  load.reject({ code: 1234, message: 'late error' });
  await pending;
  assert.equal(context.events.length, 0);
  assert.equal(context.notifications.length, 0);
  await assert.rejects(HPlayer.prototype.loadSource_.call(context, { source: 'next.mpd' }), /destroyed player/);
});

test('destroying during initialization does not install resources after configuration completes', async() => {
  const configuration = deferred();
  let videoListeners = 0;
  let loads = 0;
  const context = {
    controls_: {
      addEventListener() {},
      getLocalVideo: () => ({ addEventListener: () => { videoListeners++; } })
    },
    player_: { addEventListener() {} },
    configurePlayer_() {},
    configureUI_: () => configuration.promise,
    loadSource_: () => { loads++; },
    onUIErrorEvent_() {},
    onPlayerErrorEvent_() {}
  };
  const pending = HPlayer.prototype.initialize_.call(context);
  context.destroyed_ = true;
  configuration.resolve();
  await pending;
  assert.equal(videoListeners, 0);
  assert.equal(loads, 0);
});

test('player and UI error handlers retain their HPlayer instance', async() => {
  const listeners = {};
  const dispatched = [];
  const controls = {
    addEventListener: (type, handler) => { listeners.ui = handler; },
    getLocalVideo: () => ({ addEventListener() {} }),
    getControlsContainer: () => ({ querySelector: () => null }),
    getConfig: () => ({ enableTooltips: false }),
    dispatchEvent: (event) => dispatched.push(event)
  };
  const context = {
    controls_: controls,
    player_: { addEventListener: (type, handler) => { listeners.player = handler; } },
    video_: {},
    options_: { basic: {} },
    videoMetadata_: {},
    configureUI_() {},
    configurePlayer_() {},
    loadSource_() {},
    iOSForceFullscreenButtonToUseWebKitFullScreen() {},
    onPlayerError_: HPlayer.prototype.onPlayerError_,
    onPlayerErrorEvent_: HPlayer.prototype.onPlayerErrorEvent_,
    onUIErrorEvent_: HPlayer.prototype.onUIErrorEvent_
  };
  await HPlayer.prototype.initialize_.call(context);
  listeners.player.call(context.player_, { detail: { code: 1234, message: 'player error' } });
  listeners.ui.call(controls, { detail: { code: 1235, message: 'UI error' } });
  assert.deepEqual(dispatched.map((event) => event.code), [1234, 1235]);
});

test('player errors handle missing details and do not mutate error objects', () => {
  const events = [];
  const context = { controls_: { dispatchEvent: (event) => events.push(event) } };
  HPlayer.prototype.onPlayerError_.call(context, undefined);
  const error = Object.freeze({ code: 7000, message: 'original message' });
  HPlayer.prototype.onPlayerError_.call(context, error);
  assert.equal(events[0].message, 'undefined');
  assert.equal(events[0].code, undefined);
  assert.equal(events[1].message, 'LOAD_INTERRUPTED');
  assert.equal(events[1].object, error);
  assert.equal(error.message, 'original message');
});

test('picture-in-picture cleanup reports rejected destruction', async() => {
  const failure = new Error('destroy failed');
  const messages = [];
  const originalError = sandbox.console;
  sandbox.console = { error: (...args) => messages.push(args) };
  try {
    const context = {
      player_: { getMediaElement: () => ({ isConnected: false }) },
      destroy: () => Promise.reject(failure)
    };
    HPlayer.prototype.onExitPipDestroyPlayer_.call(context);
    await Promise.resolve();
    assert.equal(messages.length, 1);
    assert.equal(messages[0][1], failure);
  } finally {
    sandbox.console = originalError;
  }
});

test('initialization is idempotent and refuses reuse after destroy', async() => {
  const initialization = deferred();
  let calls = 0;
  const context = { initialize_: () => { calls++; return initialization.promise; } };
  const first = HPlayer.prototype.init_.call(context);
  const second = HPlayer.prototype.init_.call(context);
  assert.equal(first, second);
  assert.equal(calls, 1);
  initialization.resolve();
  await first;
  context.destroyed_ = true;
  await assert.rejects(HPlayer.prototype.init_.call(context), /destroyed player/);
});

test('asset operations wait for initialization and run in order even after a failure', async() => {
  const initialization = deferred();
  const firstOperation = deferred();
  const calls = [];
  const context = { initializationPromise_: initialization.promise };
  const enqueue = (operation) => HPlayer.prototype.enqueueAssetOperation_.call(context, operation);
  const first = enqueue(() => { calls.push('first'); return firstOperation.promise; });
  const second = enqueue(() => { calls.push('second'); });
  await Promise.resolve();
  assert.deepEqual(calls, []);
  initialization.resolve();
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(calls, ['first']);
  const expectedFailure = assert.rejects(first, /first failed/);
  firstOperation.reject(new Error('first failed'));
  await expectedFailure;
  await second;
  assert.deepEqual(calls, ['first', 'second']);
});

test('queued operations reject after destroy and never run', async() => {
  const initialization = deferred();
  const context = { initializationPromise_: initialization.promise };
  let ran = false;
  const pending = HPlayer.prototype.enqueueAssetOperation_.call(context, () => { ran = true; });
  context.destroyed_ = true;
  initialization.resolve();
  await assert.rejects(pending, /destroyed player/);
  assert.equal(ran, false);
});

test('asset loading rejects invalid configuration and uninitialized calls', async() => {
  await assert.rejects(HPlayer.prototype.loadAssetsInternal_.call({}, {}), /No source configuration/);
  await assert.rejects(HPlayer.prototype.enqueueAssetOperation_.call({}, () => {}), /Initialize the player/);
});

test('destroy removes instance resources and is idempotent', async() => {
  let collectorDestroyed = 0;
  let uiDestroyed = 0;
  let notificationsReleased = 0;
  let listenerRemoved = 0;
  const collector = { destroy: () => { collectorDestroyed++; } };
  sandbox.window.collector = collector;
  const context = {
    collector_: collector,
    controls_: { getLocalVideo: () => ({ removeEventListener: () => { listenerRemoved++; } }) },
    onLeavePictureInPicture_() {},
    onLoadMetadata_() {},
    notificationService: { release: () => { notificationsReleased++; } },
    ui_: { destroy: () => { uiDestroyed++; return Promise.resolve(); } }
  };
  const first = HPlayer.prototype.destroy.call(context);
  const second = HPlayer.prototype.destroy.call(context);
  assert.equal(first, second);
  await first;
  assert.equal(uiDestroyed, 1);
  assert.equal(notificationsReleased, 1);
  assert.equal(collectorDestroyed, 1);
  assert.equal(listenerRemoved, 1);
  assert.equal(sandbox.window.collector, undefined);
});

test('legacy UI settings map to Shaka 5 without mutating customer options', async() => {
  let configured;
  const options = { ui_configuration: { addBigPlayButton: true, controlPanelElements: ['airplay'] } };
  const context = {
    options_: options,
    ui_: {
      getConfiguration: () => ({ overflowMenuButtons: [] }),
      configure: (config) => { configured = config; }
    },
    controls_: {}
  };
  await HPlayer.prototype.configureUI_.call(context);
  assert.deepEqual(Array.from(configured.bigButtons), ['play_pause']);
  assert.deepEqual(Array.from(configured.controlPanelElements), ['remote']);
  assert.equal(configured.addBigPlayButton, undefined);
  assert.equal(options.ui_configuration.addBigPlayButton, true);
  assert.deepEqual(options.ui_configuration.controlPanelElements, ['airplay']);
});

test('legacy DRM robustness strings are normalized without mutating customer options', () => {
  let configured;
  const options = { player_configurations: { drm: { advanced: {
    'com.widevine.alpha': { audioRobustness: 'SW_SECURE_CRYPTO' }
  } } } };
  const context = {
    options_: options,
    player_: { resetConfiguration() {}, configure: (config) => { configured = config; } }
  };
  HPlayer.prototype.configurePlayer_.call(context);
  assert.deepEqual(Array.from(configured.drm.advanced['com.widevine.alpha'].audioRobustness), ['SW_SECURE_CRYPTO']);
  assert.equal(options.player_configurations.drm.advanced['com.widevine.alpha'].audioRobustness, 'SW_SECURE_CRYPTO');
});

test('reconfiguring the UI also translates legacy options', () => {
  let configured;
  const context = { ui_: { configure: (config) => { configured = config; } } };
  HPlayer.prototype.reConfigureUI.call(context, { addBigPlayButton: true, overflowMenuButtons: ['airplay'] });
  assert.deepEqual(Array.from(configured.bigButtons), ['play_pause']);
  assert.deepEqual(Array.from(configured.overflowMenuButtons), ['remote']);
});
