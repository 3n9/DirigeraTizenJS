'use strict';
// The Home component rendered on its own with chosen hub states (the preview's sample hub always
// has lights, so states such as "sensors only" are checked here).
const assert = require('assert');
const path = require('path');
const esbuild = require('esbuild');
const { JSDOM } = require('jsdom');
const { bundleOptions } = require('../scripts/build.js');

const root = path.join(__dirname, '..');
const entry = `
import { h, render } from 'preact';
import { Home } from './components/Home.jsx';
window.renderHome = (state, container) => render(h(Home, {
    state, tiles: [], focusedIndex: -1, weatherFocused: false, expanded: false, forecastRef: { current: null },
    onClickWeather() {}, onClickTile() {}
}), container);
`;
const options = bundleOptions({ stdin: { contents: entry, resolveDir: path.join(root, 'js'), loader: 'jsx' }, write: false });
delete options.entryPoints;
const bundle = esbuild.buildSync(options).outputFiles[0].text;

const dom = new JSDOM('<!doctype html><body></body>', { runScripts: 'outside-only', pretendToBeVisual: true });
const { window } = dom;
window.eval(bundle);

const show = state => {
    const container = window.document.createElement('div');
    window.document.body.appendChild(container);
    window.renderHome(Object.assign({
        settings: { token: 'token', location: '', timeFormat: '24', showSeconds: false },
        inventory: null, deviceSync: { error: null }, weather: null, vocTrends: {}
    }, state), container);
    return container;
};
const text = (container, selector) => {
    const node = container.querySelector(selector);
    return node ? node.textContent : null;
};

// Inventory not read yet: loading, or why it failed.
assert.strictEqual(text(show({}), '.devices-empty'), 'Loading devices…');
assert.strictEqual(text(show({ deviceSync: { error: 'down' } }), '.devices-empty'), 'Hub unavailable: down');

// A hub with only sensors: no endless "Loading devices…", and its climate warnings still show.
const sensorsOnly = show({
    inventory: { rooms: [], scenes: [], devices: [{
        id: 'air', relationId: null, name: 'ALPSTUGA', type: 'environmentSensor', roomId: null, roomName: 'Office',
        reachable: true, battery: null, canToggle: false, canDim: false, sensor: { temperature: 21, humidity: 45, co2: 1500 }
    }] }
});
assert.strictEqual(text(sensorsOnly, '.devices-empty'), 'No lights, outlets or scenes on the hub yet.');
assert.strictEqual(text(sensorsOnly, '.climate-warnings li'), 'Office CO₂ 1500 ppm · open a window now', 'warnings show without tiles');
assert.strictEqual(text(sensorsOnly, '.weather__inside .weather__stats'), 'Temperature21.0°CHumidity45%AirPoor',
    'Inside uses three sensor stat boxes');
assert.strictEqual(show({ settings: { token: 'token', location: '', timeFormat: '24', showSeconds: false,
    screenMovement: false } }).querySelector('.home').style.transform, '', 'screen movement can be disabled');

// Not paired: nothing from the hub.
assert(/Pair with your DIRIGERA hub/.test(text(show({ settings: { token: null, location: '', timeFormat: '24', showSeconds: false } }), '.devices-empty')));

// Weather: hours that have passed drop out, and a failed refresh is flagged on the old forecast.
{
    const iso = ms => new Date(ms).toISOString().slice(0, 16);
    const hour = 3600 * 1000;
    const start = Math.floor(Date.now() / hour) * hour - 5 * hour; // fetched five hours ago (UTC place)
    const forecast = {
        current: { time: iso(start), temperature: 3, apparent: 1, code: 3, isDay: true, wind: 4, humidity: 80 },
        utcOffset: 0,
        hourly: Array.from({ length: 24 }, (_, index) => ({ time: iso(start + index * hour), temperature: index, code: 3, isDay: true,
            precipitationProbability: 10 })),
        daily: [{ date: iso(start).slice(0, 10), code: 3, max: 5, min: -1 }]
    };
    const settings = { token: 'token', location: 'Vilnius', timeFormat: '24', showSeconds: false };
    const card = weather => show({ settings, weather: Object.assign({ location: 'Vilnius', place: { name: 'Vilnius' }, forecast,
        fetchedAt: start, loading: false, error: null }, weather) });
    const fresh = card({});
    const shown = Array.from(fresh.querySelectorAll('.hourly .hourly__temp')).map(node => node.textContent);
    assert.deepStrictEqual(shown, ['6°C', '7°C', '8°C', '9°C', '10°C', '11°C'], 'only hours still ahead');
    assert(/^Updated /.test(text(fresh, '.weather__updated')));
    assert.strictEqual(fresh.querySelector('.weather__updated.stale'), null);
    const failed = card({ error: 'No internet connection.' });
    assert(/^Update failed · from \d\d:\d\d$/.test(text(failed, '.weather__updated.stale')), 'an old forecast is flagged');
    assert.strictEqual(text(failed, '.weather__temp'), '3°C', 'and still shown');
}

// Synthetic geometry checks the fit/resize decisions; real font/layout sizing still needs TV verification.
async function checkFit() {
    const container = show({});
    const column = container.querySelector('.home-info');
    const weather = column.querySelector('.weather');
    let available = 800;
    Object.defineProperty(column, 'clientHeight', { get: () => available });
    column.getBoundingClientRect = () => ({ top: 100 });
    weather.getBoundingClientRect = () => ({ bottom: 100 + ({ full: 900, compact: 700, tight: 450 })[column.getAttribute('data-density')] });
    await new Promise(resolve => setTimeout(resolve, 120)); // install the resize listener
    const resize = async () => {
        window.dispatchEvent(new window.Event('resize'));
        await new Promise(resolve => setTimeout(resolve, 0));
    };
    await resize();
    assert.strictEqual(column.getAttribute('data-density'), 'compact', 'choose the least compact mode that fits');
    available = 500;
    await resize();
    assert.strictEqual(column.getAttribute('data-density'), 'tight', 'short viewports use the tighter arrangement');
    available = 1200;
    await resize();
    assert.strictEqual(column.getAttribute('data-density'), 'full', 'restore details when space becomes available');
    assert(column.querySelector('.clock') && column.querySelector('.weather__inside'), 'clock and indoor summary remain present');
    window.close();
    console.log('Home component tests passed');
}
checkFit().catch(error => { window.close(); console.error(error); process.exitCode = 1; });
