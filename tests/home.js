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
import { Home, SHIFTS } from './components/Home.jsx';
window.homeShifts = SHIFTS;
window.renderHome = (state, container, props) => render(h(Home, Object.assign({
    state, tiles: [], focusedIndex: -1, weatherFocused: false, expanded: false, forecastRef: { current: null },
    onClickWeather() {}, onClickTile() {}
}, props)), container);
`;
const options = bundleOptions({
    stdin: { contents: entry, resolveDir: path.join(root, 'js'), loader: 'jsx' },
    write: false
});
delete options.entryPoints;
delete options.plugins; // this component does not load themes/, and plugins need the async API
const bundle = esbuild.buildSync(options).outputFiles[0].text;

const dom = new JSDOM('<!doctype html><body></body>', { runScripts: 'outside-only', pretendToBeVisual: true });
const { window } = dom;
window.eval(bundle);

const show = (state, props) => {
    const container = window.document.createElement('div');
    window.document.body.appendChild(container);
    window.renderHome(
        Object.assign(
            {
                settings: { token: 'token', location: '', timeFormat: '24', showSeconds: false },
                inventory: null,
                deviceSync: { error: null },
                weather: null,
                vocTrends: {}
            },
            state
        ),
        container,
        props
    );
    return container;
};
const text = (container, selector) => {
    const node = container.querySelector(selector);
    return node ? node.textContent : null;
};

// The burn-in shift moves Home and the expanded forecast inside a clipping container, so both
// must be padded by more than the largest shift (or first letters and the last column get cut).
{
    const css = require('fs').readFileSync(path.join(root, 'css/style.css'), 'utf8');
    const largest = Math.max.apply(null, [].concat.apply([], window.homeShifts).map(Math.abs));
    ['.home', '.forecast-expanded'].forEach(selector => {
        const rule = css.match(
            new RegExp('^' + selector.replace('.', '\\.') + ' \\{[^}]*padding: (\\d+)px (\\d+)px;', 'm')
        );
        assert(rule, selector + ' has padding in px');
        assert(
            Number(rule[1]) >= largest && Number(rule[2]) >= largest,
            selector + ' padding covers the ' + largest + 'px shift'
        );
    });
}

// Inventory not read yet: loading, or why it failed.
assert.strictEqual(text(show({}), '.devices-empty'), 'Loading devices…');
assert.strictEqual(text(show({ deviceSync: { error: 'down' } }), '.devices-empty'), 'Hub unavailable: down');

// A hub with only sensors: no endless "Loading devices…", and its climate warnings still show.
const sensorsOnly = show({
    inventory: {
        rooms: [],
        scenes: [],
        devices: [
            {
                id: 'air',
                relationId: null,
                name: 'ALPSTUGA',
                type: 'environmentSensor',
                roomId: null,
                roomName: 'Office',
                reachable: true,
                battery: null,
                canToggle: false,
                canDim: false,
                sensor: { temperature: 21, humidity: 45, co2: 1500 }
            }
        ]
    }
});
assert.strictEqual(text(sensorsOnly, '.devices-empty'), 'No lights, outlets or scenes on the hub yet.');
assert.strictEqual(
    text(sensorsOnly, '.climate-warnings li'),
    'Office CO₂ 1500 ppm · open a window now',
    'warnings show without tiles'
);
assert.strictEqual(
    text(sensorsOnly, '.weather__inside .weather__stats'),
    'Temperature21.0°CHumidity45%AirPoor',
    'Inside uses three sensor stat boxes'
);
assert.strictEqual(
    show({
        settings: { token: 'token', location: '', timeFormat: '24', showSeconds: false, screenMovement: false }
    }).querySelector('.home').style.transform,
    '',
    'screen movement can be disabled'
);

// Not paired: nothing from the hub.
assert(
    /Pair with your DIRIGERA hub/.test(
        text(show({ settings: { token: null, location: '', timeFormat: '24', showSeconds: false } }), '.devices-empty')
    )
);

// Weather: hours that have passed drop out, and a failed refresh is flagged on the old forecast.
{
    const iso = ms => new Date(ms).toISOString().slice(0, 16);
    const hour = 3600 * 1000;
    const start = Math.floor(Date.now() / hour) * hour - 5 * hour; // fetched five hours ago (UTC place)
    const forecast = {
        current: { time: iso(start), temperature: 3, apparent: 1, code: 3, isDay: true, wind: 4, humidity: 80 },
        utcOffset: 0,
        hourly: Array.from({ length: 24 }, (_, index) => ({
            time: iso(start + index * hour),
            temperature: index,
            code: 3,
            isDay: true,
            precipitationProbability: 10,
            wind: 2,
            humidity: 80
        })),
        daily: [{ date: iso(Date.now()).slice(0, 10), code: 3, max: 5, min: -1 }]
    };
    const settings = { token: 'token', location: 'Vilnius', timeFormat: '24', showSeconds: false };
    const card = (weather, props) =>
        show(
            {
                settings,
                weather: Object.assign(
                    {
                        location: 'Vilnius',
                        place: { name: 'Vilnius' },
                        forecast,
                        fetchedAt: start,
                        loading: false,
                        error: null
                    },
                    weather
                )
            },
            props
        );
    const fresh = card({});
    const shown = Array.from(fresh.querySelectorAll('.hourly .hourly__temp')).map(node => node.textContent);
    assert.deepStrictEqual(shown, ['6°C', '7°C', '8°C', '9°C', '10°C', '11°C'], 'only hours still ahead');
    assert(/^Updated /.test(text(fresh, '.weather__updated')));
    assert.strictEqual(text(fresh, '.weather__feels'), 'H 5°C L -1°C', 'feels-like is left out when within 3°');
    assert.strictEqual(fresh.querySelector('.weather__updated.stale'), null);
    const failed = card({ error: 'No internet connection.' });
    assert(
        /^Update failed · from \d\d:\d\d$/.test(text(failed, '.weather__updated.stale')),
        'an old forecast is flagged'
    );
    assert.strictEqual(text(failed, '.weather__temp'), '3°C', 'and still shown');
    // Home's minimal view hides the update time with the menu, but never a failed update.
    const idleFresh = card({}, { idle: true }).querySelector('.weather__updated');
    assert(idleFresh.classList.contains('is-hidden') && idleFresh.getAttribute('aria-hidden') === 'true');
    assert(!fresh.querySelector('.weather__updated').classList.contains('is-hidden'), 'shown while the menu is');
    const idleFailed = card({ error: 'No internet connection.' }, { idle: true }).querySelector('.weather__updated');
    assert(!idleFailed.classList.contains('is-hidden'), 'a failed update stays visible in the minimal view');
    assert(/^\d\d:00$/.test(fresh.querySelector('.hourly time').textContent), '24-hour clock: 24-hour hours');
    assert.strictEqual(text(fresh, '.weather__outdoor div'), 'Wind4 m/s');
    // 12-hour clock and Fahrenheit: hours, the update time and wind follow both settings.
    const us = show({
        settings: Object.assign({}, settings, { timeFormat: '12', temperatureUnit: 'F' }),
        weather: {
            location: 'Vilnius',
            place: { name: 'Vilnius' },
            forecast,
            fetchedAt: start,
            loading: false,
            error: null
        }
    });
    assert(/^\d{1,2} (am|pm)$/.test(us.querySelector('.hourly time').textContent), '12-hour clock: "3 pm"');
    assert(/^Updated \d{1,2}:\d\d (am|pm)$/.test(text(us, '.weather__updated')));
    assert.strictEqual(text(us, '.weather__outdoor div'), 'Wind9 mph');
    assert.strictEqual(text(us, '.weather__temp'), '37°F');
    // With a forecast, a CO₂ warning's action comes from the airing advice.
    const stuffy = show({
        settings,
        weather: {
            location: 'Vilnius',
            place: { name: 'Vilnius' },
            forecast,
            fetchedAt: start,
            loading: false,
            error: null
        },
        inventory: {
            rooms: [],
            scenes: [],
            devices: [
                {
                    id: 'air',
                    relationId: null,
                    name: 'ALPSTUGA',
                    type: 'environmentSensor',
                    roomId: null,
                    roomName: 'Office',
                    reachable: true,
                    battery: null,
                    canToggle: false,
                    canDim: false,
                    sensor: { temperature: 21, humidity: 45, co2: 1500 }
                }
            ]
        }
    });
    assert.strictEqual(text(stuffy, '.climate-warnings li'), 'Office CO₂ 1500 ppm · good time to air out');
}

// Density of the clock and weather column: the least compact of full, compact and tight that fits.
// jsdom has no layout, so the geometry is synthetic: the weather card's height depends on the
// density being tried. Real font sizes still need checking on the TV.
async function checkFit() {
    const heights = { full: 900, compact: 700, tight: 450 };
    let available = 800;
    let measured = 0;
    const columnOf = node => node.closest && node.closest('.home-info');
    Object.defineProperty(window.HTMLElement.prototype, 'clientHeight', {
        configurable: true,
        get() {
            return this.classList.contains('home-info') ? available : 0;
        }
    });
    const rect = window.Element.prototype.getBoundingClientRect;
    window.Element.prototype.getBoundingClientRect = function () {
        const column = columnOf(this);
        if (!column) return rect.call(this);
        measured++;
        if (this === column) return { top: 100, bottom: 100 + available };
        return {
            top: 100,
            bottom: 100 + (this.classList.contains('weather') ? heights[column.getAttribute('data-density')] : 0)
        };
    };
    const settle = () => new Promise(resolve => setTimeout(resolve, 0));
    const container = window.document.createElement('div');
    window.document.body.appendChild(container);
    const settings = { token: 'token', location: '', timeFormat: '24', showSeconds: false };
    const empty = { settings, inventory: null, deviceSync: { error: null }, weather: null, vocTrends: {} };
    const state = extra => Object.assign({}, empty, extra);
    const draw = (props, extra) => {
        window.renderHome(state(extra), container, props);
        return settle();
    };
    const density = () => container.querySelector('.home-info').getAttribute('data-density');

    await draw({});
    assert.strictEqual(density(), 'compact', 'the first draw already picks the least compact mode that fits');

    // Focus moves redraw Home but cannot change the column's height: no layout is forced.
    measured = 0;
    await draw({ focusedIndex: 0 });
    await draw({ focusedIndex: 1, weatherFocused: false });
    await draw({ weatherFocused: true });
    assert.strictEqual(measured, 0, 'moving the focus does not measure the column');

    // A change that can change the height measures again.
    available = 500;
    await draw({}, { settings: Object.assign({}, settings, { showSeconds: true }) });
    assert(measured > 0, 'changing the clock measures again');
    assert.strictEqual(density(), 'tight', 'short space uses the tight arrangement');
    measured = 0;
    await draw({}, { settings: Object.assign({}, settings, { showSeconds: true }) });
    assert.strictEqual(measured, 0, 'an unchanged column is not measured again');

    // Nothing fits: tight is the last resort (the page then scrolls as a whole).
    available = 300;
    window.dispatchEvent(new window.Event('resize'));
    await settle();
    assert.strictEqual(density(), 'tight');

    // Resizes pick the mode again, and room to spare restores the details.
    available = 1200;
    window.dispatchEvent(new window.Event('resize'));
    await settle();
    assert.strictEqual(density(), 'full', 'details come back when space becomes available');
    available = 800;
    window.dispatchEvent(new window.Event('resize'));
    await settle();
    assert.strictEqual(density(), 'compact');

    // Narrow windows stack the layout, so the column is never compacted there.
    const width = window.innerWidth;
    window.innerWidth = 600;
    available = 300;
    window.dispatchEvent(new window.Event('resize'));
    await settle();
    assert.strictEqual(density(), 'full', 'narrow windows keep the full column');
    window.innerWidth = width;

    // Back from the expanded forecast, the column is measured again.
    available = 500;
    await draw({ expanded: true });
    await draw({ expanded: false });
    assert.strictEqual(density(), 'tight', 'returning from the expanded forecast fits the new column');
    const column = container.querySelector('.home-info');
    assert(
        column.querySelector('.clock') && column.querySelector('.weather__inside'),
        'clock and indoor summary remain present'
    );

    window.close();
    console.log('Home component tests passed');
}
checkFit().catch(error => {
    window.close();
    console.error(error);
    process.exitCode = 1;
});
