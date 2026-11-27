'use strict';
// Browser engine text for Diagnostics (js/engine.js).
const assert = require('assert');
const Engine = require('../js/engine.js');

// A fake global object with the features of a given Chromium release.
const fn = () => {};
const chrome63 = {
    Array: { prototype: {} },
    String: { prototype: {} },
    Promise: { prototype: { finally: fn } },
    Object: {}
};
const chrome69 = {
    Array: { prototype: { flat: fn } },
    String: { prototype: { trimStart: fn } },
    Promise: { prototype: { finally: fn } },
    Object: {}
};
const chrome71 = Object.assign({}, chrome69);
chrome71.globalThis = chrome71;

assert.strictEqual(Engine.chromiumEstimate(chrome63), 'Chromium 63–65 (feature check)', 'Tizen 5');
assert.strictEqual(Engine.chromiumEstimate(chrome69), 'Chromium 69–70 (feature check)');
assert.strictEqual(Engine.chromiumEstimate(chrome71), 'Chromium 71–72 (feature check)');
assert.strictEqual(Engine.chromiumEstimate({ Array: { prototype: { at: fn } } }), 'Chromium 92+ (feature check)');
assert.strictEqual(Engine.chromiumEstimate({}), 'Chromium older than 63 (feature check)');

const tizenAgent =
    'Mozilla/5.0 (SMART-TV; LINUX; Tizen 5.0) AppleWebKit/537.36 (KHTML, like Gecko) Version/5.0 TV Safari/537.36';
assert.strictEqual(Engine.describe(tizenAgent, chrome63), 'Chromium 63–65 (feature check) · Tizen 5.0');
assert.strictEqual(
    Engine.describe('Mozilla/5.0 Chrome/120.0.1.2 Safari/537.36', {}),
    'Chrome 120.0.1.2',
    'a named version wins'
);
assert.strictEqual(Engine.describe('', chrome63), 'Chromium 63–65 (feature check)');

console.log('Engine tests passed');
