'use strict';
// Remote-control navigation (js/nav.js), one region at a time. Pure: no DOM.
const assert = require('assert');
const Nav = require('../js/nav.js');
const Themes = require('../js/themes.js');

const K = Nav.KEY;

// ---------- tabs and lists ----------
let view = Nav.initialView();
assert.strictEqual(Nav.handleKey(view, K.LEFT, 0).view.page, 'dirigera', 'Left wraps to the last tab');
assert.strictEqual(Nav.handleKey(view, K.DOWN, 0).view.region, 'weather', 'weather remains reachable without devices');
assert.strictEqual(Nav.handleKey(view, K.BACK, 0).effect, 'quit');
[K.BACK, K.ESC].forEach(code => {
    [1, 2].forEach(index => {
        const tab = Nav.selectTab({ ...Nav.initialView(), rowIndex: 4 }, index);
        const result = Nav.handleKey(tab, code, 3);
        assert.deepStrictEqual(
            [result.view.page, result.view.region, result.view.tabIndex, result.effect],
            ['home', 'tabs', 0, null],
            'Back/Escape on Settings or Dirigera returns focus to Home without quitting'
        );
        assert.strictEqual(result.view.rowIndex, 4, 'returning Home preserves its remembered tile');
    });
});
assert.strictEqual(Nav.handleKey(view, 49, 0), null, 'unhandled keys keep browser defaults');
view = Nav.handleKey(Nav.selectTab(view, 1), K.DOWN, 3).view;
assert.deepStrictEqual([view.region, view.rowIndex], ['content', 0]);
view = Nav.handleKey(Nav.handleKey(Nav.handleKey(view, K.DOWN, 3).view, K.DOWN, 3).view, K.DOWN, 3).view;
assert.strictEqual(view.rowIndex, 2, 'Down stops at the last row');
assert.strictEqual(Nav.handleKey(view, K.ENTER, 3).effect, 'activate');
assert.strictEqual(Nav.handleKey(view, K.BACK, 3).view.region, 'tabs');
assert.strictEqual(Nav.handleKey(Nav.showPage(view, 'diagnostics'), K.BACK, 3).view.page, 'dirigera');
assert.strictEqual(Nav.handleKey({ ...view, editing: 'location' }, K.DOWN, 3), null, 'text entry owns the keys');
const remembered = Nav.selectTab(Nav.selectTab({ ...view, rowIndex: 2 }, 2), 1);
assert.strictEqual(remembered.rowIndex, 2, 'each tab remembers its focused row');
assert.strictEqual(Nav.handleKey(remembered, K.DOWN, 5).view.rowIndex, 2, 'Down returns to the remembered row');
assert.strictEqual(Nav.handleKey(remembered, K.DOWN, 2).view.rowIndex, 1, 'a remembered row past the end is clamped');
assert.strictEqual(Nav.selectTab({ ...remembered, rowIndex: 4 }, 2).rowIndex, 0, 'a new page starts at the top');
const fromDiagnostics = Nav.showPage(
    Nav.showPage({ ...Nav.selectTab(Nav.initialView(), 2), rowIndex: 7 }, 'diagnostics'),
    'dirigera'
);
assert.strictEqual(fromDiagnostics.rowIndex, 7, 'returning from Diagnostics restores the Dirigera row');
assert.strictEqual(
    Nav.handleKey({ ...remembered, region: 'content', rowIndex: 1 }, K.CHANNEL_DOWN, 20).view.rowIndex,
    6
);
assert.strictEqual(
    Nav.handleKey({ ...remembered, region: 'content', rowIndex: 3 }, K.CHANNEL_DOWN, 5).view.rowIndex,
    4
);
assert.strictEqual(Nav.handleKey({ ...remembered, region: 'content', rowIndex: 3 }, K.PAGE_UP, 5).view.rowIndex, 0);
const panelView = Nav.handleKey(view, K.RIGHT, 3).view;
assert.strictEqual(panelView.region, 'panel', 'Right moves from the choices to the details panel');
assert.strictEqual(Nav.handleKey(panelView, K.DOWN, 3).effect, 'scrollDown');
assert.strictEqual(Nav.handleKey(panelView, K.UP, 3).effect, 'scrollUp');
assert.strictEqual(Nav.handleKey(panelView, K.CHANNEL_UP, 3).effect, 'pageUp');
assert.strictEqual(Nav.handleKey(panelView, K.LEFT, 3).view.region, 'content');
assert.strictEqual(Nav.handleKey(panelView, K.BACK, 3).view.region, 'content');
assert.strictEqual(Nav.handleKey(Nav.showPage(panelView, 'diagnostics'), K.RIGHT, 3).view.region, 'panel');

// ---------- theme gallery (panel cards) ----------
const cards = Themes.buildCards('fox-nordfox');
// gallery navigation: one line per group, spatial Up/Down
const gallery = (index, code) =>
    Nav.handleKey({ ...Nav.initialView(), page: 'settings', region: 'panel', panelIndex: index }, code, 5, null, cards);
assert.strictEqual(gallery(0, K.DOWN).view.panelIndex, 3, 'Down from Midnight reaches Metro Cobalt');
assert.strictEqual(
    gallery(11, K.DOWN).view.panelIndex,
    13,
    'Down from the third Glass card goes to the nearest Kanagawa card'
);
assert.strictEqual(gallery(0, K.RIGHT).view.panelIndex, 1);
assert.strictEqual(gallery(2, K.RIGHT).view.panelIndex, 2, 'Right stops at the end of a group');
assert.strictEqual(gallery(0, K.LEFT).view.region, 'content', 'Left from the first card returns to the choices');
assert.strictEqual(gallery(0, K.UP).view.region, 'panel');
assert.strictEqual(gallery(0, K.CHANNEL_DOWN).view.panelIndex, 9, 'Channel Down jumps three groups');
assert.strictEqual(gallery(1, K.ENTER).effect, 'activateNode');

// ---------- Home ----------
// spatial navigation: two scene chips, a room with four devices (two lines), a room with one
const at = (line, column) => ({ line, x: (column + 0.5) / 3 });
const layout = [at(0, 0), at(0, 1), at(1, 0), at(1, 1), at(1, 2), at(2, 0), at(3, 0)];
const grid = (index, code) =>
    Nav.handleKey({ ...Nav.initialView(), region: 'content', rowIndex: index }, code, layout.length, layout);
assert.strictEqual(grid(0, K.RIGHT).view.rowIndex, 1);
assert.strictEqual(grid(1, K.RIGHT).view.rowIndex, 1, 'Right stops at the end of a line');
assert.strictEqual(grid(3, K.LEFT).view.rowIndex, 2);
assert.strictEqual(grid(2, K.LEFT).view.region, 'weather', 'Left from the start of a line reaches weather');
assert.strictEqual(grid(4, K.DOWN).view.rowIndex, 5, 'Down to a shorter line goes to its nearest tile');
assert.strictEqual(grid(5, K.DOWN).view.rowIndex, 6, 'Down crosses into the next room');
assert.strictEqual(grid(6, K.DOWN).view.rowIndex, 6);
assert.strictEqual(grid(4, K.UP).view.rowIndex, 1, 'Up picks the scene chip closest in position');
assert.strictEqual(grid(0, K.UP).view.region, 'tabs');
assert.strictEqual(grid(3, K.CHANNEL_UP).effect, 'adjustUp');
assert.strictEqual(grid(3, K.ENTER).effect, 'activate');
assert.strictEqual(grid(3, K.PLAY_PAUSE).effect, 'settings', 'Play/Pause asks for the settings of the focused tile');
assert.strictEqual(Nav.gridMove(layout, 0, K.LEFT), -1);
// light settings (hold OK on a light)
const LIGHT_ROWS = ['power', 'brightness', 'warmth'];
const lightView = Nav.openLight({ ...Nav.initialView(), region: 'content' }, 'lamp', LIGHT_ROWS);
assert.deepStrictEqual(
    [lightView.region, lightView.lightId, lightView.lightRow],
    ['light', 'lamp', 1],
    'opens on brightness'
);
assert.strictEqual(Nav.openLight(Nav.initialView(), 'plug', ['power']).lightRow, 0);
const lightKey = (view, code) => Nav.handleKey(view, code, layout.length, layout, LIGHT_ROWS);
assert.strictEqual(lightKey(lightView, K.RIGHT).effect, 'lightUp');
assert.strictEqual(lightKey(lightView, K.LEFT).effect, 'lightDown');
assert.strictEqual(lightKey(lightView, K.CHANNEL_DOWN).effect, 'lightDown');
assert.strictEqual(lightKey(lightView, K.DOWN).view.lightRow, 2);
assert.strictEqual(lightKey({ ...lightView, lightRow: 2 }, K.DOWN).view.lightRow, 2);
assert.strictEqual(lightKey(lightView, K.UP).view.lightRow, 0);
assert.strictEqual(lightKey({ ...lightView, lightRow: 0 }, K.RIGHT).effect, null, 'power has nothing to adjust');
assert.strictEqual(lightKey(lightView, K.ENTER).effect, 'lightToggle', 'OK switches the light from any row');
assert.strictEqual(lightKey(lightView, K.BACK).view.region, 'content');
const weatherView = Nav.handleKey(Nav.initialView(), K.DOWN, layout.length, layout).view;
assert.strictEqual(Nav.handleKey(weatherView, K.RIGHT, layout.length, layout).view.region, 'content');
assert.strictEqual(Nav.handleKey(weatherView, K.ENTER, layout.length, layout).view.region, 'forecast');
const forecastView = { ...weatherView, region: 'forecast' };
const forecastKey = (index, code, info) =>
    Nav.handleKey(
        { ...forecastView, forecastIndex: index },
        code,
        layout.length,
        layout,
        info || { days: 14, indoor: false }
    ).view.forecastIndex;
assert.strictEqual(forecastKey(0, K.DOWN), 1);
assert.strictEqual(forecastKey(6, K.DOWN), 6, 'Down stops at the end of a column');
assert.strictEqual(forecastKey(3, K.RIGHT), 10);
assert.strictEqual(forecastKey(10, K.LEFT), 3);
assert.strictEqual(forecastKey(3, K.RIGHT, { days: 9, indoor: false }), 8, 'a short second column takes its last day');
assert.strictEqual(forecastKey(3, K.RIGHT, { days: 7, indoor: false }), 3, 'no second column');
assert.strictEqual(forecastKey(0, K.UP), 0);
assert.strictEqual(
    forecastKey(7, K.UP, { days: 14, indoor: true }),
    -1,
    'Up from the top row reaches the indoor strip'
);
assert.strictEqual(forecastKey(-1, K.DOWN, { days: 14, indoor: true }), 0);
assert.strictEqual(
    Nav.handleKey(forecastView, 49, layout.length, layout, { days: 14 }),
    null,
    'other keys pass through'
);
assert.strictEqual(Nav.handleKey(forecastView, K.BACK, layout.length, layout).view.region, 'weather');

// ---------- edge cases ----------
// Without days the indoor strip has the focus (ForecastDetails clamps the index), and arrows stay.
assert.strictEqual(forecastKey(0, K.DOWN, { days: 0, indoor: true }), 0, 'the stored index is left alone');
assert.strictEqual(forecastKey(-1, K.DOWN, { days: 0, indoor: true }), -1);
assert.strictEqual(forecastKey(-1, K.UP, { days: 14, indoor: true }), -1, 'nothing above the strip');
assert.strictEqual(
    Nav.handleKey({ ...forecastView, forecastIndex: 3 }, K.ENTER, 0, null, { days: 14 }).view.region,
    'weather',
    'OK closes the forecast too'
);
assert.strictEqual(
    Nav.handleKey(forecastView, K.DOWN, 0, null, null).view.forecastIndex,
    forecastView.forecastIndex,
    'a missing forecast summary is treated as no days'
);
const singleRow = Nav.openLight(Nav.initialView(), 'plug', ['power']);
assert.strictEqual(Nav.handleKey(singleRow, K.DOWN, 0, null, ['power']).view.lightRow, 0, 'one row: Down stays');
assert.strictEqual(Nav.handleKey(singleRow, K.RIGHT, 0, null, ['power']).effect, null, 'power has nothing to adjust');
assert.strictEqual(Nav.handleKey(singleRow, 49, 0, null, ['power']), null);
assert.strictEqual(Nav.handleKey(weatherView, K.RIGHT, 0, []), null, 'no tiles: Right is not handled');
assert.strictEqual(Nav.handleKey(weatherView, K.BACK, 0).view.region, 'tabs');
const plainPanel = { ...Nav.initialView(), page: 'diagnostics', region: 'panel' };
assert.strictEqual(Nav.handleKey(plainPanel, K.CHANNEL_DOWN, 3, null, []).effect, 'pageDown');
assert.deepStrictEqual(
    Nav.handleKey(plainPanel, K.ENTER, 3, null, []),
    { view: plainPanel, effect: null },
    'OK in a text panel does nothing'
);
assert.strictEqual(
    Nav.handleKey({ ...Nav.initialView(), page: 'settings' }, K.DOWN, 0).view.region,
    'tabs',
    'Down on a tab without rows stays in the menu'
);
assert.strictEqual(
    Nav.handleKey({ ...Nav.initialView(), page: 'diagnostics', region: 'tabs' }, K.BACK, 0).view.page,
    'dirigera'
);

console.log('Navigation tests passed');
