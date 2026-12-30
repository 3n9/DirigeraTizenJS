'use strict';
// UI tests: pure model/navigation/rows checks, then the real esbuild bundle (Preact)
// running in jsdom in browser-preview mode, driven with remote-control key codes.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const esbuild = require('esbuild');
const espree = require('espree');
const { JSDOM } = require('jsdom');
const { bundleOptions } = require('../scripts/build.js');
const Model = require('../js/model.js');
const ClockText = require('../js/clock.js');
const Themes = require('../js/themes.js');
const Nav = require('../js/nav.js');
const { buildRows, settingsSection, panelTree, sectionStart } = require('../js/rows.js');
const { lightRows } = require('../js/tiles.js');

const root = path.join(__dirname, '..');
const K = Nav.KEY;

// ---------- model ----------
assert.deepStrictEqual(Model.normalize({}), {
    address: '',
    fingerprint: null,
    token: null,
    title: 'DIRIGERA',
    location: '',
    theme: 'midnight',
    temperatureUnit: 'C',
    timeFormat: '12',
    showSeconds: false,
    navigationSounds: false,
    navigationSoundLevel: 'medium',
    screenMovement: true,
    wallpaperMode: 'off',
    wallpaperIntensity: 'balanced',
    wallpaperScene: 'forest'
});
assert.strictEqual(Model.normalize({ wallpaperIntensity: 'unknown' }).wallpaperIntensity, 'balanced');
assert.strictEqual(Model.publicState(Model.normalize({ wallpaperIntensity: 'subtle' })).wallpaperIntensity, 'subtle');
assert.strictEqual(Model.normalize({ wallpaperScene: 'city' }).wallpaperScene, 'city');
assert.strictEqual(
    Model.normalize({ wallpaperScene: 'moon' }).wallpaperScene,
    'forest',
    'unknown landscapes are the forest'
);
assert.strictEqual(Model.publicState(Model.normalize({ wallpaperScene: 'city' })).wallpaperScene, 'city');
assert.strictEqual(Model.normalize({ wallpaperMode: 'animated' }).wallpaperMode, 'animated');
assert.strictEqual(Model.normalize({ wallpaperMode: 'video' }).wallpaperMode, 'off', 'unknown wallpaper modes are off');
assert.strictEqual(Model.normalize({ wallpaperMode: { mode: 'static' } }).wallpaperMode, 'off');
assert.strictEqual(Model.publicState(Model.normalize({ wallpaperMode: 'static' })).wallpaperMode, 'static');
assert.strictEqual(
    Model.normalize({ wallpaper: 'ocean', wallpaperMode: 'static' }).theme,
    'ocean',
    'the wallpaper mode is separate from the old wallpaper (theme) setting'
);
assert.strictEqual(Model.normalize({ temperatureUnit: 'F' }).temperatureUnit, 'F');
assert.strictEqual(Model.normalize({ temperatureUnit: 'fahrenheit' }).temperatureUnit, 'C');
assert.strictEqual(Model.normalize({ screenMovement: false }).screenMovement, false);
assert.strictEqual(Model.normalize({ screenMovement: 'false' }).screenMovement, true);
assert.strictEqual(Model.normalize({ title: '  My   home  ' }).title, 'My home');
assert.strictEqual(Model.normalize({ title: '' }).title, 'DIRIGERA');
assert.strictEqual(Model.normalize({ title: '12345678901234567890' }).title, '1234567890123456');
assert.strictEqual(Model.normalize({ navigationSounds: true }).navigationSounds, true);
assert.strictEqual(Model.normalize({ navigationSounds: 'true' }).navigationSounds, false);
const pin = 'a'.repeat(64);
const oldState = Model.normalize({ address: '192.168.1.20', fingerprint: pin, token: 'old-token' });
assert.strictEqual(oldState.fingerprint, pin.toUpperCase());
assert.strictEqual(oldState.token, null, 'plaintext tokens from older versions are never loaded');
assert.strictEqual(JSON.stringify(Model.publicState(oldState)).indexOf('old-token'), -1);
assert.strictEqual(Model.normalize({ theme: 'invalid' }).theme, 'midnight');
assert.strictEqual(Model.normalize({ wallpaper: 'ocean' }).theme, 'ocean', 'old wallpaper choice survives the update');
assert.strictEqual(Model.normalize({ theme: 'fox-nordfox', wallpaper: 'forest' }).theme, 'fox-nordfox');
assert.strictEqual(Model.publicState(Model.normalize({ wallpaper: 'forest' })).wallpaper, undefined);
assert.strictEqual(Model.normalize({ location: '  Test city  ' }).location, 'Test city');
assert.strictEqual(Model.normalize({ timeFormat: '24', showSeconds: true }).timeFormat, '24');
assert.strictEqual(Model.normalize({ showSeconds: 'true' }).showSeconds, false);

// ---------- clock ----------
assert.deepStrictEqual(ClockText.display(new Date(2020, 0, 1, 0, 5, 9), '12', false), { time: '12:05', period: 'am' });
assert.deepStrictEqual(ClockText.display(new Date(2020, 0, 1, 14, 20, 9), '12', true), {
    time: '2:20:09',
    period: 'pm'
});
assert.deepStrictEqual(ClockText.display(new Date(2020, 0, 1, 14, 20, 9), '24', true), {
    time: '14:20:09',
    period: ''
});
assert.deepStrictEqual(
    [0, 9, 12, 15].map(hour => ClockText.hourText(hour, '12')),
    ['12 am', '9 am', '12 pm', '3 pm']
);
assert.deepStrictEqual(
    [0, 9, 15].map(hour => ClockText.hourText(hour, '24')),
    ['00:00', '09:00', '15:00']
);
assert.strictEqual(ClockText.shortTime(new Date(2020, 0, 1, 14, 5), '12'), '2:05 pm');
assert.strictEqual(ClockText.shortTime(new Date(2020, 0, 1, 14, 5), '24'), '14:05');
assert.strictEqual(ClockText.nextTickDelay(10999, 1000), 51, 'second ticks land just after the boundary');
assert.strictEqual(ClockText.nextTickDelay(12000, 1000), 1050);
assert.strictEqual(ClockText.nextTickDelay(61000, null), 59050, 'default is the next minute');

// ---------- weather ----------
const Weather = require('../js/weather.js');
assert.deepStrictEqual(Weather.splitLocation(' Paris , France '), { name: 'Paris', hint: 'france' });
assert.strictEqual(Weather.iconName(0, false), 'weatherMoon');
assert.strictEqual(Weather.iconName(45, true), 'weatherFog');
assert.strictEqual(Weather.iconName(73, true), 'weatherSnow');
assert.strictEqual(Weather.describe(63, true).text, 'Rain');
assert.strictEqual(Weather.describe(1234).text, 'Unknown');
assert.strictEqual(Weather.degrees(-0.4), '0°C');
assert.strictEqual(Weather.degrees(0, 'F'), '32°F');
assert.strictEqual(Weather.wind(4, 'C'), '4 m/s');
assert.strictEqual(Weather.wind(4, 'F'), '9 mph', 'wind follows the temperature unit');
assert.strictEqual(Weather.wind(null, 'F'), '–');
assert.strictEqual(
    Weather.pickPlace('X', { results: [{ name: 'X' }] }),
    null,
    'places without coordinates are rejected'
);
assert.throws(() => Weather.parseForecast({}), /no current conditions/);
{
    // Place-local times two hours ahead of UTC; the forecast was fetched at 07:15 local.
    const parsed = Weather.parseForecast({
        utc_offset_seconds: 7200,
        current: { time: '2026-11-26T07:15', temperature_2m: 1 },
        hourly: {
            time: Array.from({ length: 30 }, (_, index) =>
                new Date(Date.UTC(2026, 10, 26, 6 + index)).toISOString().slice(0, 16)
            )
        },
        daily: { time: ['2026-11-26', '2026-11-27', '2026-11-28'] }
    });
    assert.strictEqual(parsed.utcOffset, 7200);
    assert.strictEqual(parsed.hourly[0].time, '2026-11-26T07:00', 'kept from the hour in progress on');
    assert.strictEqual(parsed.hourly.length, 29);
    const at = (day, hour, minute) => Date.UTC(2026, 10, day, hour - 2, minute); // place-local time
    assert.deepStrictEqual(
        Weather.upcomingHours(parsed, at(26, 7, 20)).map(hour => hour.time.slice(11)),
        ['08:00', '09:00', '10:00', '11:00', '12:00', '13:00'],
        'the next six hours'
    );
    assert.deepStrictEqual(
        Weather.upcomingHours(parsed, at(26, 12, 5)).map(hour => hour.time.slice(11)),
        ['13:00', '14:00', '15:00', '16:00', '17:00', '18:00'],
        'hours that passed while offline drop out'
    );
    assert.strictEqual(
        Weather.upcomingHours(parsed, at(28, 0, 0)).length,
        0,
        'none left once the kept hours have passed'
    );
    assert.strictEqual(Weather.daysFrom(parsed, at(26, 23, 0))[0].date, '2026-11-26');
    assert.deepStrictEqual(
        Weather.daysFrom(parsed, at(29, 0, 0)),
        [],
        'exhausted forecasts do not recycle expired dates'
    );
    assert.deepStrictEqual(
        Weather.daysFrom(Object.assign({}, parsed, { daily: [{ date: '2026-11-28' }] }), at(27, 12, 0)),
        [],
        'a missing today must not relabel tomorrow as today'
    );
    assert.strictEqual(
        Weather.daysFrom(parsed, at(27, 0, 30))[0].date,
        '2026-11-27',
        "an old forecast starts at the place's today"
    );
    const full = Weather.parseForecast({
        utc_offset_seconds: 0,
        current: { time: '2026-11-26T07:15', temperature_2m: 1 },
        hourly: {
            time: ['2026-11-26T07:00', '2026-11-27T07:00'],
            wind_direction_10m: [200, 210],
            wind_gusts_10m: [9, 12]
        },
        daily: {
            time: ['2026-11-25', '2026-11-26'],
            sunrise: ['2026-11-25T08:19', '2026-11-26T08:21'],
            daylight_duration: [27500, 27380],
            wind_gusts_10m_max: [10, 14]
        }
    });
    assert.deepStrictEqual([full.hourly[1].windDirection, full.hourly[1].gusts], [210, 12]);
    assert.deepStrictEqual(
        [full.daily[1].sunrise, full.daily[1].daylight, full.daily[1].gustMax],
        ['2026-11-26T08:21', 27380, 14]
    );
    assert.strictEqual(
        Weather.daysFrom(full, Date.UTC(2026, 10, 26, 9))[0].date,
        '2026-11-26',
        'yesterday is left out'
    );
    assert.strictEqual(Weather.dayBefore(full, '2026-11-26').daylight, 27500);
    assert.strictEqual(Weather.dayBefore(full, '2026-11-25'), null);
    assert.deepStrictEqual(
        Weather.hoursOf(full, '2026-11-27').map(hour => hour.time),
        ['2026-11-27T07:00']
    );
    const noOffset = Object.assign({}, parsed, { utcOffset: null });
    assert.strictEqual(
        Weather.upcomingHours(noOffset, 0)[0].time,
        '2026-11-26T08:00',
        'without an offset: after the current conditions'
    );
    assert.strictEqual(Weather.daysFrom(noOffset, at(27, 12, 0))[0].date, '2026-11-26');
}

// ---------- rows ----------
assert.strictEqual(Themes.ids.length, 24, 'all theme variants are offered');
assert.strictEqual(new Set(Themes.ids).size, Themes.ids.length, 'theme IDs are unique');
const THEME_GROUPS = [
    'Default',
    'Metro',
    'Material',
    'Glass',
    'Kanagawa',
    'Fox',
    'Rosé Pine',
    'Catppuccin',
    'Daylight'
];
const cards = Themes.buildCards('fox-nordfox');
assert.strictEqual(cards.length, 24, 'the gallery shows every theme at once');
assert.deepStrictEqual(Array.from(new Set(cards.map(card => card.group.label))), THEME_GROUPS);
assert.deepStrictEqual(
    cards.filter(card => card.group.id === 'fox').map(card => card.title),
    ['Nightfox', 'Nordfox', 'Carbonfox']
);
assert.strictEqual(cards.find(card => card.themeId === 'fox-nordfox').selected, true);
assert.strictEqual(Themes.cardIndex('fox-nordfox'), 15, 'the gallery opens on the current theme');
assert.strictEqual(Themes.fullLabel('kanagawa-wave'), 'Kanagawa Wave');
assert.strictEqual(Themes.fullLabel('ocean'), 'Deep blue');
const baseState = {
    settings: Model.normalize({ address: '192.168.1.20', fingerprint: pin }),
    credentialReady: true,
    hubs: [],
    proposed: null,
    pairing: { phase: 'idle' },
    inventory: { rooms: [{ id: 'r', name: 'A' }], devices: [], scenes: [] }
};
const rowIds = (state, page) => buildRows(page || 'dirigera', state, Nav.initialView(), 0).map(row => row.id);
assert.deepStrictEqual(rowIds(baseState, 'settings'), [
    'location',
    'theme',
    'wallpaper',
    'clock',
    'title',
    'movement',
    'temperatureUnit',
    'navigationSounds',
    'soundLevel',
    'testSound',
    'placeholder',
    'placeholder'
]);
assert.deepStrictEqual(
    [0, 1, 2, 3, 4, 5, 6, 7, 10].map(index => settingsSection(baseState, index)),
    [null, 'theme', 'wallpaper', 'clock', null, null, null, null, null]
);
assert.strictEqual(buildRows('settings', baseState, Nav.initialView(), 0)[7].toggle, false);
assert.strictEqual(buildRows('settings', baseState, Nav.initialView(), 0)[6].value, '°C');
assert.strictEqual(buildRows('settings', baseState, Nav.initialView(), 0)[5].toggle, true);
assert(/^Off · /.test(buildRows('settings', baseState, Nav.initialView(), 0)[2].detail), 'Wallpaper starts Off');
// The details panel's nodes: a Settings section's options or theme cards, the Dirigera tree.
const nodesView = (page, region, rowIndex) => ({ ...Nav.initialView(), page, region, rowIndex });
assert.deepStrictEqual(
    panelTree(baseState, nodesView('settings', 'panel', 3)).map(node => node.clockOption),
    ['timeFormat', 'showSeconds']
);
assert.deepStrictEqual(
    panelTree(baseState, nodesView('settings', 'panel', 2)).map(node => [
        node.title,
        node.wallpaperMode,
        node.wallpaperScene,
        node.selected
    ]),
    [
        ['Off', 'off', null, true],
        ['Forest · Static', 'static', 'forest', false],
        ['Forest · Animated', 'animated', 'forest', false],
        ['Cityscape · Static', 'static', 'city', false],
        ['Cityscape · Animated', 'animated', 'city', false],
        ['Lakeside · Static', 'static', 'lake', false],
        ['Lakeside · Animated', 'animated', 'lake', false],
        ['Intensity', undefined, undefined, undefined]
    ],
    'the wallpaper section offers Off and each landscape still and moving, the current one marked'
);
assert.strictEqual(
    sectionStart(
        { ...baseState, settings: { ...baseState.settings, wallpaperMode: 'animated' } },
        nodesView('settings', 'content', 2)
    ),
    2,
    'the wallpaper section opens on the mode in use'
);
assert.strictEqual(
    sectionStart(
        { ...baseState, settings: { ...baseState.settings, wallpaperMode: 'animated', wallpaperScene: 'city' } },
        nodesView('settings', 'content', 2)
    ),
    4,
    'and on the landscape in use'
);
assert.strictEqual(
    panelTree(baseState, nodesView('settings', 'panel', 1)).length,
    24,
    'the theme section lists every theme'
);
assert.deepStrictEqual(panelTree(baseState, nodesView('settings', 'content', 3)), [], 'a closed section has no nodes');
assert.deepStrictEqual(panelTree(baseState, nodesView('settings', 'panel', 0)), [], 'a row without a section has none');
assert.strictEqual(
    panelTree(baseState, nodesView('dirigera', 'content', 0))[0].kind,
    'group',
    'Dirigera lists rooms as groups'
);
assert.deepStrictEqual(panelTree(baseState, nodesView('diagnostics', 'panel', 0)), []);
assert.strictEqual(
    sectionStart(baseState, nodesView('settings', 'content', 2)),
    0,
    'the clock section opens on its first option'
);
assert.strictEqual(
    sectionStart(
        { ...baseState, settings: { ...baseState.settings, theme: 'fox-nordfox' } },
        nodesView('settings', 'content', 1)
    ),
    15,
    'the theme section opens on the current theme'
);
// A light's settings rows follow what it supports.
assert.deepStrictEqual(lightRows(null), []);
assert.deepStrictEqual(lightRows({}), ['power']);
assert.deepStrictEqual(lightRows({ canDim: true, canWarmth: true }), ['power', 'brightness', 'warmth']);
assert.deepStrictEqual(lightRows({ canDim: true, canColor: true }), [
    'power',
    'brightness',
    'colour',
    'hue',
    'saturation'
]);
assert(rowIds(baseState).indexOf('pairCancel') < 0);
assert(rowIds({ ...baseState, pairing: { phase: 'waiting' } }).indexOf('pairCancel') >= 0);
const keys = buildRows('dirigera', baseState, Nav.initialView(), 0).map(row => row.key);
assert.strictEqual(new Set(keys).size, keys.length, 'row keys are unique');
const busyRow = id =>
    buildRows('dirigera', { ...baseState, operation: { row: id, label: 'Hub status' } }, Nav.initialView(), 0).find(
        item => item.id === id
    );
assert.deepStrictEqual(
    [busyRow('status').busy, busyRow('status').detail],
    [true, 'Hub status…'],
    'the running row shows progress'
);
const waiting = buildRows(
    'dirigera',
    { ...baseState, pairing: { phase: 'waiting', expiresAt: 42000 } },
    Nav.initialView(),
    1000
).find(item => item.id === 'pairBegin');
assert(/41 s left/.test(waiting.detail), 'the pairing row counts down');
assert(
    !buildRows('dirigera', baseState, Nav.initialView(), 0).some(row => row.title === 'A'),
    'inventory is listed in the panel, not as rows'
);

// ---------- tiles ----------
const { buildTiles, TILE_COLUMNS } = require('../js/tiles.js');
const device = (id, name, roomName, extra) =>
    Object.assign(
        {
            id,
            name,
            type: 'light',
            roomId: null,
            roomName,
            reachable: true,
            isOn: false,
            lightLevel: 50,
            canToggle: true,
            canDim: true
        },
        extra
    );
const tileState = {
    settings: { token: 't' },
    inventory: {
        rooms: [],
        scenes: [{ id: 's', name: 'Evening' }],
        devices: [
            device('b', 'Lamp B', 'Kitchen', { isOn: true, lightLevel: 30 }),
            device('a', 'Lamp A', 'Kitchen', { reachable: false }),
            device('c', 'Plug', 'Bedroom', { type: 'outlet', canDim: false, isOn: true, lightLevel: null }),
            device('d', 'Sensor', 'Bedroom', { canToggle: false })
        ]
    }
};
const tiles = buildTiles(tileState);
assert.deepStrictEqual(
    tiles.map(tile => tile.title),
    ['Evening', 'Plug', 'Lamp A', 'Lamp B'],
    'scenes first, then rooms by name; sensors left out'
);
assert.deepStrictEqual(
    tiles.map(tile => tile.detail),
    ['OK to run', '', 'Unreachable', '']
);
assert.deepStrictEqual([tiles[2].disabled, tiles[3].level, tiles[1].level], [true, 30, null]);
assert.deepStrictEqual(
    tiles.map(tile => tile.section.title),
    ['Scenes', 'Bedroom', 'Kitchen', 'Kitchen']
);
assert.deepStrictEqual(
    tiles.map(tile => tile.section.detail),
    ['', '1 on', '1 on', '1 on']
);
assert.deepStrictEqual(
    tiles.map(tile => tile.icon),
    ['scene', 'outlet', 'light', 'light']
);
assert.deepStrictEqual(
    tiles.map(tile => tile.line),
    [0, 1, 2, 2],
    'each room starts a new line'
);
assert.strictEqual(TILE_COLUMNS, 3);
const strayRooms = buildTiles({
    settings: { token: 't' },
    inventory: {
        rooms: [],
        scenes: [],
        devices: [device('x', 'Lamp X', 'Hall', { roomId: 'unknown' }), device('y', 'Lamp Y', 'Hall')]
    }
});
assert.deepStrictEqual(
    strayRooms.map(tile => tile.section.title),
    ['Hall', 'Hall'],
    'one section per room name, with or without an id'
);
assert.deepStrictEqual(buildTiles({ ...tileState, settings: { token: null } }), [], 'no tiles without pairing');

// ---------- inventory tree ----------
const { buildTree } = require('../js/tree.js');
const treeInventory = {
    rooms: [
        { id: 'r2', name: 'Kitchen' },
        { id: 'r1', name: 'Bedroom' },
        { id: 'r3', name: 'Attic' }
    ],
    devices: [
        device('k2', 'Worktop', 'Kitchen', { roomId: 'r2', isOn: true, lightLevel: 40 }),
        device('k1', 'Coffee', 'Kitchen', { roomId: 'r2', type: 'outlet', canDim: false }),
        device('b1', 'Bedside', 'Bedroom', { roomId: null, reachable: false }), // matched by room name
        device('x1', 'Remote', null, { type: 'controller', canToggle: false, isOn: null })
    ],
    scenes: [{ id: 's', name: 'Evening' }]
};
const closed = buildTree(treeInventory, {});
assert.deepStrictEqual(
    closed.map(node => node.title),
    ['Attic', 'Bedroom', 'Kitchen', 'No room', 'Scenes']
);
assert.deepStrictEqual(
    closed.map(node => node.detail),
    ['0 devices', '1 device', '2 devices', '1 device', '1 scene'],
    'room lines show only the device count'
);
const open = buildTree(treeInventory, { 'room-r2': true, 'no-room': true });
assert.deepStrictEqual(
    open.map(node => node.title),
    ['Attic', 'Bedroom', 'Kitchen', 'Coffee', 'Worktop', 'No room', 'Remote', 'Scenes']
);
assert.deepStrictEqual([open[4].detail, open[6].detail], ['light · On · 40%', 'controller']);
assert.deepStrictEqual(buildTree(null, {}), []);

// tree keys in the panel
const treeKey = (index, code, expanded) => {
    const nodes = buildTree(treeInventory, expanded || {});
    return Nav.handleKey(
        { ...Nav.initialView(), page: 'dirigera', region: 'panel', panelIndex: index, expanded: expanded || {} },
        code,
        5,
        1,
        nodes
    );
};
assert.deepStrictEqual(treeKey(2, K.ENTER).view.expanded, { 'room-r2': true }, 'OK opens a room');
assert.deepStrictEqual(treeKey(2, K.ENTER, { 'room-r2': true }).view.expanded, {}, 'OK closes an open room');
assert.strictEqual(treeKey(2, K.RIGHT, { 'room-r2': true }).view.panelIndex, 3, 'Right enters an open room');
assert.strictEqual(treeKey(0, K.RIGHT, { 'room-r3': true }).view.panelIndex, 0, 'an empty room has nothing to enter');
assert.strictEqual(treeKey(4, K.LEFT, { 'room-r2': true }).view.panelIndex, 2, 'Left on a device goes to its room');
assert.strictEqual(treeKey(2, K.LEFT).view.region, 'content');
assert.strictEqual(treeKey(4, K.DOWN).view.panelIndex, 4, 'Down stops at the last node');
assert.strictEqual(treeKey(0, K.CHANNEL_DOWN).view.panelIndex, 4);
assert.strictEqual(treeKey(3, K.BACK).view.region, 'content');

// ---------- bundle ----------
// Built at the start of run(): the build uses a plugin (themes/), which needs esbuild's async API.
let bundle = '';
async function buildBundle() {
    const outputs = (await esbuild.build(bundleOptions({ write: false }))).outputFiles;
    bundle = outputs.find(file => /\.js$/.test(file.path)).text; // app.css (the theme styles) is beside it
    espree.parse(bundle, { ecmaVersion: 2018, sourceType: 'script' }); // Chrome 63 parses ES2018 syntax
    assert(
        !bundle.includes('Invalid type passed to createElement'),
        'preact/debug is for the browser preview only, not the TV build'
    );
}

const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace('<script src="app.js"></script>', '');
const dom = new JSDOM(html, { url: 'http://localhost/', runScripts: 'outside-only', pretendToBeVisual: true });
const { window } = dom;
const { document } = window;
const wallpaperCanvas = require('./wallpaper-canvas.js')(window);
window.console.log = () => {};
window.XMLHttpRequest = function () {
    throw new Error('Preview must not open a hub request');
};
const audioTicks = [];
window.AudioContext = class {
    constructor() {
        this.state = 'running';
        this.currentTime = 0;
        this.destination = {};
    }
    createOscillator() {
        const source = {
            frequency: {
                setValueAtTime(value) {
                    source.pitch = value;
                }
            },
            connect() {},
            disconnect() {},
            start() {
                audioTicks.push(source.pitch);
            },
            stop() {
                if (source.onended) source.onended();
            }
        };
        return source;
    }
    createGain() {
        return {
            gain: { setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} },
            connect() {},
            disconnect() {}
        };
    }
    suspend() {
        this.state = 'suspended';
        return Promise.resolve();
    }
    resume() {
        this.state = 'running';
        return Promise.resolve();
    }
    close() {
        this.state = 'closed';
        return Promise.resolve();
    }
};
// Capture only the menu's minute timer; tests can expire it without sleeping a minute.
const menuTimers = new Map();
const originalTimeout = window.setTimeout.bind(window);
const originalClearTimeout = window.clearTimeout.bind(window);
let menuTimerId = 0;
window.setTimeout = (callback, delay, ...args) => {
    if (delay === 60000) {
        const id = --menuTimerId;
        menuTimers.set(id, callback);
        return id;
    }
    return originalTimeout(callback, delay, ...args);
};
window.clearTimeout = id => {
    if (menuTimers.has(id)) menuTimers.delete(id);
    else originalClearTimeout(id);
};
const expireMenu = () => {
    assert.strictEqual(menuTimers.size, 1, 'one active Home menu idle timer');
    const [id, callback] = Array.from(menuTimers)[0];
    menuTimers.delete(id);
    callback();
};

const settle = ms => new Promise(resolve => setTimeout(resolve, ms || 0));
const $ = selector => document.querySelector(selector);
const text = selector => ($(selector) ? $(selector).textContent : null);
// A key press: keydown, then keyup (OK on a device tile acts on release, holding it opens settings).
function key(type, code, target) {
    const event = new window.KeyboardEvent(type, { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'keyCode', { value: code });
    (target || document).dispatchEvent(event);
}
function press(code, target) {
    key('keydown', code, target);
    key('keyup', code, target);
    return settle();
}
const row = title =>
    Array.from(document.querySelectorAll('.row')).find(node => node.querySelector('.title').textContent === title) ||
    null;
const focusedTitle = () => text('.row.focused .title');
const saved = key => JSON.parse(window.localStorage.getItem(key) || 'null');

async function run() {
    await buildBundle();
    window.eval(bundle);
    await settle();
    assert.strictEqual(document.body.className, 'theme-midnight style-classic');
    assert(/Sample data/.test(text('#mode')));
    assert.strictEqual($('#page-heading'), null, 'tab pages are named by the menu, not a heading');
    assert.strictEqual($('.tab.selected.focused').textContent, 'Home');
    assert.strictEqual(text('.brand'), 'DIRIGERA');

    // The menu, footer and devices share one idle state; wake consumes the complete key press.
    const assertHomeControls = hidden => {
        ['.topbar', 'footer', '.home-devices', '.weather__updated'].forEach(selector => {
            const element = $(selector);
            if (!element) return; // other pages and the expanded forecast have no device column
            assert.strictEqual(element.classList.contains('is-hidden'), hidden, selector + ' idle visibility');
            assert.strictEqual(
                element.getAttribute('aria-hidden'),
                hidden ? 'true' : null,
                selector + ' accessibility'
            );
        });
    };
    assertHomeControls(false);
    const homeClock = $('.clock');
    const homeWeather = $('.weather');
    await settle(120); // install pointer and visibility listeners
    await press(K.DOWN);
    assert($('.weather.focused'));
    const cancelledIdle = Array.from(menuTimers.values())[0];
    await press(K.LEFT); // even a handled key with no movement resets inactivity
    cancelledIdle();
    await settle();
    assert(!$('.topbar.is-hidden'), 'an old cancelled timer cannot hide the menu');
    expireMenu();
    await settle();
    assert(
        $('.topbar.is-hidden') && $('.topbar').getAttribute('aria-hidden') === 'true',
        'Home hides after one idle minute'
    );
    assertHomeControls(true);
    assert.strictEqual($('.clock'), homeClock, 'idle keeps the clock mounted');
    assert.strictEqual($('.weather'), homeWeather, 'idle keeps weather mounted');
    assert.strictEqual($('.weather.focused'), null, 'idle removes the weather focus outline');
    key('keydown', K.ENTER);
    key('keydown', K.ENTER);
    key('keyup', K.ENTER);
    await settle();
    assert(
        !$('.topbar.is-hidden') && $('.weather.focused') && !$('.forecast-expanded'),
        'held OK reveals without opening the forecast'
    );
    assertHomeControls(false);
    await press(K.ENTER);
    assert($('.forecast-expanded') && menuTimers.size === 0, 'forecast keeps the menu visible');
    assertHomeControls(false);
    await press(K.BACK);
    await press(K.BACK);
    assert.strictEqual($('.tab.focused').textContent, 'Home');
    await press(K.ENTER);
    assert($('.topbar.is-hidden'), 'OK on the Home tab hides immediately');
    assertHomeControls(true);
    key('keydown', K.RIGHT);
    key('keydown', K.RIGHT);
    key('keyup', K.RIGHT);
    await settle();
    assert(!$('.topbar.is-hidden') && $('.tab.focused').textContent === 'Home', 'wake arrows do not change tabs');
    assertHomeControls(false);
    await press(K.ENTER);
    await press(K.BACK);
    assert(!$('.topbar.is-hidden') && $('.tab.focused').textContent === 'Home', 'Back wakes without exiting');
    key('keydown', K.RIGHT);
    key('keyup', K.RIGHT);
    key('keydown', K.ENTER);
    key('keyup', K.ENTER);
    await settle();
    assert(
        !$('.topbar.is-hidden') && $('.tab.focused').textContent === 'Settings',
        'rapid keys use the latest navigation state'
    );
    await press(K.LEFT);
    for (const name of ['Settings', 'Dirigera']) {
        await press(K.RIGHT);
        await press(K.ENTER);
        assert.strictEqual($('.tab.focused').textContent, name);
        assert(!$('.topbar.is-hidden') && menuTimers.size === 0, name + ' keeps the menu visible');
        assertHomeControls(false);
    }
    await press(K.RIGHT);
    for (const back of [K.BACK, K.ESC]) {
        for (const index of [1, 2]) {
            document.querySelectorAll('.tab')[index].click();
            await settle();
            assert.strictEqual(text('.tab.selected'), index === 1 ? 'Settings' : 'Dirigera');
            assert(/Back: Home/.test(text('#hint')));
            await press(back);
            assert.strictEqual(text('.tab.selected'), 'Home', 'Back/Escape returns from either menu to Home');
            assert.strictEqual(text('.tab.focused'), 'Home', 'Home menu receives the remote focus');
            assert(!$('.topbar.is-hidden'), 'the Home menu stays visible on return');
        }
    }
    expireMenu();
    await settle();
    await press(49);
    assert(!$('.topbar.is-hidden'), 'an otherwise unhandled key also wakes the menu');
    await press(K.ENTER);
    $('.weather').click();
    await settle();
    assert(!$('.topbar.is-hidden') && !$('.forecast-expanded'), 'a wake click does not activate weather');
    assertHomeControls(false);
    assert.strictEqual($('.tab.focused').textContent, 'Home');
    let appHidden = true;
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => appHidden });
    document.dispatchEvent(new window.Event('visibilitychange'));
    await settle();
    assert.strictEqual(menuTimers.size, 0, 'no idle timer while the app is suspended');
    appHidden = false;
    document.dispatchEvent(new window.Event('visibilitychange'));
    await settle();
    assert(!$('.topbar.is-hidden') && menuTimers.size === 1, 'resume shows the bar with a fresh minute');
    assertHomeControls(false);
    delete document.hidden;

    assert(/\d{1,2}:\d\d/.test(text('.clock-time')), 'Home shows the clock');
    assert($('.clock-meridiem'), '12-hour clock has a separate small am/pm label');
    assert(!$('.clock-time.with-seconds'), 'seconds are off by default');
    assert(/Set a location/.test(text('.weather')));

    // Device tiles (the preview starts paired with sample devices).
    const tileTitles = () => Array.from(document.querySelectorAll('.tile-title')).map(node => node.textContent);
    assert.deepStrictEqual(tileTitles(), [
        'Bright',
        'Evening',
        'Coffee machine',
        'Worktop light',
        'Ceiling light',
        'Floor lamp'
    ]);
    assert.deepStrictEqual(
        Array.from(document.querySelectorAll('.device-section .section-title')).map(
            node => node.firstChild.textContent
        ),
        ['Scenes', 'Kitchen', 'Living room'],
        'scenes, then a section per room'
    );
    assert(/1 on/.test(text('.device-section.room .section-detail')));
    assert.strictEqual(document.querySelectorAll('.tile .icon').length, 6, 'every tile and chip has an icon');
    // Indoor climate stays in the weather card and warnings; room headings show names and counts.
    assert.strictEqual(
        text('.weather__inside .weather__stats'),
        'Temperature21.4°CHumidity45%AirFair',
        'Inside shows median temperature, humidity and the worst air rating in three boxes'
    );
    assert.deepStrictEqual(
        Array.from(document.querySelectorAll('.device-section.room .section-title')).map(node => node.textContent),
        ['Kitchen1 on', 'Living room1 on']
    );
    assert.deepStrictEqual(
        Array.from(document.querySelectorAll('.climate-warnings li')).map(node => node.textContent),
        ['Kitchen CO₂ 1180 ppm · ventilate', 'TIMMERFLOTTE battery 12% · replace soon']
    );
    await press(K.DOWN);
    await press(K.ENTER); // expanded forecast
    assert.strictEqual(text('.indoor-strip .caption'), 'Inside');
    assert.strictEqual(text('.indoor-room'), 'Living room21.4°45%Good', 'one line per room with icon readings');
    assert.strictEqual(
        text('.indoor-chip.fair'),
        'CO₂ 1180',
        'only readings needing attention are coloured, as the reading'
    );
    await press(K.UP);
    assert($('.indoor-strip.focused'), 'Up focuses the indoor strip');
    assert.strictEqual(document.querySelectorAll('.indoor-card').length, 3, 'Indoors: one card per sensor');
    assert.deepStrictEqual(
        Array.from(document.querySelectorAll('.indoor-card-name')).map(node => node.textContent),
        ['Living room', 'Kitchen', 'Bedroom'],
        'cards are named by room'
    );
    assert(!/VINDSTYRKA|ALPSTUGA|TIMMERFLOTTE/.test(text('.indoor-cards')), 'sensor names are left out');
    assert(/CO₂1180 ppmFair/.test(text('.indoor-cards')));
    assert(/VOC index102100 = usual/.test(text('.indoor-cards')));
    await press(K.BACK);
    await press(K.UP); // weather card, then the menu
    press(K.DOWN); // two keys before a redraw: the second must see the first's result
    await press(K.RIGHT);
    await press(K.LEFT);
    assert($('.weather.focused'), 'Left returns from the first tile to weather');
    await press(K.RIGHT);
    assert.strictEqual(text('.tile.focused .tile-title'), 'Bright');
    await press(K.LEFT);
    assert($('.weather.focused'), 'Left from the device grid focuses the weather card');
    await press(K.RIGHT);
    assert(/brightness/.test(text('#hint')));
    await press(K.DOWN);
    assert.strictEqual(
        text('.tile.focused .tile-title'),
        'Coffee machine',
        'Down goes from the scenes into the first room'
    );
    await press(K.RIGHT);
    assert($('.tile.focused.on'), 'the on state is shown by the tile colour');
    assert.strictEqual($('.tile.focused .tile-detail'), null, 'reachable tiles have no status text');
    assert.strictEqual($('.tile.focused .tile-level > div').style.width, '40%');
    await press(K.CHANNEL_UP);
    assert.strictEqual($('.tile.focused .tile-level > div').style.width, '50%', 'Channel Up brightens');
    const idleTile = $('.tile.focused');
    const deviceScroll = $('.device-sections');
    deviceScroll.scrollTop = 135;
    expireMenu();
    await settle();
    assert($('.topbar.is-hidden'));
    assertHomeControls(true);
    await press(K.ENTER);
    await settle(300);
    assert(!$('.topbar.is-hidden') && $('.tile.focused.on'), 'wake OK does not toggle the selected light');
    assertHomeControls(false);
    assert.strictEqual($('.tile.focused'), idleTile, 'waking restores the same device focus');
    assert.strictEqual($('.device-sections'), deviceScroll, 'idle retains the device panel');
    assert.strictEqual(deviceScroll.scrollTop, 135, 'waking preserves device scroll position');
    assert.strictEqual(
        $('.tile.focused .tile-level > div').style.width,
        '50%',
        'wake preserves device state and focus'
    );
    await press(K.ENTER);
    await settle(300); // a short press switches once the release is confirmed
    assert.strictEqual($('.tile.focused.on'), null, 'a short OK press switches the light off');
    assert.strictEqual($('.tile.focused .tile-level'), null);

    // Holding OK on a light opens its settings; the release after that does not switch it.
    await press(K.DOWN);
    assert.strictEqual(text('.tile.focused .tile-title'), 'Floor lamp');
    key('keydown', K.ENTER);
    key('keydown', K.ENTER); // held: the key repeats
    await settle(700);
    assert($('.light-sheet'), 'a long press opens the light settings');
    assert(!$('.topbar.is-hidden') && menuTimers.size === 0, 'light controls keep the menu visible');
    assertHomeControls(false);
    key('keydown', K.ENTER); // still held after the panel opened: the key repeats (one repeat, so a switch would show)
    await settle();
    assert.strictEqual(
        text('.light-row .switch-label'),
        'On',
        'key repeats after the panel opens do not reach its power switch'
    );
    key('keyup', K.ENTER);
    await settle(300);
    assert($('.tile.focused.on'), 'releasing after a long press does not switch the light');
    assert.strictEqual($('.tile.focused .tile-level > div').style.width, '70%');
    assert.deepStrictEqual(
        Array.from(document.querySelectorAll('.light-label')).map(node => node.textContent),
        ['Power', 'Brightness', 'Warmth', 'Colour', 'Hue', 'Saturation'],
        'a colour bulb has colour rows'
    );
    assert.strictEqual(text('.light-row.focused .light-label'), 'Brightness', 'the settings open on brightness');
    assert(/Left\/Right: adjust/.test(text('#hint')));
    await press(K.RIGHT);
    assert.strictEqual(text('.light-row.focused .light-value'), '80%');
    await press(K.LEFT);
    assert.strictEqual(text('.light-row.focused .light-value'), '70%');
    await press(K.DOWN);
    await press(K.LEFT);
    assert.strictEqual(
        text('.light-row.focused .light-value'),
        'Warm · 2520 K',
        'Left makes the light warmer by a tenth of its range'
    );
    // Colour: presets, then hue and saturation on their own; warmth turns the bulb white again.
    await press(K.DOWN);
    assert.strictEqual(text('.light-row.focused .light-value'), 'White', 'a bulb showing white has no preset');
    assert.strictEqual(document.querySelectorAll('.colour-preset').length, 6);
    await press(K.RIGHT);
    assert.strictEqual(text('.light-row.focused .light-value'), 'Red', 'Right picks the first preset');
    await press(K.RIGHT);
    assert.strictEqual(text('.colour-preset.active'), 'Orange');
    await press(K.DOWN);
    await press(K.RIGHT);
    assert.strictEqual(text('.light-row.focused .light-value'), '40°', 'Right turns the hue by 15°');
    await press(K.DOWN);
    await press(K.LEFT);
    assert.strictEqual(text('.light-row.focused .light-value'), '90%', 'Left lowers the saturation by 10%');
    assert.strictEqual(Array.from(document.querySelectorAll('.light-value'))[3].textContent, 'Custom colour');
    assert(
        /Colour now/.test(Array.from(document.querySelectorAll('.light-value'))[2].textContent),
        'warmth says the bulb shows a colour'
    );
    await press(K.UP);
    await press(K.UP);
    await press(K.UP);
    await press(K.RIGHT);
    assert.strictEqual(
        text('.light-row.focused .light-value'),
        'Warm · 2700 K',
        'a warmth step makes the bulb white again'
    );
    assert.strictEqual(Array.from(document.querySelectorAll('.light-value'))[3].textContent, 'White');
    await press(K.ENTER);
    assert.strictEqual(text('.light-row .switch-label'), 'Off', 'OK switches the light from any row');
    await press(K.ENTER);
    await press(K.BACK);
    assert.strictEqual($('.light-sheet'), null, 'Back closes the settings');
    assert($('.tile.focused.on'));
    // Some TVs report a held key as press/release pairs: still a long press, never a switch.
    for (let i = 0; i < 8; i++) {
        key('keydown', K.ENTER);
        key('keyup', K.ENTER);
        await settle(100);
    }
    await settle(300);
    assert($('.light-sheet'), 'press/release pairs while OK is held open the settings');
    assert($('.tile.focused.on'), 'and do not switch the light');
    await press(K.BACK);
    // Play/Pause (P in the browser) opens the settings without holding OK.
    await press(K.P);
    assert($('.light-sheet'), 'Play/Pause opens the light settings');
    assert(/hold OK or/.test(text('#hint')) === false);
    await press(K.BACK);
    assert(/hold OK or ▶❚❚/.test(text('#hint')));
    await press(K.UP);
    assert.strictEqual(text('.tile.focused .tile-title'), 'Worktop light');
    // A device without brightness or warmth just switches on a long press.
    await press(K.LEFT);
    key('keydown', K.ENTER);
    await settle(700);
    key('keyup', K.ENTER);
    await settle(300);
    assert.strictEqual($('.light-sheet'), null);
    assert($('.tile.focused.on'), 'a long press switches the outlet');
    await press(K.P);
    assert.strictEqual($('.light-sheet'), null);
    assert(/has no brightness or warmth/.test(text('#toast')), 'Play/Pause on an outlet explains why nothing opens');
    await press(K.ENTER);
    await settle(300);
    await press(K.RIGHT);
    await press(K.UP);
    await press(K.LEFT);
    assert.strictEqual(text('.tile.focused .tile-title'), 'Bright');
    await press(K.ENTER);
    await settle(200);
    assert(/Scene "Bright" started/.test(text('#toast')));
    await press(K.BACK);
    assert.strictEqual($('.tile.focused'), null);

    await press(K.RIGHT);
    assert.strictEqual(text('.tab.selected'), 'Settings');
    assert.strictEqual($('.panel'), null, 'Settings starts with no subsection open');
    await press(K.DOWN);
    assert.strictEqual(focusedTitle(), 'Location');
    await press(K.RIGHT);
    assert.strictEqual($('.panel'), null, 'Location does not open a subsection');

    // Edit location: OK saves trimmed text, Back discards.
    await press(K.ENTER);
    let input = $('#entry');
    assert(input && document.activeElement === input, 'TV keyboard input is focused');
    input.value = '  Test city  ';
    await press(K.ENTER, input);
    assert.strictEqual($('#entry'), null);
    assert.strictEqual(saved('dirigerajs.preview.settings').location, 'Test city');
    assert.strictEqual(window.localStorage.getItem('dirigerajs.state'), null, 'preview never writes real hub settings');
    await press(K.ENTER);
    input = $('#entry');
    input.value = 'Discard me';
    await press(K.ESC, input);
    assert.strictEqual(saved('dirigerajs.preview.settings').location, 'Test city');
    assert.strictEqual(focusedTitle(), 'Location', 'focus stays on the row after cancelling');

    await press(K.DOWN);
    assert.strictEqual($('.panel'), null, 'focusing Theme does not open it');
    assert(/›/.test(text('.row.focused')), 'rows that open options show a chevron');
    await press(K.ENTER); // theme gallery
    assert($('.panel.focused'), 'OK on Theme enters the gallery');
    assert(!/Home preview|Weather data by Open-Meteo/.test(text('.panel')), 'Settings only shows active controls');
    assert.deepStrictEqual(
        Array.from(document.querySelectorAll('.theme-group-title')).map(node => node.firstChild.textContent),
        THEME_GROUPS
    );
    assert.strictEqual(document.querySelectorAll('.theme-card').length, 24);
    assert.strictEqual(text('.theme-card.focused .theme-name'), 'Midnight', 'the gallery opens on the current theme');
    await press(K.RIGHT);
    await press(K.ENTER); // Deep blue
    assert.strictEqual(document.body.className, 'theme-ocean style-classic');
    assert.strictEqual(saved('dirigerajs.preview.settings').theme, 'ocean');
    assert.strictEqual(saved('dirigerajs.preview.settings').wallpaper, undefined);
    await press(K.DOWN);
    await press(K.ENTER); // Metro Teal, below Deep blue
    assert.strictEqual(document.body.className, 'theme-metro-teal style-metro');
    assert.strictEqual(saved('dirigerajs.preview.settings').theme, 'metro-teal');
    assert.strictEqual(document.body.style.getPropertyValue('--theme-base'), '#121212');
    assert.strictEqual(document.body.style.getPropertyValue('--theme-tile-on'), '#00695f');
    assert(/Metro Teal/.test(text('.panel .status')), 'the panel names the group and variant');
    assert.strictEqual(text('.theme-card.selected .theme-name'), 'Teal');
    await press(K.BACK);
    await press(K.RIGHT); // re-enter: Teal focused
    assert.strictEqual(text('.theme-card.focused .theme-name'), 'Teal');
    // Scrolled down the gallery, reaching the first group shows the panel heading again.
    let galleryScroll = 900;
    Object.defineProperty($('.panel'), 'scrollTop', {
        configurable: true,
        get: () => galleryScroll,
        set: value => {
            galleryScroll = value;
        }
    });
    await press(K.UP); // Deep blue, in the first group
    assert.strictEqual(galleryScroll, 0, 'the first group scrolls the panel back to its heading');
    await press(K.DOWN);
    assert.strictEqual(text('.theme-card.focused .theme-name'), 'Teal');

    // Clock options live together in one section and persist independently.
    await press(K.BACK);
    assert.strictEqual($('.panel'), null, 'Back hides the Theme section');
    // Wallpaper: Off, Static and Animated, saved as soon as one is chosen.
    await press(K.DOWN);
    assert.strictEqual($('.panel'), null, 'focusing Wallpaper does not open it');
    assert(/^Off · /.test(text('.row.focused .detail')), 'Wallpaper is off until chosen');
    await press(K.RIGHT);
    assert.strictEqual(text('.panel h2'), 'Wallpaper');
    assert.deepStrictEqual(
        Array.from(document.querySelectorAll('.choice-row .option-title')).map(node => node.textContent),
        [
            'Off',
            'Forest · Static',
            'Forest · Animated',
            'Cityscape · Static',
            'Cityscape · Animated',
            'Lakeside · Static',
            'Lakeside · Animated'
        ]
    );
    assert.strictEqual(text('.choice-row.focused .option-title'), 'Off', 'the section opens on the mode in use');
    assert.strictEqual(text('.choice-row.selected .choice-mark'), 'In use');
    assert(/OK: choose wallpaper or change intensity/.test(text('#hint')));
    await press(K.DOWN);
    await press(K.DOWN);
    await press(K.DOWN);
    await press(K.ENTER); // Cityscape · Static
    assert.strictEqual(saved('dirigerajs.preview.settings').wallpaperMode, 'static');
    assert.strictEqual(saved('dirigerajs.preview.settings').wallpaperScene, 'city');
    assert.strictEqual(text('.choice-row.selected .option-title'), 'Cityscape · Static');
    await press(K.DOWN);
    await press(K.DOWN);
    await press(K.DOWN);
    await press(K.DOWN);
    assert.strictEqual(text('.option-row.focused .segmented .active'), 'Balanced');
    await press(K.ENTER);
    assert.strictEqual(saved('dirigerajs.preview.settings').wallpaperIntensity, 'vivid');
    await press(K.ENTER);
    assert.strictEqual(saved('dirigerajs.preview.settings').wallpaperIntensity, 'subtle');
    document.querySelectorAll('.option-row.focused .segmented span')[2].click();
    await settle();
    assert.strictEqual(saved('dirigerajs.preview.settings').wallpaperIntensity, 'vivid');
    assert.strictEqual(text('.choice-row.selected .option-title'), 'Cityscape · Static');
    await press(K.UP);
    await press(K.UP);
    await press(K.UP);
    await press(K.UP);
    await press(K.UP);
    await press(K.UP);
    await press(K.ENTER); // Forest · Static
    assert.strictEqual(saved('dirigerajs.preview.settings').wallpaperScene, 'forest');
    assert.strictEqual(text('.choice-row.selected .option-title'), 'Forest · Static');
    assert.strictEqual($('.wallpaper'), null, 'the wallpaper only shows on Home');
    await press(K.BACK);
    assert.strictEqual($('.panel'), null, 'Back hides the Wallpaper section');
    assert(/^Forest · Static · /.test(text('.row.focused .detail')));

    await press(K.DOWN);
    assert.strictEqual($('.panel'), null, 'focusing Clock does not open it');
    await press(K.RIGHT); // Clock section
    assert.strictEqual(text('.panel h2'), 'Clock');
    assert.deepStrictEqual(
        Array.from(document.querySelectorAll('.option-row .option-title')).map(node => node.textContent),
        ['Time format', 'Show seconds']
    );
    assert.strictEqual(text('.option-row.focused .segmented .active'), '12-hour');
    await press(K.ENTER); // 24-hour
    assert.strictEqual(saved('dirigerajs.preview.settings').timeFormat, '24');
    assert.strictEqual(
        text('.option-row.focused .segmented .active'),
        '24-hour',
        'the choice is drawn as a two-way control'
    );
    assert.strictEqual($('.option-row .switch.on'), null);
    await press(K.DOWN);
    await press(K.ENTER); // seconds on
    assert.strictEqual(saved('dirigerajs.preview.settings').showSeconds, true);
    assert($('.option-row.focused .switch.on'), 'the switch shows On');
    row('Room preferences').click();
    await settle();
    assert.strictEqual($('.panel'), null, 'selecting another row hides the Clock section');
    row('Clock').click();
    await settle();
    assert.strictEqual(text('.panel h2'), 'Clock');
    await press(K.BACK);
    await press(K.BACK);
    await press(K.LEFT); // Home
    assert(/^\d\d:\d\d:\d\d$/.test(text('.clock-digits')));
    assert.strictEqual($('.clock-meridiem'), null);
    assert($('.clock-time.with-seconds'));
    await press(K.RIGHT);
    await press(K.DOWN);
    await press(K.ENTER);
    await press(K.ENTER); // 12-hour again
    assert.strictEqual(saved('dirigerajs.preview.settings').timeFormat, '12');
    await press(K.BACK);
    await press(K.BACK);
    await press(K.LEFT); // Home
    assert(/^\d{1,2}:\d\d:\d\d$/.test(text('.clock-digits')));
    assert(/^(am|pm)$/.test(text('.clock-meridiem')));

    document.querySelectorAll('.tab')[1].click();
    await settle();
    assert.strictEqual(audioTicks.length, 0, 'sounds are off by default');
    row('Navigation sounds').click();
    await settle();
    assert.strictEqual($('.panel'), null, 'Navigation sounds does not open a pane');
    assert(/feedback/.test(row('Navigation sounds').textContent));
    assert.strictEqual(row('Navigation sounds').querySelector('.switch-label').textContent, 'On');
    assert.strictEqual(row('Navigation sounds').getAttribute('aria-pressed'), 'true');
    assert.strictEqual(saved('dirigerajs.preview.settings').navigationSounds, true);
    assert.deepStrictEqual(audioTicks, [1040], 'enabling sounds plays confirmation');
    document.querySelectorAll('.tab')[0].click();
    await settle();
    await press(K.DOWN);
    await press(K.RIGHT);
    await press(K.DOWN);
    assert.strictEqual(text('.tile.focused .tile-title'), 'Coffee machine');
    let beforeDevicePress = audioTicks.length;
    key('keydown', K.ENTER);
    assert.strictEqual(audioTicks.length, beforeDevicePress + 1, 'device feedback is immediate on keydown');
    key('keyup', K.ENTER);
    await settle(300);
    assert.strictEqual(audioTicks.length, beforeDevicePress + 1, 'delayed device action does not duplicate the sound');
    // Restore the outlet so later tests see the original sample state.
    await press(K.ENTER);
    await settle(300);
    document.querySelectorAll('.tab')[1].click();
    await settle();
    await press(K.DOWN);
    assert.strictEqual(focusedTitle(), 'Navigation sounds');
    await press(K.DOWN);
    assert.strictEqual(audioTicks[audioTicks.length - 1], 780, 'remote focus movement plays feedback');
    await press(K.UP);
    const ticksBeforeDisable = audioTicks.length;
    await press(K.ENTER);
    assert.strictEqual(audioTicks.length, ticksBeforeDisable, 'disabling sounds stays silent');
    assert.strictEqual(row('Navigation sounds').querySelector('.switch-label').textContent, 'Off');
    assert.strictEqual(saved('dirigerajs.preview.settings').navigationSounds, false);
    row('Sound level').click();
    await settle();
    assert.strictEqual(saved('dirigerajs.preview.settings').navigationSoundLevel, 'high');
    assert.strictEqual(row('Sound level').querySelector('.row-value').textContent, 'High');
    const beforeTestSound = audioTicks.length;
    row('Test sound').click();
    await settle();
    assert.strictEqual(audioTicks.length, beforeTestSound + 1, 'test sound plays once while feedback is off');
    assert.strictEqual(
        saved('dirigerajs.preview.settings').navigationSounds,
        false,
        'preview does not enable navigation sounds'
    );

    row('Screen movement').click();
    await settle();
    assert.strictEqual($('.panel'), null, 'the switch does not open a pane');
    assert(/burn-in/.test(row('Screen movement').textContent), 'the row explains why movement is enabled');
    assert.strictEqual(row('Screen movement').querySelector('.switch-label').textContent, 'Off');
    assert.strictEqual(row('Screen movement').getAttribute('aria-pressed'), 'false');
    assert.strictEqual(saved('dirigerajs.preview.settings').screenMovement, false, 'click toggles in place');
    await press(K.ENTER);
    assert.strictEqual(saved('dirigerajs.preview.settings').screenMovement, true, 'OK toggles in place');
    assert.strictEqual(row('Screen movement').querySelector('.switch-label').textContent, 'On');
    await press(K.ENTER);
    assert.strictEqual(saved('dirigerajs.preview.settings').screenMovement, false);
    document.querySelectorAll('.tab')[0].click();
    await settle();
    assert.strictEqual($('.home').style.transform, '', 'Home stops shifting when movement is off');
    await press(K.DOWN);
    await press(K.ENTER);
    assert.strictEqual($('.forecast-expanded').style.transform, '', 'the expanded forecast also stops shifting');
    await press(K.BACK);
    document.querySelectorAll('.tab')[1].click();
    await settle();
    row('Screen movement').click();
    await settle();
    assert.strictEqual(saved('dirigerajs.preview.settings').screenMovement, true);

    row('Temperature unit').click();
    await settle();
    assert.strictEqual(saved('dirigerajs.preview.settings').temperatureUnit, 'F');
    assert.strictEqual(row('Temperature unit').querySelector('.row-value').textContent, '°F');
    assert.strictEqual($('.panel'), null, 'temperature unit changes on its row');
    document.querySelectorAll('.tab')[0].click();
    await settle(400); // preview geocoding and forecast each reply after 150 ms
    assert.strictEqual(text('.weather__temp'), '38°F');
    assert(/Temperature70\.5°F/.test(text('.weather__inside .weather__stats')));
    await press(K.DOWN);
    await press(K.ENTER);
    assert.deepStrictEqual(
        [text('.day-row .day-low'), text('.day-row .day-high')],
        ['31°', '39°'],
        'unit in the heading, not on every number'
    );
    assert.strictEqual(text('.caption-unit'), '°F');
    assert(/70\.5°/.test(text('.indoor-strip')));
    await press(K.UP);
    assert(/70\.5°F/.test(text('.indoor-card .indoor-rows')), 'the focused strip shows every reading');
    await press(K.BACK);
    document.querySelectorAll('.tab')[1].click();
    await settle();
    row('Temperature unit').click();
    await settle();
    assert.strictEqual(saved('dirigerajs.preview.settings').temperatureUnit, 'C');
    await press(K.ENTER);
    assert.strictEqual(saved('dirigerajs.preview.settings').temperatureUnit, 'F', 'OK also switches units');
    await press(K.ENTER);
    assert.strictEqual(saved('dirigerajs.preview.settings').temperatureUnit, 'C');

    row('App title').click();
    await settle();
    input = $('#entry');
    assert.strictEqual(input.maxLength, Model.TITLE_MAX_LENGTH);
    input.value = 'My home';
    await press(K.ENTER, input);
    assert.strictEqual(text('.brand'), 'MY HOME');
    assert.strictEqual(saved('dirigerajs.preview.settings').title, 'My home');
    row('App title').click();
    await settle();
    input = $('#entry');
    input.value = '';
    await press(K.ENTER, input);
    assert.strictEqual(text('.brand'), 'DIRIGERA', 'an empty title restores the default');

    // Mouse works in the preview too.
    document.querySelectorAll('.tab')[2].click();
    await settle();
    assert(row('Refresh rooms, devices and scenes'));
    row('Diagnostics').click();
    await settle();
    assert.strictEqual(text('#page-heading h1'), 'Diagnostics');
    assert(document.querySelectorAll('#log li').length > 0);
    assert(/Browser engine:/.test(document.querySelector('.panel').textContent));
    row('Browser-only HTTPS test').click();
    await settle();
    assert(/no hub request/.test(text('#toast')));

    // Right focuses the log panel; Up/Down scroll it; Left/Back return to the choices.
    const panel = $('#panel');
    let scrollTop = 0;
    Object.defineProperty(panel, 'clientHeight', { value: 200 });
    Object.defineProperty(panel, 'scrollTop', {
        get: () => scrollTop,
        set: value => {
            scrollTop = value;
        }
    });
    await press(K.RIGHT);
    assert(panel.classList.contains('focused'));
    assert.strictEqual(focusedTitle(), null, 'no row is highlighted while the panel has focus');
    assert(/scroll/.test(text('#hint')));
    await press(K.DOWN);
    await press(K.DOWN);
    assert.strictEqual(scrollTop, 120, 'arrows scroll a few lines (0.3 of at least 200px each)');
    await press(K.CHANNEL_DOWN);
    assert.strictEqual(scrollTop, 290, 'Channel Down scrolls most of a page');
    await press(K.PAGE_UP);
    await press(K.PAGE_UP);
    assert.strictEqual(scrollTop, 0, 'scrolling stops at the top');
    await press(K.BACK);
    assert(!panel.classList.contains('focused'));
    assert.strictEqual(focusedTitle(), 'Browser-only HTTPS test');
    assert(/Right: log/.test(text('#hint')));

    await press(K.BACK);
    assert.strictEqual(text('.tab.selected'), 'Dirigera');
    assert.deepStrictEqual(
        Array.from(document.querySelectorAll('.row-section')).map(node => node.textContent),
        ['Connect', 'Manage']
    );

    // Pairing in the preview completes on its own after the sample delays.
    assert.strictEqual(row('Complete pairing'), null);
    row('Start pairing').click();
    await settle(200);
    assert(/s left/.test(text('.row.busy .detail')), 'the pairing row shows the countdown');
    assert(/Press the action button/.test(text('#toast')));
    assert(row('Cancel pairing'));
    assert.strictEqual(text('#mode'), 'Sample data · browser preview');
    await settle(250);
    assert(/Sample pairing completed/.test(text('#toast')));
    assert.strictEqual(row('Cancel pairing'), null);
    assert.strictEqual(window.localStorage.getItem('dirigerajs.state'), null);

    // The inventory is shown in the panel, not as rows.
    row('Refresh rooms, devices and scenes').click();
    await settle(250);
    assert.strictEqual(row('Floor lamp'), null);
    const nodeTitles = () =>
        Array.from(document.querySelectorAll('.tree-node .tree-title')).map(node => node.textContent);
    const focusedNode = () => text('.tree-node.focused .tree-title');
    assert.deepStrictEqual(nodeTitles(), ['Bedroom', 'Kitchen', 'Living room', 'Scenes'], 'rooms start closed');
    await press(K.RIGHT);
    assert.strictEqual(focusedNode(), 'Bedroom');
    assert.strictEqual(
        text('.tree-node.focused .tree-detail'),
        '1 device',
        'a closed room shows only its device count'
    );
    assert(/OK\/Right: open/.test(text('#hint')));
    await press(K.DOWN);
    await press(K.DOWN);
    assert.strictEqual(text('.tree-node.focused .tree-detail'), '3 devices');
    await press(K.ENTER);
    assert.deepStrictEqual(nodeTitles(), [
        'Bedroom',
        'Kitchen',
        'Living room',
        'Ceiling light',
        'Floor lamp',
        'VINDSTYRKA',
        'Scenes'
    ]);
    assert(/light · On · 70%/.test(Array.from(document.querySelectorAll('.tree-node.item'))[1].textContent));
    assert(
        /21\.4°C · 45% · PM2\.5 4 · VOC 102/.test(
            Array.from(document.querySelectorAll('.tree-node.item'))[2].textContent
        ),
        'a sensor shows its readings'
    );
    await press(K.RIGHT);
    assert.strictEqual(focusedNode(), 'Ceiling light', 'Right enters an open room');
    await press(K.LEFT);
    assert.strictEqual(focusedNode(), 'Living room', 'Left goes to the room');
    await press(K.LEFT);
    assert.deepStrictEqual(nodeTitles(), ['Bedroom', 'Kitchen', 'Living room', 'Scenes'], 'Left closes the room');
    $('.tree-node.group').click(); // mouse opens a room too
    await settle();
    assert(nodeTitles().indexOf('TIMMERFLOTTE') > 0);
    const sensorNode = Array.from(document.querySelectorAll('.tree-node.item')).find(node =>
        /TIMMERFLOTTE/.test(node.textContent)
    );
    assert.strictEqual(
        sensorNode.querySelector('.tree-battery').textContent,
        '12%',
        'a battery device shows its level'
    );
    assert(sensorNode.querySelector('.tree-battery.low'), 'a low battery is marked');
    Array.from(document.querySelectorAll('.tree-node.group'))[1].click(); // Kitchen: a remote at 64%, lights without a battery
    await settle();
    const kitchenItems = Array.from(document.querySelectorAll('.tree-node.item'));
    const remote = kitchenItems.find(node => /STYRBAR/.test(node.textContent));
    assert.strictEqual(remote.querySelector('.tree-battery:not(.low)').textContent, '64%');
    assert(/remote/.test(remote.querySelector('.tree-detail').textContent), 'hub types get readable names');
    assert(
        /3 rooms · 8 devices · 2 scenes · 1 low battery/.test(text('.panel h2')),
        "a sensor's parts count as one device"
    );
    assert.strictEqual(
        kitchenItems.find(node => /Worktop light/.test(node.textContent)).querySelector('.tree-battery'),
        null,
        'devices without a battery show none'
    );
    Array.from(document.querySelectorAll('.tree-node.group'))[1].click(); // close Kitchen again
    await settle();
    await press(K.UP);
    await press(K.UP);
    await press(K.UP);
    await press(K.UP); // back to Bedroom, the first node
    await press(K.UP);
    await press(K.LEFT);
    await press(K.LEFT);
    assert(!$('#panel').classList.contains('focused'), 'Left on a closed room returns to the choices');

    // Forget needs two presses.
    row('Forget pairing').click();
    await settle();
    assert(row('Press OK again to forget pairing'));
    row('Press OK again to forget pairing').click();
    await settle();
    assert(/Pairing forgotten/.test(text('#toast')));

    // Home shows the (sample) weather for the saved location and the device tiles.
    document.querySelectorAll('.tab')[0].click();
    await settle();
    assert(/Pair with your DIRIGERA hub/.test(text('.devices-empty')), 'no tiles after forgetting the pairing');
    assert.strictEqual(text('.weather__temp'), '3°C', 'current temperature');
    assert.strictEqual(
        text('#weather-title'),
        'Test city',
        'the preview names the weather after the location typed in Settings'
    );
    assert.strictEqual(document.querySelectorAll('.weather > .weather__stats > div').length, 3);
    assert.strictEqual(document.querySelectorAll('.hourly li').length, 6, 'six upcoming hours');
    assert.strictEqual($('#hourly-title'), null, 'hourly forecast has no visible heading');
    assert.strictEqual($('.weather__hourly').getAttribute('aria-label'), 'Hourly forecast');
    assert.strictEqual(
        $('.weather__hourly').nextElementSibling.className,
        'weather__inside',
        'Inside follows the hourly forecast'
    );
    assert.strictEqual(
        text('.weather__feels'),
        'Feels like -1°C · H 4°C L -1°C',
        'feels-like shows when 3° or more off'
    );
    assert.strictEqual($('.weather-hint'), null, 'the weather card has no forecast hint');
    await press(K.DOWN);
    assert($('.weather.focused'), 'Down from Home menu focuses weather even without paired devices');
    assert.strictEqual($('.weather-hint'), null, 'focusing weather does not add a forecast hint');
    await press(K.ENTER);
    assert.strictEqual(document.querySelectorAll('.day-row').length, 14);
    assert.deepStrictEqual(
        Array.from(document.querySelectorAll('.day-column .caption')).map(node => node.firstChild.textContent),
        ['Next 7 days', 'The week after']
    );
    assert.strictEqual($('.weather-details'), null, 'expanded forecast does not repeat current outdoor conditions');
    assert.strictEqual($('.indoor-details'), null, 'indoor details disappear after forgetting the hub');
    assert.strictEqual(
        document.querySelectorAll('.weekend-band .day-row.weekend').length,
        4,
        'two full weeks include four weekend cards'
    );
    assert.strictEqual(text('.day-date'), 'Today', 'the first day is labelled Today');
    assert(
        /Coldest night -5° on [A-Z][a-z]+day\./.test(text('.forecast-summary')),
        'a summary sentence heads the forecast'
    );
    assert.strictEqual($('.weekend-label'), null, 'weekend bands carry no label: the shading is enough');
    assert($('.day-row.today .day-now'), "today's bar marks the current temperature");
    assert.strictEqual(text('.forecast-expanded-head h1'), 'Test city');
    assert(/translate\(/.test($('.forecast-expanded').style.transform), 'expanded forecast shifts against burn-in');
    assert.strictEqual(text('.forecast-credit'), 'Weather data by Open-Meteo.com · CC BY 4.0');
    assert.strictEqual($('.forecast-expanded-head button'), null);
    assert(
        document.querySelectorAll('.day-row .wx-weatherSnow').length > 0,
        'days use the drawn icons in their condition colour'
    );
    assert(!/[☀☾⛅☁☂❄⚡]/.test(text('.day-list')), 'no font symbols left');
    assert.strictEqual(text('.day-row.today .day-rain'), '25%', 'chance shown from 20%, amount only from 1 mm');
    assert(/80% · 4\.5 mm/.test(text('.day-list')));
    assert(document.querySelectorAll('.day-alert .icon').length >= 3, 'days with alerts carry a warning icon');
    assert(/First frost, low of -1°/.test(text('.day-alerts')), 'the day panel spells out the alerts');
    // The focused day fills the panel; arrows move between days.
    const focusedDay = () => Number($('.day-row.focused').getAttribute('data-index'));
    assert.strictEqual(focusedDay(), 0, 'the expanded forecast opens on today');
    assert.strictEqual(text('.day-panel-title'), 'Today · Now');
    assert(
        /^(New|Full|First|Last|Waxing|Waning) .* · \d+%$/.test(text('.fact-moon')),
        'the selected day shows its moon phase and illumination'
    );
    assert.strictEqual(
        document.querySelectorAll('.day-row .wx-weatherMoon').length,
        0,
        'whole-day summaries do not use current-night icons'
    );
    assert(/feels like -1°/.test(text('.day-panel-sub')), 'today shows feels-like when it differs by 3° or more');
    assert($('.day-chart .chart-line') && $('.day-chart .chart-area'), 'the panel charts the hours, filled below');
    assert(document.querySelectorAll('.day-chart .chart-hour').length >= 4, 'with a time label every three hours');
    assert($('.day-chart .chart-now') && text('.chart-now-label') === 'Now', 'today marks now');
    assert(document.querySelectorAll('.day-chart .chart-sun').length >= 1, 'and the sunrise or sunset ahead');
    assert(/of daylight/.test(text('.day-facts')) && /than yesterday/.test(text('.day-facts')));
    await press(K.DOWN);
    assert.strictEqual(focusedDay(), 1, 'Down moves to tomorrow');
    assert.notStrictEqual(text('.day-panel-title'), 'Today · Now', 'the panel follows the focus');
    assert(/, \d+ [A-Z][a-z]+$/.test(text('.day-panel-title')), 'other days are named in full');
    assert(/than the day before/.test(text('.day-facts')));
    await press(K.RIGHT);
    assert.strictEqual(focusedDay(), 8, 'Right moves to the same row of the week after');
    await press(K.CHANNEL_UP);
    assert.strictEqual(focusedDay(), 1, 'Channel Up returns to the first column');
    await press(K.UP);
    await press(K.UP);
    assert.strictEqual(focusedDay(), 0, 'Up stops at today');
    document.querySelectorAll('.day-row')[5].click();
    await settle();
    assert.strictEqual(focusedDay(), 5, 'a click chooses a day');
    // Ten minutes without a key close the forecast; each key starts the ten minutes again. The
    // timer is captured rather than waited for.
    const realTimeout = window.setTimeout;
    const idle = [];
    window.setTimeout = (callback, delay) => {
        if (delay === 10 * 60 * 1000) {
            idle.push(callback);
            return 0;
        }
        return realTimeout(callback, delay);
    };
    await press(K.DOWN);
    window.setTimeout = realTimeout;
    assert.strictEqual(idle.length, 1, 'a key in the forecast restarts the idle timer');
    idle[0]();
    await settle();
    assert($('.weather.focused') && !$('.day-row'), 'after ten idle minutes the dashboard returns');
    await press(K.ENTER);
    assert($('.day-row'), 'open again');
    await press(K.BACK);
    assert($('.weather.focused'), 'Back returns to the weather card');
    $('.weather').click();
    await settle();
    assert.strictEqual(document.querySelectorAll('.day-row').length, 14, 'weather is clickable in preview');
    await press(K.BACK);
    assert($('.weather.focused'));

    // The wallpaper (Static, chosen in Settings above): behind the Home dashboard only, never
    // focused, and one timer and listener however often Home is left and shown again.
    const wallpaper = () => document.querySelectorAll('.wallpaper');
    await settle(60); // effects run after the next frame
    assert.strictEqual(wallpaper().length, 1, 'the wallpaper is behind the Home dashboard');
    assert(wallpaper()[0].classList.contains('static'));
    assert.strictEqual(wallpaper()[0].getAttribute('data-intensity'), 'vivid');
    assert.strictEqual(wallpaper()[0].getAttribute('aria-hidden'), 'true');
    assert.strictEqual(wallpaper()[0].querySelector('[tabindex], button, a'), null, 'nothing in it can take focus');
    assert(
        /^(clear|partly|overcast|fog|rain|snow|storm|neutral) (night|dawn|day|dusk|twilight)$/.test(
            wallpaper()[0].getAttribute('data-scene')
        ),
        'the scene follows the sample weather and daylight: ' + wallpaper()[0].getAttribute('data-scene')
    );
    const intervals = new Set();
    const listeners = { count: 0 };
    const { setInterval: realSetInterval, clearInterval: realClearInterval } = window;
    const realAdd = document.addEventListener.bind(document);
    const realRemove = document.removeEventListener.bind(document);
    window.setInterval = (callback, ms) => {
        const timer = realSetInterval(callback, ms);
        intervals.add(timer);
        return timer;
    };
    window.clearInterval = timer => {
        intervals.delete(timer);
        realClearInterval(timer);
    };
    document.addEventListener = (type, listener, options) => {
        if (type === 'visibilitychange') listeners.count++;
        realAdd(type, listener, options);
    };
    document.removeEventListener = (type, listener, options) => {
        if (type === 'visibilitychange') listeners.count--;
        realRemove(type, listener, options);
    };
    for (let trip = 0; trip < 20; trip++) {
        await press(K.ENTER); // the expanded forecast
        assert.strictEqual(wallpaper().length, 0, 'no wallpaper behind the expanded forecast');
        await press(K.BACK);
        assert.strictEqual(wallpaper().length, 1);
    }
    assert(intervals.size <= 1, "at most the shown wallpaper's own timer is running: " + intervals.size);
    assert(listeners.count <= 1, 'at most one wallpaper visibility listener: ' + listeners.count);
    Object.assign(window, { setInterval: realSetInterval, clearInterval: realClearInterval });
    document.addEventListener = realAdd;
    document.removeEventListener = realRemove;
    // Animated and Off, chosen with the mouse; Off restores the theme's own background.
    const chooseWallpaper = async index => {
        document.querySelectorAll('.tab')[1].click();
        await settle();
        row('Wallpaper').click();
        await settle();
        document.querySelectorAll('.choice-row')[index].click();
        await settle();
        document.querySelectorAll('.tab')[0].click();
        await settle(120);
    };
    await chooseWallpaper(2);
    assert(wallpaper()[0].classList.contains('animated'), 'Animated, where the engine does not ask for less motion');
    assert.strictEqual(wallpaper()[0].getAttribute('data-landscape'), 'forest');
    await chooseWallpaper(4);
    assert(wallpaper()[0].classList.contains('animated'));
    assert.strictEqual(wallpaper()[0].getAttribute('data-landscape'), 'city', 'Cityscape is baked into the bitmap');
    assert.strictEqual(saved('dirigerajs.preview.settings').wallpaperScene, 'city');
    await chooseWallpaper(6);
    assert.strictEqual(wallpaper()[0].getAttribute('data-landscape'), 'lake');
    assert.strictEqual(saved('dirigerajs.preview.settings').wallpaperScene, 'lake');
    await chooseWallpaper(0);
    assert.strictEqual(wallpaper().length, 0, 'Off shows the theme background');
    await settle();
    assert(wallpaperCanvas.draws.length > 0, 'the wallpaper drew scenery bitmaps');
    assert(
        wallpaperCanvas.draws.every(draw => draw.canvas.width === 0),
        'Off frees every scenery bitmap, including the one kept for returning Home'
    );
    assert.strictEqual(saved('dirigerajs.preview.settings').wallpaperMode, 'off');
    assert.strictEqual(saved('dirigerajs.preview.settings').wallpaperIntensity, 'vivid');

    document.querySelectorAll('.tab')[1].click();
    await settle();
    row('Temperature unit').click();
    await settle();
    assert(/Fahrenheit selected/.test(text('#toast')));
    await settle(6100);
    assert.strictEqual(text('#toast'), '', 'the toast clears after six seconds');
    row('Temperature unit').click();
    await settle();
    assert(/Celsius selected/.test(text('#toast')), 'a later message appears normally');

    // Reload a preview with a fresh cache from before samplePlaces used the typed city name.
    // A fresh cache skips geocoding, so both headings must be repaired during restoration.
    const reloaded = new JSDOM(html, { url: 'http://localhost/', runScripts: 'outside-only', pretendToBeVisual: true });
    try {
        const storedWeather = saved('dirigerajs.preview.cache.weather');
        storedWeather.location = 'Harbor City, XX';
        storedWeather.place.name = 'Sample city';
        storedWeather.fetchedAt = Date.now();
        storedWeather.format = Weather.FORMAT;
        reloaded.window.localStorage.setItem(
            'dirigerajs.preview.settings',
            JSON.stringify({ location: storedWeather.location })
        );
        reloaded.window.localStorage.setItem('dirigerajs.preview.cache.weather', JSON.stringify(storedWeather));
        reloaded.window.console.log = () => {};
        reloaded.window.XMLHttpRequest = function () {
            throw new Error('Preview must not send a network request');
        };
        reloaded.window.eval(bundle);
        await settle();
        const doc = reloaded.window.document;
        assert.strictEqual(
            doc.querySelector('#weather-title').textContent,
            'Harbor City',
            'old cached sample label follows saved location on reload'
        );
        assert.strictEqual(
            doc.querySelector('.weather__temp').textContent,
            '3°C',
            'cached sample conditions remain available'
        );
        doc.querySelector('.weather').click();
        await settle();
        assert.strictEqual(
            doc.querySelector('.forecast-expanded-head h1').textContent,
            'Harbor City',
            'expanded forecast also uses the saved city'
        );
    } finally {
        reloaded.window.close();
    }

    window.close();
    console.log('UI tests passed');
}

run().catch(error => {
    console.error(error);
    process.exit(1);
});
