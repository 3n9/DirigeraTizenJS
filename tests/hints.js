'use strict';
// Footer key hints and the top bar's connection chip (js/hints.js).
const assert = require('assert');
const Hints = require('../js/hints.js');

const view = fields => Object.assign({ page: 'home', region: 'tabs', editing: null }, fields);
const hint = (fields, hasTree, section) => Hints.hintText(view(fields), !!hasTree, section || null);

assert.strictEqual(hint({ editing: 'location', page: 'settings', region: 'content' }), 'OK: save · Back: cancel');
assert.strictEqual(hint({ region: 'forecast' }), 'Arrows: choose a day · Back/OK: weather card');
assert.strictEqual(hint({ region: 'weather' }), 'OK: 14-day forecast · Right: devices · Up/Back: menu');
assert.strictEqual(hint({ region: 'light' }), 'Up/Down: choose · Left/Right: adjust · OK: on/off · Back: close');
assert(/hold OK or ▶❚❚: light settings/.test(hint({ region: 'content' })), 'Home tiles name the long press');
assert.strictEqual(hint({}), 'Left/Right: menu · Down: weather · OK: minimal view · Back: exit');
assert.strictEqual(hint({ page: 'settings' }), 'Left/Right: menu · Down: choices · OK: select · Back: Home');

assert(/Back: Home$/.test(hint({ page: 'dirigera' })), 'Dirigera menu names Home as the Back destination');

// The details panel: Settings sections, the Dirigera tree, and plain scrolling panels.
assert.strictEqual(
    hint({ page: 'settings', region: 'panel' }, true, 'clock'),
    'Up/Down: move · OK: change · Left/Back: choices'
);
assert(/OK: use this theme/.test(hint({ page: 'settings', region: 'panel' }, true, 'theme')));
assert.strictEqual(
    hint({ page: 'settings', region: 'panel' }, true, 'wallpaper'),
    'Up/Down: move · OK: choose wallpaper or change intensity · Left/Back: choices'
);
assert.strictEqual(
    hint({ page: 'dirigera', region: 'panel' }, true),
    'Up/Down: move · OK/Right: open · Left: close · Back: choices'
);
assert.strictEqual(
    hint({ page: 'diagnostics', region: 'panel' }),
    'Up/Down: scroll · CH▲/▼: page · Left/Back: choices'
);

// The choices list names what Right opens on each page, and where Back goes.
assert.strictEqual(
    hint({ page: 'diagnostics', region: 'content' }),
    'Up/Down: move · CH▲/▼: page · OK: select · Right: log · Back: Dirigera'
);
assert(/Right: rooms and devices · Back: menu$/.test(hint({ page: 'dirigera', region: 'content' })));
assert(/Right: options · Back: menu$/.test(hint({ page: 'settings', region: 'content' }, false, 'theme')));
assert.strictEqual(
    hint({ page: 'settings', region: 'content' }),
    'Up/Down: move · CH▲/▼: page · OK: select · Back: menu',
    'a Settings row without a section has nothing to the right'
);

// Connection chip.
const state = (settings, pairing, error) => ({
    settings,
    pairing: { phase: pairing || 'idle' },
    deviceSync: { error: error || null }
});
assert.deepStrictEqual(Hints.modeText({ preview: true }, state({})), ['Sample data · browser preview', 'busy']);
assert.deepStrictEqual(Hints.modeText({}, state({ token: 't' }, 'waiting')), ['Pairing', 'busy']);
assert.deepStrictEqual(Hints.modeText({}, state({ token: 't' }, 'idle', 'NETWORK')), ['Hub unavailable', 'off']);
assert.deepStrictEqual(Hints.modeText({}, state({ token: 't' })), ['Hub connected', 'ok']);
assert.deepStrictEqual(Hints.modeText({}, state({ token: null }, 'idle', 'NETWORK')), ['Not paired', 'off']);

console.log('Hint tests passed');
