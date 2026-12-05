const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const babel = require('@babel/core');

class FakeElement {
  constructor() {
    this.children = [];
    this.listeners = new Map();
    this.style = {};
    this.attributes = new Map();
    const classes = new Set();
    this.classList = {
      add: (value) => classes.add(value),
      remove: (value) => classes.delete(value),
      contains: (value) => classes.has(value),
      toggle: (value) => classes.has(value) ? classes.delete(value) : classes.add(value)
    };
    this.selectors = new Map();
  }
  appendChild(child) { this.children.push(child); child.parent = this; }
  remove() {
    if (this.parent) this.parent.children.splice(this.parent.children.indexOf(this), 1);
  }
  setAttribute(name, value) { this.attributes.set(name, value); }
  removeAttribute(name) { this.attributes.delete(name); }
  contains(element) { return this === element || this.children.some((child) => child.contains(element)); }
  querySelector(selector) {
    return this.selectors.get(selector) || this.children.map((child) => child.querySelector(selector)).find(Boolean) || null;
  }
  querySelectorAll(selector) {
    if (selector === 'div.playlist-video-row') return this.children;
    if (selector === 'div.playlist-video-card') return this.children.map((row) => row.children[0]);
    return [];
  }
  insertAdjacentHTML(position, html) {
    if (html === 'popup') {
      for (const selector of ['.redirect-video-card', '.redirect-video-card-title', '#h_player-redirect-seconds', '#h_player-redirect-clock']) {
        this.selectors.set(selector, new FakeElement());
      }
    } else {
      const row = new FakeElement();
      row.card = new FakeElement();
      this.appendChild(row);
    }
  }
  fire(type, event) { this.listeners.get(type)?.(event); }
}

function setup() {
  const timers = new Map();
  let nextTimer = 0;
  let factory;
  class ShakaElement {
    constructor(parent, controls) {
      this.parent = parent;
      this.controls = controls;
      this.player = controls.getPlayer();
      this.video = controls.video;
      this.registeredListeners = [];
      this.eventManager = { listen: (target, type, callback) => {
        target.listeners.set(type, callback);
        this.registeredListeners.push([target, type, callback]);
      } };
    }
    release() {
      for (const [target, type, callback] of this.registeredListeners) {
        if (target.listeners.get(type) === callback) target.listeners.delete(type);
      }
      this.released = true;
    }
  }
  const shaka = { ui: { Element: ShakaElement, Controls: { registerElement: (name, value) => { factory = value; } } } };
  const filename = path.join(__dirname, '../src/js/features/playlist.js');
  const code = babel.transformSync(fs.readFileSync(filename, 'utf8'), {
    filename, babelrc: false, configFile: false,
    presets: [['@babel/preset-env', { targets: { node: 'current' } }]]
  }).code;
  const sandbox = {
    exports: {}, module: { exports: {} }, Event, console,
    document: { createElement: () => new FakeElement() },
    require: (name) => {
      if (name.startsWith('shaka-player')) return shaka;
      if (name === '../hPlayer') return { __esModule: true, default: { LOAD_ASSET: 'load-asset' } };
      return {
        createHTMLElement: () => new FakeElement(),
        createButton: () => new FakeElement(),
        createPlayAndStopButtons: () => ({ playButtonElement: new FakeElement(), stopButtonElement: new FakeElement() }),
        createNextVideoPopupDialog: () => {
          const element = new FakeElement();
          for (const selector of ['.redirect-video-card', '.redirect-video-card-title', '#h_player-redirect-seconds', '#h_player-redirect-clock']) {
            element.selectors.set(selector, new FakeElement());
          }
          return element;
        }
      };
    },
    setInterval: (callback) => { const id = ++nextTimer; timers.set(id, { callback, type: 'interval' }); return id; },
    setTimeout: (callback) => { const id = ++nextTimer; timers.set(id, { callback, type: 'timeout' }); return id; },
    clearInterval: (id) => timers.delete(id),
    clearTimeout: (id) => timers.delete(id)
  };
  vm.runInNewContext(code, sandbox, { filename });

  function create(config) {
    const parent = new FakeElement();
    const player = new FakeElement();
    player.playlist = config;
    const video = new FakeElement();
    const container = new FakeElement();
    const videoContainer = new FakeElement();
    const events = [];
    const controls = { getPlayer: () => player, getControlsContainer: () => container, getVideoContainer: () => videoContainer, video, dispatchEvent: (event) => events.push(event) };
    const feature = factory.create(parent, controls);
    return { feature, parent, player, video, container, videoContainer, events };
  }
  return { create, timers };
}

function config(overrides = {}) {
  return {
    withPlaylist: true, withNextVideoPopup: true, loop: false, auto_second: 5,
    videos: [
      { title: 'First', source: 'first.mpd', thumbnail: 'first.jpg', thumbnailOnHover: 'first.gif' },
      { title: 'Second', source: 'second.mpd', thumbnail: 'second.jpg', drmUrl: 'license' }
    ],
    ...overrides
  };
}

test('playlists isolate highlights, hover, countdowns and stop actions', () => {
  const { create, timers } = setup();
  const first = create(config());
  const second = create(config({ auto_second: 9 }));
  first.video.fire('ended');
  second.video.fire('ended');
  assert.equal(timers.size, 4);
  first.feature.nextVideoPopupStopButton.fire('click');
  assert.equal(timers.size, 2);
  assert.equal(second.feature.nextVideoPopupTimerClockElement.style.display, 'block');
  first.feature.playListDialogContainer_.children[1].fire('click');
  assert.equal(first.events[0].asset.source, 'second.mpd');
  assert.equal(first.events[0].asset.drmUrl, 'license');
  assert.equal(second.feature.playListDialogContainer_.children[0].classList.contains('h_player-highlight-current-video'), true);
  first.feature.playListDialogContainer_.children[0].children[0].fire('mouseenter');
  assert.equal(first.feature.playListDialogContainer_.children[0].children[0].style.backgroundImage, 'url("first.gif")');
  assert.equal(second.feature.playListDialogContainer_.children[0].children[0].style.backgroundImage, 'url("first.jpg")');
});

test('unload and release cancel only the owning playlist timers and restore controls', () => {
  const { create, timers } = setup();
  const first = create(config());
  const second = create(config());
  first.video.fire('ended');
  second.video.fire('ended');
  first.player.fire('unloading');
  assert.equal(timers.size, 2);
  assert.equal(first.container.style.pointerEvents, 'all');
  assert.equal(first.feature.nextVideoPopUpContainer_.classList.contains('h_player-hidden'), true);
  assert.equal(first.feature.nextVideoPopUpContainer_.hidden, true);
  second.feature.release();
  assert.equal(timers.size, 0);
  assert.equal(second.container.style.pointerEvents, 'all');
  assert.equal(second.parent.children.length, 0);
  assert.equal(second.videoContainer.children.length, 0);
  assert.equal(second.feature.released, true);
  second.video.fire('ended');
  assert.equal(timers.size, 0);
});

test('looping popup advances to the first video both manually and automatically', () => {
  const { create, timers } = setup();
  const player = create(config({ loop: true }));
  player.feature.selectedVideoIndex = 1;
  player.video.fire('ended');
  assert.equal(player.feature.nextVideoCardTitleElement_.textContent, 'First');
  player.feature.nextVideoPopupPlayButton.fire('click');
  assert.equal(player.events[0].asset.source, 'first.mpd');
  assert.equal(player.feature.selectedVideoIndex, 0);
  assert.equal(timers.size, 0);
  player.feature.selectedVideoIndex = 1;
  player.video.fire('ended');
  [...timers.values()].find((timer) => timer.type === 'timeout').callback();
  assert.equal(player.events[1].asset.source, 'first.mpd');
  assert.equal(player.feature.selectedVideoIndex, 0);
  assert.equal(timers.size, 0);
});

test('playlist works without its list UI and stops at the last item when loop is disabled', () => {
  const { create, timers } = setup();
  const player = create(config({ withPlaylist: false, withNextVideoPopup: false }));
  player.video.fire('ended');
  assert.equal(player.events[0].asset.source, 'second.mpd');
  player.video.fire('ended');
  assert.equal(player.events.length, 1);
  assert.equal(timers.size, 0);
});

test('popup works without list UI and stop allows manual playback later', () => {
  const { create, timers } = setup();
  const player = create(config({ withPlaylist: false }));
  player.video.fire('ended');
  player.feature.nextVideoPopupStopButton.fire('click');
  assert.equal(timers.size, 0);
  assert.equal(player.events.length, 0);
  player.feature.nextVideoPopupPlayButton.fire('click');
  assert.equal(player.events[0].asset.source, 'second.mpd');
  assert.equal(player.feature.selectedVideoIndex, 1);
});

test('playlist rows support keyboard selection and are not tabbable when closed', () => {
  const { create } = setup();
  const player = create(config());
  const rows = player.feature.playListDialogContainer_.children;
  assert.equal(rows[1].attributes.get('role'), 'button');
  assert.equal(rows[1].attributes.get('tabindex'), '-1');
  assert.equal(player.feature.playListDialogContainer_.hidden, true);
  player.feature.openModal();
  assert.equal(player.feature.playListDialogContainer_.hidden, false);
  assert.equal(rows[1].attributes.get('tabindex'), '0');
  assert.equal(player.feature.playlistButton_.attributes.get('aria-expanded'), 'true');
  let prevented = false;
  rows[1].fire('keydown', { key: ' ', preventDefault: () => { prevented = true; } });
  assert.equal(prevented, true);
  assert.equal(player.events[0].asset.source, 'second.mpd');
  assert.equal(rows[1].attributes.get('aria-current'), 'true');
  assert.equal(rows[0].attributes.has('aria-current'), false);
  player.feature.openModal();
  assert.equal(player.feature.playListDialogContainer_.hidden, true);
  assert.equal(rows[1].attributes.get('tabindex'), '-1');
  assert.equal(player.feature.playlistButton_.attributes.get('aria-expanded'), 'false');
});
