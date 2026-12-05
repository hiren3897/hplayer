const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const babel = require('@babel/core');

const filename = path.join(__dirname, '../src/js/qoePredictor/P1203DataCollector.js');
const compiled = babel.transformSync(fs.readFileSync(filename, 'utf8'), {
  filename, babelrc: false, configFile: false,
  presets: [['@babel/preset-env', { targets: { node: 'current' } }]]
}).code;
const sandbox = { exports: {}, module: { exports: {} }, window: { screen: { width: 1280, height: 720 } }, console };
vm.runInNewContext(compiled, sandbox, { filename });

test('buffering at zero is finalized once on unload and listeners are removed', () => {
  const listeners = new Map();
  const player = {
    addEventListener: (type, callback) => listeners.set(type, callback),
    removeEventListener: (type, callback) => {
      if (listeners.get(type) === callback) listeners.delete(type);
    }
  };
  const video = { currentTime: 0 };
  const collector = new sandbox.exports.P1203DataCollector(player, video);
  listeners.get('buffering')({ buffering: true });
  video.currentTime = 2;
  listeners.get('buffering')({ buffering: true });
  video.currentTime = 3;
  listeners.get('unloading')();
  listeners.get('unloading')();
  assert.deepEqual(JSON.parse(JSON.stringify(collector.getReport().I23.stalling)), [{ start: 0, duration: 3 }]);
  collector.destroy();
  assert.equal(listeners.size, 0);
});
