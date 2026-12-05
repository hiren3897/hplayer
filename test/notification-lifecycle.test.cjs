const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const babel = require('@babel/core');

class Element extends EventTarget {
  constructor() {
    super();
    this.children = [];
    this.classList = { add() {} };
  }
  appendChild(child) {
    this.children.push(child);
    child.parent = this;
  }
  removeChild(child) {
    const index = this.children.indexOf(child);
    assert.notEqual(index, -1);
    this.children.splice(index, 1);
    child.parent = null;
  }
  remove() {
    if (this.parent) this.parent.removeChild(this);
  }
}

function compile(file, dependencies, globals = {}) {
  const filename = path.join(__dirname, '../src/js/notification', file);
  const code = babel.transformSync(fs.readFileSync(filename, 'utf8'), {
    filename, babelrc: false, configFile: false,
    presets: [['@babel/preset-env', { targets: { node: 'current' } }]]
  }).code;
  const sandbox = { exports: {}, module: { exports: {} }, require: (name) => dependencies[name], Event, ...globals };
  vm.runInNewContext(code, sandbox, { filename });
  return sandbox.exports;
}

function setup() {
  const timers = new Map();
  let nextTimer = 0;
  let nextId = 0;
  class Notification {
    constructor(title, style, message, actions, container) {
      this.id_ = ++nextId;
      this.container_ = new Element();
    }
    createTemplate() { return this.container_; }
    getNotificationId() { return this.id_; }
  }
  const { NotificationService } = compile('notificationService.js', {
    '../util/domUtils': { createHTMLElement: () => new Element() },
    './notification': { Notification }
  }, {
    setTimeout: (callback) => { const id = ++nextTimer; timers.set(id, callback); return id; },
    clearTimeout: (id) => timers.delete(id)
  });
  const video = new Element();
  const controls = new Element();
  controls.getVideoContainer = () => video;
  const service = new NotificationService(controls);
  const show = () => {
    const event = new Event(NotificationService.LOAD_NOTIFICATION);
    event.notificationConfig = { title: 'Test', style: 'info', message: 'Hello', seconds: 2 };
    controls.dispatchEvent(event);
  };
  return { NotificationService, service, controls, video, timers, show };
}

test('closing a notification cancels only its own timer', () => {
  const { NotificationService, service, controls, timers, show } = setup();
  show();
  show();
  const [first, second] = service.getActiveNotifications();
  const close = new Event(NotificationService.CLOSE);
  close.id = first.id_;
  service.notificationsContainer_.dispatchEvent(close);
  assert.equal(service.getActiveNotifications().length, 1);
  assert.equal(service.getActiveNotifications()[0], second);
  assert.equal(timers.size, 1);
  assert.equal(controls.getVideoContainer().children.length, 1);
});

test('destroying during a loaded event cancels the notification timer', () => {
  const { NotificationService, service, controls, timers, show } = setup();
  controls.addEventListener(NotificationService.NOTIFICATION_LOADED, () => {
    service.destroy(service.getActiveNotifications()[0].id_);
  });
  show();
  assert.equal(service.getActiveNotifications().length, 0);
  assert.equal(timers.size, 0);
});

test('release removes listeners, notifications and timers', () => {
  const { service, video, timers, show } = setup();
  show();
  show();
  const container = service.notificationsContainer_;
  service.release();
  assert.equal(timers.size, 0);
  assert.equal(video.children.length, 0);
  assert.equal(service.getActiveNotifications().length, 0);
  show();
  container.dispatchEvent(new Event('notification_close'));
  assert.equal(service.getActiveNotifications().length, 0);
  assert.equal(timers.size, 0);
});

test('notifications created in the same millisecond have distinct IDs', () => {
  const { Notification } = compile('notification.js', {
    '../util/domUtils': {},
    './notificationService': { NotificationService: {} }
  }, { Date: { now: () => 12345 } });
  const first = new Notification('First', 'info', 'Hello');
  const second = new Notification('Second', 'info', 'Hello');
  assert.notEqual(first.getNotificationId(), second.getNotificationId());
});
