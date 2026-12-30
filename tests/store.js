'use strict';
// Store tests against a scripted fake platform: no DOM, no timers, no network.
const assert = require('assert');
const Weather = require('../js/weather.js');
const Protocol = require('../shared/protocol.js');
const Store = require('../js/store.js');

const CMD = Protocol.COMMANDS;
const PIN_A = 'A'.repeat(64);
const PIN_B = 'B'.repeat(64);

// Service calls are queued; tests answer them explicitly with reply().
function fakePlatform(options) {
    const opts = Object.assign({ settings: {}, token: null, clearError: null, saveError: null }, options);
    const platform = {
        preview: false,
        tokenStoreName: 'fake store',
        sampleInventory: null,
        calls: [],
        saved: [],
        secret: opts.token,
        clears: 0,
        call(cmd, args, timeoutMs, callback) {
            platform.calls.push({ cmd, args, callback });
        },
        credentials: {
            load: callback => callback(null, platform.secret),
            save: (token, callback) => {
                if (opts.saveError) return callback(new Error(opts.saveError));
                platform.secret = token;
                callback(null);
            },
            clear: () => {
                platform.clears++;
                if (opts.clearError) return new Error(opts.clearError);
                platform.secret = null;
                return null;
            }
        },
        loadSettings: () =>
            Object.assign(
                {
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
                    screenMovement: true
                },
                opts.settings
            ),
        saveSettings: settings => platform.saved.push(JSON.parse(JSON.stringify(settings))),
        directHttpsTest: (address, callback) => callback(null, { status: 200 }),
        cached: Object.assign({}, opts.cached),
        cache: {
            load: name => (name in platform.cached ? JSON.parse(JSON.stringify(platform.cached[name])) : null),
            save: (name, value) => {
                platform.cached[name] = value;
            }
        },
        requests: [],
        getJson(url, timeoutMs, callback) {
            platform.requests.push({ url, callback });
        },
        // Answer the oldest pending JSON request.
        respond(error, json) {
            assert(platform.requests.length, 'no pending JSON request');
            const request = platform.requests.shift();
            request.callback(error, json);
            return request;
        },
        quit: () => true,
        // Answer the oldest pending call for `cmd`.
        reply(cmd, error, result) {
            const index = platform.calls.findIndex(call => call.cmd === cmd);
            assert(
                index >= 0,
                'no pending ' + cmd + ' call; pending: ' + platform.calls.map(call => call.cmd).join(', ')
            );
            const call = platform.calls.splice(index, 1)[0];
            call.callback(error, result);
            return call;
        },
        pending: cmd => platform.calls.filter(call => call.cmd === cmd).length
    };
    return platform;
}

function setup(options) {
    const platform = fakePlatform(options);
    const store = Store.create(platform);
    store.init();
    if (platform.pending(CMD.INFO))
        platform.reply(CMD.INFO, null, { node: 'v4.4.3', openssl: '1.0.2', interfaces: [] });
    return { platform, store, state: store.state };
}

const lastNotice = state => state.lastNotice;
const tests = [];
const test = (name, fn) => tests.push({ name, fn });

test('init restores a token only for a pinned, valid hub', () => {
    const paired = setup({ settings: { address: '192.168.1.20', fingerprint: PIN_A }, token: 'secret' });
    assert.strictEqual(paired.state.settings.token, 'secret');
    assert(paired.state.credentialReady);

    const orphan = setup({ settings: { address: '', fingerprint: null }, token: 'orphan' });
    assert.strictEqual(orphan.state.settings.token, null);
    assert.strictEqual(orphan.platform.secret, null, 'orphaned token must be removed from secure storage');
});

test('saved settings never contain the token', () => {
    const { platform, store } = setup({ settings: { address: '192.168.1.20', fingerprint: PIN_A }, token: 'secret' });
    store.setLocation('Vilnius');
    platform.saved.forEach(saved => assert(!saved.token, 'token leaked into saved settings'));
});

test('invalid address is rejected without touching pairing', () => {
    const { platform, store, state } = setup({
        settings: { address: '192.168.1.20', fingerprint: PIN_A },
        token: 'secret'
    });
    assert.strictEqual(store.setAddress('999.1.1.1'), false);
    assert.strictEqual(state.settings.address, '192.168.1.20');
    assert.strictEqual(state.settings.token, 'secret');
    assert.strictEqual(platform.clears, 0);
});

test('new address resets pin, token and pending trust', () => {
    const { platform, store, state } = setup({
        settings: { address: '192.168.1.20', fingerprint: PIN_A },
        token: 'secret'
    });
    state.proposed = { address: '192.168.1.20', fingerprint: PIN_B };
    assert(store.setAddress('192.168.1.30'));
    assert.deepStrictEqual(
        [state.settings.address, state.settings.fingerprint, state.settings.token, state.proposed],
        ['192.168.1.30', null, null, null]
    );
    assert.strictEqual(platform.secret, null);
    assert.strictEqual(platform.saved[platform.saved.length - 1].address, '192.168.1.30');
});

test('address change is refused when secure storage cannot be cleared', () => {
    const { store, state } = setup({
        settings: { address: '192.168.1.20', fingerprint: PIN_A },
        token: 'secret',
        clearError: 'locked'
    });
    assert.strictEqual(store.setAddress('192.168.1.30'), false);
    assert.strictEqual(state.settings.address, '192.168.1.20');
    assert.strictEqual(state.settings.fingerprint, PIN_A);
    assert(/locked/.test(lastNotice(state)));
});

test('status proposes the certificate; trust pins it', () => {
    const { platform, store, state } = setup({ settings: { address: '192.168.1.20' } });
    store.checkStatus();
    assert.deepStrictEqual(state.operation, { row: 'status', label: 'Hub status' });
    platform.reply(CMD.STATUS, null, { fingerprint: PIN_A, apiVersion: '1' });
    assert.strictEqual(state.operation, null);
    assert.deepStrictEqual(state.proposed, { address: '192.168.1.20', fingerprint: PIN_A });
    store.trustProposed();
    assert.strictEqual(state.settings.fingerprint, PIN_A);
    assert.strictEqual(state.proposed, null);
});

test('trust is refused for a certificate seen at another address', () => {
    const { store, state } = setup({ settings: { address: '192.168.1.20' } });
    state.proposed = { address: '192.168.1.99', fingerprint: PIN_A };
    store.trustProposed();
    assert.strictEqual(state.settings.fingerprint, null);
});

test('changed certificate is offered for review, not trusted', () => {
    const { platform, store, state } = setup({
        settings: { address: '192.168.1.20', fingerprint: PIN_A },
        token: 'secret'
    });
    store.checkStatus();
    platform.reply(CMD.STATUS, { code: 'CERT_CHANGED', message: 'changed', fingerprint: PIN_B });
    assert.deepStrictEqual(state.proposed, { address: '192.168.1.20', fingerprint: PIN_B });
    assert.strictEqual(state.settings.fingerprint, PIN_A);
});

test('rejected token is removed everywhere', () => {
    const { platform, store, state } = setup({
        settings: { address: '192.168.1.20', fingerprint: PIN_A },
        token: 'secret'
    });
    state.inventory = { rooms: [], devices: [], scenes: [] };
    store.refreshInventory();
    assert.strictEqual(platform.calls[0].args.token, 'secret');
    platform.reply(CMD.INVENTORY, { code: 'UNAUTHORIZED', message: 'rejected' });
    assert.strictEqual(state.settings.token, null);
    assert.strictEqual(state.inventory, null);
    assert.strictEqual(platform.secret, null);
    assert.strictEqual(state.settings.fingerprint, PIN_A, 'pin survives a rejected token');
});

test('one operation at a time', () => {
    const { platform, store, state } = setup({ settings: { address: '192.168.1.20' } });
    store.scan();
    store.checkStatus();
    assert.strictEqual(platform.pending(CMD.STATUS), 0);
    assert(/Please wait/.test(lastNotice(state)));
    platform.reply(CMD.SCAN, null, {
        hubs: [{ address: '192.168.1.40', port: 8443, name: 'hub', service: '_ihsp._tcp' }],
        notes: []
    });
    assert.strictEqual(state.hubs.length, 1);
    store.checkStatus();
    assert.strictEqual(platform.pending(CMD.STATUS), 1);
});

test('pairing: starting → waiting → saving → paired', () => {
    const { platform, store, state } = setup({ settings: { address: '192.168.1.20', fingerprint: PIN_A } });
    store.startPairing();
    assert.strictEqual(state.pairing.phase, 'starting');
    platform.reply(CMD.PAIR_BEGIN, null, { expiresInSeconds: 60 });
    assert.strictEqual(state.pairing.phase, 'waiting');
    assert(store.isBusy());
    platform.reply(CMD.PAIR_WAIT, null, { token: 'new-token' });
    assert.strictEqual(state.pairing.phase, 'idle');
    assert.strictEqual(state.settings.token, 'new-token');
    assert.strictEqual(platform.secret, 'new-token');
});

test('cancelled pairing ignores a late token and tells the service', () => {
    const { platform, store, state } = setup({ settings: { address: '192.168.1.20', fingerprint: PIN_A } });
    store.startPairing();
    platform.reply(CMD.PAIR_BEGIN, null, { expiresInSeconds: 60 });
    store.cancelPairing();
    assert.strictEqual(state.pairing.phase, 'idle');
    assert.strictEqual(platform.pending(CMD.PAIR_CANCEL), 1);
    platform.reply(CMD.PAIR_WAIT, null, { token: 'late-token' });
    assert.strictEqual(state.settings.token, null);
    assert.strictEqual(platform.secret, null);
});

test('pairing needs a trusted certificate', () => {
    const { platform, store, state } = setup({ settings: { address: '192.168.1.20' } });
    store.startPairing();
    assert.strictEqual(platform.pending(CMD.PAIR_BEGIN), 0);
    assert.strictEqual(state.pairing.phase, 'idle');
});

test('token is not kept when secure storage fails', () => {
    const { platform, store, state } = setup({
        settings: { address: '192.168.1.20', fingerprint: PIN_A },
        saveError: 'full'
    });
    store.startPairing();
    platform.reply(CMD.PAIR_BEGIN, null, { expiresInSeconds: 60 });
    platform.reply(CMD.PAIR_WAIT, null, { token: 'new-token' });
    assert.strictEqual(state.settings.token, null);
    assert.strictEqual(state.pairing.phase, 'idle');
    assert(/storage failed/.test(lastNotice(state)));
});

test('forget clears pin and token', () => {
    const { platform, store, state } = setup({
        settings: { address: '192.168.1.20', fingerprint: PIN_A },
        token: 'secret'
    });
    store.forgetPairing();
    assert.strictEqual(state.settings.fingerprint, null);
    assert.strictEqual(state.settings.token, null);
    assert.strictEqual(platform.secret, null);
    assert.strictEqual(state.settings.address, '192.168.1.20', 'address is kept');
});

test('heartbeat reports only changes in reachability', () => {
    const { platform, store, state } = setup({});
    const before = state.logs.length;
    store.heartbeat();
    platform.reply(CMD.PING, null, {});
    assert.strictEqual(state.logs.length, before, 'still reachable: no log entry');
    store.heartbeat();
    platform.reply(CMD.PING, { code: 'TIMEOUT', message: 'gone' });
    store.heartbeat();
    platform.reply(CMD.PING, { code: 'TIMEOUT', message: 'gone' });
    store.heartbeat();
    platform.reply(CMD.PING, null, {});
    const texts = state.logs.slice(0, state.logs.length - before).map(entry => entry.text);
    assert.deepStrictEqual(texts, ['Hub service available again.', 'Hub service unreachable: gone']);
});

test('subscribers are notified and can unsubscribe', () => {
    const { store } = setup({});
    let calls = 0;
    const unsubscribe = store.subscribe(() => calls++);
    store.setTheme('ocean');
    unsubscribe();
    store.setTheme('forest');
    assert.strictEqual(calls, 1);
});

test('clock options save independently and reject invalid values', () => {
    const { platform, store, state } = setup({});
    const before = platform.saved.length;
    store.setTimeFormat('24');
    store.setShowSeconds(true);
    assert.deepStrictEqual([state.settings.timeFormat, state.settings.showSeconds], ['24', true]);
    assert.deepStrictEqual([platform.saved[before].timeFormat, platform.saved[before].showSeconds], ['24', false]);
    assert.deepStrictEqual(
        [platform.saved[before + 1].timeFormat, platform.saved[before + 1].showSeconds],
        ['24', true]
    );
    store.setTimeFormat('invalid');
    store.setShowSeconds('true');
    assert.strictEqual(platform.saved.length, before + 2);
});

test('navigation sounds stay off by default and persist when enabled', () => {
    const { platform, store, state } = setup({});
    assert.strictEqual(state.settings.navigationSounds, false);
    store.setNavigationSounds(true);
    assert.strictEqual(state.settings.navigationSounds, true);
    assert.strictEqual(platform.saved[platform.saved.length - 1].navigationSounds, true);
    store.setNavigationSounds('true');
    assert.strictEqual(state.settings.navigationSounds, true);
});

test('navigation sound level persists and rejects invalid levels', () => {
    const { platform, store, state } = setup({});
    assert.strictEqual(state.settings.navigationSoundLevel, 'medium');
    store.setNavigationSoundLevel('high');
    assert.strictEqual(platform.saved[platform.saved.length - 1].navigationSoundLevel, 'high');
    store.setNavigationSoundLevel('invalid');
    assert.strictEqual(state.settings.navigationSoundLevel, 'high');
});

test('screen movement preference persists and rejects non-booleans', () => {
    const { platform, store, state } = setup({});
    assert.strictEqual(state.settings.screenMovement, true);
    store.setScreenMovement(false);
    assert.strictEqual(state.settings.screenMovement, false);
    assert.strictEqual(platform.saved[platform.saved.length - 1].screenMovement, false);
    const count = platform.saved.length;
    store.setScreenMovement('false');
    assert.strictEqual(platform.saved.length, count);
});

test('temperature unit persists and rejects unknown units', () => {
    const { platform, store, state } = setup({});
    assert.strictEqual(state.settings.temperatureUnit, 'C');
    store.setTemperatureUnit('F');
    assert.strictEqual(state.settings.temperatureUnit, 'F');
    assert.strictEqual(platform.saved[platform.saved.length - 1].temperatureUnit, 'F');
    const count = platform.saved.length;
    store.setTemperatureUnit('fahrenheit');
    assert.strictEqual(platform.saved.length, count);
});

test('app title is bounded and an empty title restores the default', () => {
    const { platform, store, state } = setup({});
    store.setTitle('  My   home  ');
    assert.strictEqual(state.settings.title, 'My home');
    assert.strictEqual(platform.saved[platform.saved.length - 1].title, 'My home');
    store.setTitle('12345678901234567890');
    assert.strictEqual(state.settings.title, '1234567890123456');
    store.setTitle('');
    assert.strictEqual(state.settings.title, 'DIRIGERA');
});

const FORECAST = {
    current: {
        time: '2026-11-26T07:15',
        temperature_2m: 3.4,
        apparent_temperature: -0.6,
        relative_humidity_2m: 87,
        weather_code: 3,
        is_day: 1,
        wind_speed_10m: 4
    },
    hourly: {
        time: Array.from({ length: 8 }, (_, index) => '2026-11-26T' + String(index + 7).padStart(2, '0') + ':00'),
        temperature_2m: [2, 3, 3, 4, 5, 5, 4, 3],
        weather_code: [3, 3, 3, 2, 2, 3, 61, 61],
        is_day: Array(8).fill(1),
        precipitation_probability: [15, 20, 20, 10, 10, 15, 40, 50]
    },
    daily: {
        time: Array.from({ length: 14 }, (_, index) =>
            new Date(Date.UTC(2026, 10, 26 + index)).toISOString().slice(0, 10)
        ),
        weather_code: Array(14).fill(3),
        temperature_2m_max: Array(14).fill(4),
        temperature_2m_min: Array(14).fill(-1),
        precipitation_sum: Array(14).fill(2.5),
        precipitation_probability_max: Array(14).fill(70)
    }
};
const PLACES = {
    results: [
        { name: 'Vilnius', country: 'Lithuania', country_code: 'LT', latitude: 54.7, longitude: 25.3 },
        { name: 'Vilnius', country: 'United States', country_code: 'US', latitude: 1, longitude: 2 }
    ]
};

test('no location means no weather requests', () => {
    const { platform, store, state } = setup({});
    store.refreshWeather(true);
    assert.strictEqual(platform.requests.length, 0);
    assert.strictEqual(state.weather, null);
});

test('location finds the place, loads the forecast and caches it', () => {
    const { platform, store, state } = setup({});
    store.setLocation('Vilnius, US');
    assert(/geocoding-api.*name=Vilnius&/.test(platform.requests[0].url), 'only the city is searched');
    assert.strictEqual(state.weather.loading, true);
    platform.respond(null, PLACES);
    assert(/latitude=1&longitude=2/.test(platform.requests[0].url), 'the country after the comma picks the result');
    assert(/forecast_days=14/.test(platform.requests[0].url), 'the expanded forecast requests fourteen days');
    assert(/hourly=temperature_2m,weather_code,is_day,precipitation_probability/.test(platform.requests[0].url));
    assert(/wind_speed_unit=ms/.test(platform.requests[0].url));
    assert(/past_days=1/.test(platform.requests[0].url), 'yesterday too, for the day-length change');
    assert(/sunrise,sunset,daylight_duration/.test(platform.requests[0].url));
    assert(/wind_direction_10m,wind_gusts_10m/.test(platform.requests[0].url));
    assert(/precipitation_sum,precipitation_probability_max/.test(platform.requests[0].url));
    platform.respond(null, FORECAST);
    assert.strictEqual(state.weather.loading, false);
    assert.strictEqual(state.weather.forecast.current.temperature, 3.4);
    assert.strictEqual(state.weather.forecast.current.humidity, 87);
    assert.deepStrictEqual(
        state.weather.forecast.hourly.map(hour => hour.time.slice(11, 16)),
        ['07:00', '08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00'],
        'from the hour in progress on'
    );
    const firstDay = state.weather.forecast.daily[0];
    assert.deepStrictEqual([firstDay.precipitation, firstDay.precipitationProbability], [2.5, 70]);
    assert.strictEqual(platform.cached.weather.location, 'Vilnius, US');
    store.refreshWeather();
    assert.strictEqual(platform.requests.length, 0, 'a fresh forecast is not fetched again');
    store.refreshWeather(true);
    assert(/api.open-meteo.com\/v1\/forecast/.test(platform.requests[0].url), 'the known place skips geocoding');
});

test('cached forecast shows immediately for the same location only', () => {
    const cached = {
        weather: {
            location: 'Vilnius',
            place: { latitude: 1, longitude: 2 },
            forecast: { current: {}, daily: [] },
            fetchedAt: Date.now()
        }
    };
    const same = setup({ settings: { location: 'Vilnius' }, cached });
    assert.strictEqual(same.state.weather.location, 'Vilnius');
    assert(
        /forecast_days=14/.test(same.platform.requests[0].url),
        'forecasts cached in an older format are fetched again'
    );
    const other = setup({ settings: { location: 'Kaunas' }, cached });
    assert.strictEqual(other.state.weather.forecast, null, 'a forecast for another location is not shown');
    assert(/name=Kaunas/.test(other.platform.requests[0].url), 'init loads the forecast for the saved location');
});

test('a forecast with fewer days than requested still counts as fresh', () => {
    const short = JSON.parse(JSON.stringify(FORECAST));
    Object.keys(short.daily).forEach(name => {
        short.daily[name] = short.daily[name].slice(0, 3);
    });
    const cached = {
        weather: {
            location: 'Vilnius',
            place: { latitude: 1, longitude: 2 },
            forecast: Weather.parseForecast(short),
            format: Weather.FORMAT,
            fetchedAt: Date.now()
        }
    };
    const { store, platform } = setup({ settings: { location: 'Vilnius' }, cached });
    assert.strictEqual(platform.requests.length, 0, 'init uses the cached forecast');
    store.refreshWeather();
    assert.strictEqual(platform.requests.length, 0, 'not fetched again until the refresh interval passes');
});

test('weather failures are logged once and keep the last forecast', () => {
    const { platform, store, state } = setup({});
    store.setLocation('Vilnius');
    platform.respond(null, PLACES);
    platform.respond(null, FORECAST);
    store.refreshWeather(true);
    platform.respond({ code: 'NETWORK', message: 'No internet connection.' });
    assert.strictEqual(state.weather.forecast.current.temperature, 3.4);
    assert.strictEqual(state.weather.error, 'No internet connection.');
    const errors = () => state.logs.filter(entry => /Weather update failed/.test(entry.text)).length;
    store.refreshWeather(true);
    platform.respond({ code: 'NETWORK', message: 'No internet connection.' });
    assert.strictEqual(errors(), 1);
});

test('unknown places and cleared locations', () => {
    const { platform, store, state } = setup({});
    store.setLocation('Nowhere');
    platform.respond(null, { results: [] });
    assert(/No place called "Nowhere"/.test(state.weather.error));
    store.setLocation('Vilnius');
    store.setLocation('');
    assert.strictEqual(state.weather, null);
    assert.strictEqual(platform.cached.weather, null);
    platform.respond(null, PLACES); // answer to the abandoned request is ignored
    assert.strictEqual(state.weather, null);
    assert.strictEqual(platform.requests.length, 0);
});

const INVENTORY = () => ({
    rooms: [{ id: 'r1', name: 'Living room' }],
    devices: [
        {
            id: 'lamp',
            name: 'Lamp',
            type: 'light',
            roomId: 'r1',
            roomName: 'Living room',
            reachable: true,
            isOn: false,
            lightLevel: 50,
            canToggle: true,
            canDim: true
        },
        {
            id: 'gone',
            name: 'Gone',
            type: 'light',
            roomId: null,
            roomName: null,
            reachable: false,
            isOn: false,
            lightLevel: 10,
            canToggle: true,
            canDim: true
        }
    ],
    scenes: [{ id: 's1', name: 'Evening' }]
});
function paired() {
    const context = setup({ settings: { address: '192.168.1.20', fingerprint: PIN_A }, token: 'secret' });
    context.platform.reply(CMD.INVENTORY, null, INVENTORY()); // quiet sync after the token loads
    return context;
}
const lamp = state => state.inventory.devices[0];

test('paired start loads devices quietly', () => {
    const { state } = paired();
    assert.strictEqual(lamp(state).name, 'Lamp');
    assert(!state.logs.some(entry => /Loaded/.test(entry.text)), 'no log entry for background syncs');
});

test('toggle shows at once, sends one PATCH and keeps the result', () => {
    const { platform, store, state } = paired();
    store.toggleDevice('lamp');
    assert.strictEqual(lamp(state).isOn, true);
    const call = platform.reply(CMD.DEVICE_SET, null, {});
    assert.deepStrictEqual(call.args, {
        address: '192.168.1.20',
        fingerprint: PIN_A,
        token: 'secret',
        id: 'lamp',
        attributes: { isOn: true }
    });
    assert.strictEqual(lamp(state).isOn, true);
});

test('changes during a request are merged; a failure restores the confirmed state', () => {
    const { platform, store, state } = paired();
    store.dimDevice('lamp', 1); // off -> on at 10%
    assert.deepStrictEqual([lamp(state).isOn, lamp(state).lightLevel], [true, 10]);
    store.dimDevice('lamp', 1);
    store.dimDevice('lamp', 1);
    assert.strictEqual(platform.pending(CMD.DEVICE_SET), 1, 'one request at a time per device');
    platform.reply(CMD.DEVICE_SET, null, {});
    const second = platform.reply(CMD.DEVICE_SET, { code: 'NETWORK', message: 'down' });
    assert.deepStrictEqual(second.args.attributes, { lightLevel: 30 });
    assert.deepStrictEqual([lamp(state).isOn, lamp(state).lightLevel], [true, 10], 'back to the last confirmed state');
    assert(/Changing Lamp failed/.test(state.lastNotice));
});

test('a manual refresh during a toggle keeps the visible lamp linked to queued changes', () => {
    const { platform, store, state } = paired();
    store.toggleDevice('lamp');
    store.refreshInventory();
    const snapshot = INVENTORY();
    snapshot.devices[0].isOn = true;
    platform.reply(CMD.INVENTORY, null, snapshot);
    store.toggleDevice('lamp');
    assert.strictEqual(lamp(state).isOn, false);
    platform.reply(CMD.DEVICE_SET, null, {});
    platform.reply(CMD.DEVICE_SET, { code: 'NETWORK', message: 'down' });
    assert.strictEqual(lamp(state).isOn, true, 'the first toggle was confirmed');
    store.refreshInventory();
    platform.reply(CMD.INVENTORY, null, INVENTORY());
    assert.strictEqual(lamp(state).isOn, false, 'a later refresh still updates the lamp');
});

test('inventory read during a command cannot undo its success when it arrives late', () => {
    for (const refresh of ['refreshInventory', 'syncDevices']) {
        const { platform, store, state } = paired();
        store.toggleDevice('lamp');
        store[refresh]();
        platform.reply(CMD.DEVICE_SET, null, {});
        platform.reply(CMD.INVENTORY, null, INVENTORY());
        assert.strictEqual(lamp(state).isOn, true, refresh);
    }
});

test('a late manual refresh cannot restore inventory after the token is rejected', () => {
    const { platform, store, state } = paired();
    store.refreshInventory();
    store.toggleDevice('lamp');
    platform.reply(CMD.DEVICE_SET, { code: 'UNAUTHORIZED', message: 'rejected' });
    platform.reply(CMD.INVENTORY, null, INVENTORY());
    assert.strictEqual(state.inventory, null);
    assert.strictEqual(store.isBusy(), false);
});

test('dimming steps, limits and unreachable devices', () => {
    const { platform, store, state } = paired();
    store.dimDevice('lamp', -1);
    assert.strictEqual(platform.pending(CMD.DEVICE_SET), 0, 'dimming down a light that is off does nothing');
    lamp(state).isOn = true;
    lamp(state).lightLevel = 7;
    store.dimDevice('lamp', -1);
    assert.strictEqual(lamp(state).lightLevel, 1, 'never below 1%');
    store.toggleDevice('gone');
    assert(/unreachable/.test(state.lastNotice));
    assert.strictEqual(platform.calls.filter(call => call.args && call.args.id === 'gone').length, 0);
});

test('warmth moves in tenths of the light range, stays inside it and is undone on failure', () => {
    const { platform, store, state } = paired();
    store.shiftWarmth('lamp', 1);
    assert.strictEqual(platform.pending(CMD.DEVICE_SET), 0, 'a light without warmth is left alone');
    Object.assign(lamp(state), { canWarmth: true, warmthRange: { warm: 2202, cool: 4000 }, colorTemperature: 2700 });
    store.shiftWarmth('lamp', 1);
    assert.strictEqual(lamp(state).colorTemperature, 2880, 'one step is a tenth of the range, rounded to 10 K');
    const sent = platform.calls.filter(call => call.cmd === CMD.DEVICE_SET).pop();
    assert.deepStrictEqual(sent.args.attributes, { colorTemperature: 2880 });
    platform.reply(CMD.DEVICE_SET, null, {});
    lamp(state).colorTemperature = 3950;
    store.shiftWarmth('lamp', 1);
    assert.strictEqual(lamp(state).colorTemperature, 4000, 'never past the cool end');
    platform.reply(CMD.DEVICE_SET, null, {});
    store.shiftWarmth('lamp', 1);
    assert.strictEqual(platform.pending(CMD.DEVICE_SET), 0, 'at the end nothing is sent');
    store.shiftWarmth('lamp', -1);
    platform.reply(CMD.DEVICE_SET, { code: 'NETWORK', message: 'down' });
    assert.strictEqual(lamp(state).colorTemperature, 4000, 'a refused change returns to the last confirmed warmth');
});

test('colour presets, hue and saturation steps, and restore on failure', () => {
    const { platform, store, state } = paired();
    store.colourPreset('lamp', 1);
    assert.strictEqual(platform.pending(CMD.DEVICE_SET), 0, 'a light without colour is left alone');
    Object.assign(lamp(state), { canColor: true, colorHue: 30, colorSaturation: 0.8, colorMode: 'temperature' });
    store.colourPreset('lamp', 1);
    const sent = () => platform.calls.filter(call => call.cmd === CMD.DEVICE_SET).pop().args.attributes;
    assert.deepStrictEqual(
        sent(),
        { colorHue: 0, colorSaturation: 1 },
        'from white, Right picks the first preset (red)'
    );
    assert.strictEqual(lamp(state).colorMode, 'color', 'shown as colour at once');
    platform.reply(CMD.DEVICE_SET, null, {});
    store.colourPreset('lamp', -1);
    assert.deepStrictEqual(
        sent(),
        { colorHue: 280, colorSaturation: 1 },
        'Left from the first preset wraps to the last'
    );
    platform.reply(CMD.DEVICE_SET, null, {});
    store.shiftHue('lamp', 1);
    assert.deepStrictEqual(sent(), { colorHue: 295, colorSaturation: 1 });
    platform.reply(CMD.DEVICE_SET, null, {});
    store.shiftSaturation('lamp', 1);
    assert.strictEqual(platform.pending(CMD.DEVICE_SET), 1, 'saturation stays at most 1');
    assert.deepStrictEqual(sent(), { colorHue: 295, colorSaturation: 1 });
    platform.reply(CMD.DEVICE_SET, null, {});
    store.shiftSaturation('lamp', -1);
    platform.reply(CMD.DEVICE_SET, { code: 'NETWORK', message: 'down' });
    assert.deepStrictEqual(
        [lamp(state).colorHue, lamp(state).colorSaturation, lamp(state).colorMode],
        [295, 1, 'color'],
        'a refused change returns to the last confirmed colour'
    );
});

test('failed switches between white and colour restore the last confirmed mode', () => {
    const { platform, store, state } = paired();
    Object.assign(lamp(state), {
        canColor: true,
        colorMode: 'temperature',
        colorHue: 30,
        colorSaturation: 0.8,
        canWarmth: true,
        colorTemperature: 2700,
        warmthRange: { warm: 2200, cool: 4000 }
    });
    const reject = () => platform.reply(CMD.DEVICE_SET, { code: 'NETWORK', message: 'down' });
    store.colourPreset('lamp', 1);
    reject();
    assert.strictEqual(lamp(state).colorMode, 'temperature');
    store.toggleDevice('lamp');
    store.shiftWarmth('lamp', 1);
    store.colourPreset('lamp', 1);
    assert.strictEqual(lamp(state).colorTemperature, 2880, 'remember the selected warmth while showing colour');
    platform.reply(CMD.DEVICE_SET, null, {});
    store.shiftWarmth('lamp', 1);
    const colour = platform.reply(CMD.DEVICE_SET, null, {});
    assert.deepStrictEqual(colour.args.attributes, { colorHue: 0, colorSaturation: 1 });
    assert.strictEqual(lamp(state).colorMode, 'temperature');
    reject();
    assert.strictEqual(lamp(state).colorMode, 'color', 'the queued colour change succeeded');
    assert.strictEqual(lamp(state).colorTemperature, 2700, 'roll back to the last confirmed warmth');
    store.shiftWarmth('lamp', 1);
    reject();
    assert.strictEqual(lamp(state).colorMode, 'color');
});

test('scene runs and the tiles are refreshed', () => {
    const { platform, store, state } = paired();
    store.triggerScene('s1');
    assert.strictEqual(platform.reply(CMD.SCENE_TRIGGER, null, {}).args.id, 's1');
    assert(/Scene "Evening" started/.test(state.lastNotice));
    assert.strictEqual(platform.pending(CMD.INVENTORY), 1);
});

test('background sync: errors logged once, older results dropped, rejected token handled', () => {
    const { platform, store, state } = paired();
    store.syncDevices();
    platform.reply(CMD.INVENTORY, { code: 'NETWORK', message: 'down' });
    store.syncDevices();
    platform.reply(CMD.INVENTORY, { code: 'NETWORK', message: 'down' });
    assert.strictEqual(state.logs.filter(entry => /Device update failed/.test(entry.text)).length, 1);
    assert.strictEqual(state.deviceSync.error, 'down');

    store.syncDevices();
    store.toggleDevice('lamp'); // a change made while the sync runs
    const fresh = INVENTORY();
    platform.reply(CMD.INVENTORY, null, fresh);
    assert.notStrictEqual(state.inventory, fresh, 'a sync started before a change does not overwrite it');
    assert.strictEqual(state.deviceSync.error, null);
    assert(/reachable again/.test(state.lastNotice));
    platform.reply(CMD.DEVICE_SET, null, {});

    store.syncDevices();
    platform.reply(CMD.INVENTORY, { code: 'UNAUTHORIZED', message: 'rejected' });
    assert.strictEqual(state.settings.token, null);
    assert.strictEqual(state.inventory, null);
});

test('sensor VOC readings feed a trend that is cleared with the pairing', () => {
    const { platform, store, state } = paired();
    const withVoc = voc =>
        Object.assign(INVENTORY(), {
            devices: INVENTORY().devices.concat([
                {
                    id: 'air',
                    name: 'Air',
                    roomId: null,
                    roomName: 'Living room',
                    reachable: true,
                    sensor: { temperature: 21, voc }
                }
            ])
        });
    store.syncDevices();
    platform.reply(CMD.INVENTORY, null, withVoc(100));
    assert.strictEqual(state.vocTrends.air.trend, 'steady');
    store.syncDevices();
    platform.reply(CMD.INVENTORY, null, withVoc(130));
    assert.strictEqual(state.vocTrends.air.trend, 'up');
    store.forgetPairing();
    assert.deepStrictEqual(state.vocTrends, {});
});

test('late inventory from a forgotten pairing cannot restore old rooms', () => {
    const { platform, store, state } = paired();
    store.syncDevices();
    store.forgetPairing();
    const oldInventory = INVENTORY();
    platform.reply(CMD.INVENTORY, null, oldInventory);
    assert.strictEqual(state.settings.token, null);
    assert.strictEqual(state.inventory, null);
});

test('old requests cannot clear a replacement token for the same hub during or after saving', () => {
    const { platform, store, state } = paired();
    store.syncDevices();
    store.toggleDevice('lamp');
    let finishSave;
    platform.credentials.save = (token, callback) => {
        platform.secret = token;
        finishSave = callback;
    };
    store.startPairing();
    platform.reply(CMD.PAIR_BEGIN, null, { expiresInSeconds: 60 });
    platform.reply(CMD.PAIR_WAIT, null, { token: 'new-token' });
    const rejected = { code: 'UNAUTHORIZED', message: 'old token rejected' };
    platform.reply(CMD.DEVICE_SET, rejected);
    finishSave(null);
    platform.reply(CMD.INVENTORY, rejected);
    assert.strictEqual(platform.secret, 'new-token');
    assert.strictEqual(state.settings.token, 'new-token');
    assert.strictEqual(platform.clears, 0);
    const fresh = platform.reply(CMD.INVENTORY, null, INVENTORY());
    assert.strictEqual(fresh.args.token, 'new-token');
    store.toggleDevice('lamp');
    assert.strictEqual(platform.reply(CMD.DEVICE_SET, null, {}).args.token, 'new-token');
});

test('late error from a previous hub cannot clear the new pairing', () => {
    const { platform, store, state } = paired();
    store.syncDevices();
    assert(store.setAddress('192.168.1.30'));
    state.settings.fingerprint = PIN_B;
    state.settings.token = 'new-token';
    platform.secret = 'new-token';
    platform.reply(CMD.INVENTORY, { code: 'UNAUTHORIZED', message: 'old token rejected' });
    assert.strictEqual(state.settings.token, 'new-token');
    assert.strictEqual(platform.secret, 'new-token');
    assert.strictEqual(state.deviceSync.error, null);
});

test('late device error cannot affect a new hub with the same device ID', () => {
    const { platform, store, state } = paired();
    store.toggleDevice('lamp');
    assert(store.setAddress('192.168.1.30'));
    state.settings.fingerprint = PIN_B;
    state.settings.token = 'new-token';
    platform.secret = 'new-token';
    state.inventory = INVENTORY();
    store.toggleDevice('lamp');
    assert.strictEqual(platform.pending(CMD.DEVICE_SET), 2);
    platform.reply(CMD.DEVICE_SET, { code: 'UNAUTHORIZED', message: 'old token rejected' });
    assert.strictEqual(state.settings.token, 'new-token');
    assert.strictEqual(lamp(state).isOn, true);
    platform.reply(CMD.DEVICE_SET, null, {});
    assert.strictEqual(state.settings.token, 'new-token');
});

test('no device requests without pairing', () => {
    const { platform, store, state } = setup({});
    store.syncDevices();
    store.toggleDevice('lamp');
    store.triggerScene('s1');
    assert.strictEqual(platform.calls.length, 0);
    assert.strictEqual(state.inventory, null);
});

let failures = 0;
tests.forEach(({ name, fn }) => {
    try {
        fn();
        console.log('ok   ' + name);
    } catch (error) {
        failures++;
        console.log('FAIL ' + name + ': ' + (error.stack || error));
    }
});
console.log(failures ? failures + ' store test(s) FAILED' : 'Store tests passed');
process.exit(failures ? 1 : 0);
