/* Dependency-free state and browser-preview smoke tests. */
'use strict';
var assert = require('assert');
var fs = require('fs');
var path = require('path');
var vm = require('vm');
var root = path.join(__dirname, '..');
var Model = require('../js/model.js');

assert.deepStrictEqual(Model.normalize({}), {
  address: '', fingerprint: null, token: null, location: '', wallpaper: 'midnight'
});
var pin = new Array(65).join('a');
var oldState = Model.normalize({ address: '192.168.1.20', fingerprint: pin, token: 'old-token' });
assert.strictEqual(oldState.address, '192.168.1.20');
assert.strictEqual(oldState.fingerprint, pin.toUpperCase());
assert.strictEqual(oldState.token, null);
assert.strictEqual(JSON.stringify(Model.publicState(oldState)).indexOf('old-token'), -1);
assert.strictEqual(Model.normalize({ token: 'orphan', wallpaper: 'invalid' }).token, null);
assert.strictEqual(Model.normalize({ location: '  Test city  ', wallpaper: 'ocean' }).location, 'Test city');
assert.strictEqual(Model.move(0, -1, 3), 2);
assert.strictEqual(Model.backTarget('diagnostics', 'content'), 'dirigera');
assert.strictEqual(Model.backTarget('settings', 'content'), 'tabs');
assert.strictEqual(Model.backTarget('home', 'tabs'), 'exit');

function Element(tag) {
  this.tagName = tag.toUpperCase();
  this.children = [];
  this.listeners = {};
  this.className = '';
  this.textContent = '';
  this.value = '';
  this.id = '';
}
Element.prototype.appendChild = function (child) { this.children.push(child); return child; };
Element.prototype.setAttribute = function () {};
Element.prototype.addEventListener = function (name, fn) { this.listeners[name] = fn; };
Element.prototype.focus = function () {};
Element.prototype.blur = function () { if (this.listeners.blur) this.listeners.blur(); };
Element.prototype.scrollIntoView = function () {};
Object.defineProperty(Element.prototype, 'innerHTML', {
  set: function () { this.children = []; }, get: function () { return ''; }
});

var nodes = {};
['tabs', 'mode', 'page-heading', 'content', 'hint', 'toast'].forEach(function (id) {
  nodes[id] = new Element('div');
  nodes[id].id = id;
});
var document = {
  body: new Element('body'),
  listeners: {},
  createElement: function (tag) { return new Element(tag); },
  getElementById: function (id) {
    if (nodes[id]) return nodes[id];
    return find(function (node) { return node.id === id; });
  },
  querySelector: function (selector) {
    if (selector === '.row.focused') return find(function (node) {
      return node.className.indexOf('row') >= 0 && node.className.indexOf('focused') >= 0;
    });
    return null;
  },
  addEventListener: function (name, fn) { this.listeners[name] = fn; }
};
function walk(node, predicate) {
  if (predicate(node)) return node;
  for (var i = 0; i < node.children.length; i++) {
    var match = walk(node.children[i], predicate);
    if (match) return match;
  }
  return null;
}
function find(predicate) {
  for (var key in nodes) if (Object.prototype.hasOwnProperty.call(nodes, key)) {
    var match = walk(nodes[key], predicate);
    if (match) return match;
  }
  return null;
}
var saved = {};
var localStorage = {
  getItem: function (key) { return saved[key] || null; },
  setItem: function (key, value) { saved[key] = value; }
};
var window = { DirigeraModel: Model, DirigeraProtocol: require('../shared/protocol.js'),
  DirigeraStore: require('../js/store.js'), DirigeraTizenPlatform: require('../js/platform/tizen.js'),
  DirigeraPreviewPlatform: require('../js/platform/preview.js'), listeners: {}, console: { log: function () {} },
  addEventListener: function (name, fn) { this.listeners[name] = fn; } };
var context = { window: window, document: document, localStorage: localStorage,
  navigator: { userAgent: 'Mozilla/5.0 (SMART-TV; Linux; Tizen 5.0) Chrome/63.0.3239.84 TV Safari/537.36' },
  console: window.console, setTimeout: setTimeout, clearTimeout: clearTimeout, XMLHttpRequest: function () {
    throw new Error('Preview must not open a hub request');
  } };
vm.runInNewContext(fs.readFileSync(path.join(root, 'js/app.js'), 'utf8'), context);
window.listeners.load();
assert.strictEqual(document.body.className, 'wallpaper-midnight');
assert(/SAMPLE DATA/.test(nodes.mode.textContent));

function key(code, target) {
  var event = { keyCode: code, target: target || null, preventDefault: function () {}, stopPropagation: function () {} };
  if (target) target.listeners.keydown(event);
  else document.listeners.keydown(event);
}
function tab(name) {
  return find(function (node) { return node.className.indexOf('tab') >= 0 && node.textContent === name; });
}
function row(name) {
  return find(function (node) { return node.className.indexOf('row') >= 0 &&
    node.children[0] && node.children[0].textContent === name; });
}

key(39); // Settings
assert.strictEqual(tab('Settings').className.indexOf('selected') >= 0, true);
key(40); // Location
key(13); // Edit
var input = document.getElementById('entry');
assert(input);
input.value = '  Test city  ';
key(13, input);
assert.strictEqual(JSON.parse(saved['dirigerajs.preview.settings']).location, 'Test city');
assert.strictEqual(saved['dirigerajs.state'], undefined);
key(13); // Edit location again
input = document.getElementById('entry');
input.value = 'Discard me';
key(27, input);
assert.strictEqual(JSON.parse(saved['dirigerajs.preview.settings']).location, 'Test city');
key(40); key(40); key(13); // Ocean wallpaper
assert.strictEqual(document.body.className, 'wallpaper-ocean');
assert.strictEqual(JSON.parse(saved['dirigerajs.preview.settings']).wallpaper, 'ocean');
tab('Dirigera').listeners.click();
assert(row('Refresh rooms, devices and scenes'));
row('Diagnostics').listeners.click({ target: row('Diagnostics') });
assert(/Diagnostics/.test(nodes['page-heading'].children[0].textContent));
assert(document.getElementById('log').children.length > 0);
row('Browser-only HTTPS test').listeners.click({ target: row('Browser-only HTTPS test') });
assert(/no hub request/.test(nodes.toast.textContent));
key(10009); // Back to Dirigera
assert(/DIRIGERA hub/.test(nodes['page-heading'].children[0].textContent));
assert.strictEqual(row('Complete pairing'), null);
row('Start pairing').listeners.click({ target: row('Start pairing') });
setTimeout(function () {
  assert(/Press the action button/.test(nodes.toast.textContent));
  assert(row('Cancel pairing'));
}, 190);
setTimeout(function () {
  assert(/Sample pairing completed/.test(nodes.toast.textContent));
  assert.strictEqual(row('Cancel pairing'), null);
  assert.strictEqual(saved['dirigerajs.state'], undefined);
  console.log('UI state and browser preview tests passed');
}, 450);
