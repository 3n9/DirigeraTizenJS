/* Desktop-browser preview platform: sample data, no hub requests, no secrets stored.
   Same interface as platform/tizen.js. */
'use strict';

const Protocol = require('../../shared/protocol.js');
const Model = require('../model.js');
const Weather = require('../weather.js');

const PREVIEW_KEY = 'dirigerajs.preview.settings';
const CMD = Protocol.COMMANDS;
const SAMPLE_PIN = new Array(65).join('A');
const SAMPLE_ADDRESS = '192.0.2.10'; // TEST-NET-1, never a real hub
const SAMPLE_TOKEN = 'sample-token';
// kelvin: the light's colour temperature (2202–4000 K, as IKEA white-spectrum bulbs), or null when it has none.
// colour: { hue, saturation, mode } for a colour bulb, or nothing.
const sampleLight = (id, name, roomId, roomName, isOn, lightLevel, canDim, kelvin, colour) => ({
    id, name, type: 'light', roomId, roomName, reachable: true, isOn, lightLevel, canToggle: true, canDim,
    colorTemperature: kelvin || null, warmthRange: kelvin ? { warm: 2202, cool: 4000 } : null, canWarmth: !!kelvin,
    colorHue: colour ? colour.hue : null, colorSaturation: colour ? colour.saturation : null, colorMode: colour ? colour.mode : null,
    canColor: !!colour
});
// The three IKEA climate sensors, with raw attributes as the service passes them along.
const sampleSensor = (id, name, roomId, roomName, raw, relationId) => ({
    id, relationId: relationId || null, name, type: 'environmentSensor', roomId, roomName, reachable: true, isOn: null, lightLevel: null,
    battery: typeof raw.batteryPercentage === 'number' ? raw.batteryPercentage : null,
    canToggle: false, canDim: false, raw,
    sensor: [['temperature', 'currentTemperature'], ['humidity', 'currentRH'], ['pm25', 'currentPM25'], ['voc', 'vocIndex'],
        ['co2', 'currentCO2'], ['battery', 'batteryPercentage']].reduce((readings, pair) => {
        if (typeof raw[pair[1]] === 'number') readings[pair[0]] = raw[pair[1]];
        return readings;
    }, {})
});
const SAMPLE_INVENTORY = {
    rooms: [{ id: 'room-1', name: 'Living room' }, { id: 'room-2', name: 'Kitchen' }, { id: 'room-3', name: 'Bedroom' }],
    devices: [
        sampleLight('light-1', 'Floor lamp', 'room-1', 'Living room', true, 70, true, 2700, { hue: 30, saturation: 0.8, mode: 'temperature' }),
        sampleLight('light-2', 'Ceiling light', 'room-1', 'Living room', false, 100, true, 4000),
        sampleLight('light-3', 'Worktop light', 'room-2', 'Kitchen', true, 40, true),
        { id: 'outlet-1', name: 'Coffee machine', type: 'outlet', roomId: 'room-2', roomName: 'Kitchen', reachable: true,
            isOn: false, lightLevel: null, canToggle: true, canDim: false },
        sampleSensor('sensor-1', 'VINDSTYRKA', 'room-1', 'Living room',
            { currentPM25: 4, currentRH: 45, currentTemperature: 21.4, vocIndex: 102 }),
        sampleSensor('sensor-2', 'ALPSTUGA', 'room-2', 'Kitchen',
            { currentCO2: 1180, currentPM25: 6, currentRH: 41, currentTemperature: 22.3 }),
        { id: 'remote-1', relationId: null, name: 'STYRBAR remote', type: 'lightController', roomId: 'room-2', roomName: 'Kitchen',
            reachable: true, battery: 64, isOn: null, lightLevel: null, canToggle: false, canDim: false, sensor: null, raw: null },
        // TIMMERFLOTTE arrives as two hub devices (temperature, humidity), as Matter sensors do.
        sampleSensor('sensor-3_1', 'TIMMERFLOTTE', 'room-3', 'Bedroom', { batteryPercentage: 12, currentTemperature: 19.6 }, 'relation-3'),
        sampleSensor('sensor-3_2', 'TIMMERFLOTTE', 'room-3', 'Bedroom', { currentRH: 52 }, 'relation-3')
    ],
    scenes: [{ id: 'scene-1', name: 'Evening' }, { id: 'scene-2', name: 'Bright' }]
};
const REPLY_DELAY_MS = 150;
const CACHE_PREFIX = 'dirigerajs.preview.cache.';
const SAMPLE_PLACE = { name: 'Sample city', country: 'Sample country', country_code: 'XX', latitude: 54.69, longitude: 25.28 };
// The place search answers with the city that was searched for (the location text before the
// comma), so the weather card shows the name typed in Settings; the forecast stays sample data.
function samplePlaces(url) {
    const match = /[?&]name=([^&]*)/.exec(url);
    const name = match ? decodeURIComponent(match[1]).trim() : '';
    return { results: [Object.assign({}, SAMPLE_PLACE, name ? { name } : {})] };
}
const sampleDates = Array.from({ length: Weather.FORECAST_DAYS }, (_, offset) => {
    const date = new Date();
    date.setDate(date.getDate() + offset);
    return [date.getFullYear(), ('0' + (date.getMonth() + 1)).slice(-2), ('0' + date.getDate()).slice(-2)].join('-');
});
const sampleTime = date => [date.getFullYear(), ('0' + (date.getMonth() + 1)).slice(-2),
    ('0' + date.getDate()).slice(-2)].join('-') + 'T' + [('0' + date.getHours()).slice(-2),
    ('0' + date.getMinutes()).slice(-2)].join(':');
const sampleHours = Array.from({ length: 24 }, (_, offset) => {
    const date = new Date();
    date.setHours(date.getHours() + offset + 1, 0, 0, 0);
    return sampleTime(date);
});
const SAMPLE_FORECAST = {
    current: { time: sampleTime(new Date()), temperature_2m: 3.4, apparent_temperature: -0.6,
        relative_humidity_2m: 87, weather_code: 3, is_day: 1, wind_speed_10m: 4.0 },
    utc_offset_seconds: -new Date().getTimezoneOffset() * 60, // sample times are the browser's local time
    hourly: { time: sampleHours, temperature_2m: sampleHours.map((_, index) => [3, 3, 4, 5, 5, 4][index % 6]),
        weather_code: sampleHours.map((_, index) => [3, 3, 2, 2, 3, 61][index % 6]), is_day: sampleHours.map(() => 1),
        precipitation_probability: sampleHours.map((_, index) => [20, 20, 15, 10, 15, 40][index % 6]) },
    daily: {
        time: sampleDates,
        weather_code: sampleDates.map((_, index) => [3, 61, 71, 0, 2, 63, 1][index % 7]),
        temperature_2m_max: sampleDates.map((_, index) => [4.1, 5.0, 1.2, -0.4, 2.5, 3.0, 4.0][index % 7]),
        temperature_2m_min: sampleDates.map((_, index) => [-0.8, 1.3, -2.6, -5.1, -1.0, 0.2, 1.1][index % 7]),
        precipitation_sum: sampleDates.map((_, index) => [0.2, 4.5, 1.0, 0, 0.4, 6.1, 0][index % 7]),
        precipitation_probability_max: sampleDates.map((_, index) => [25, 80, 55, 5, 20, 90, 10][index % 7])
    }
};

function sampleReply(cmd) {
    switch (cmd) {
        case CMD.INFO: return { node: 'sample', openssl: 'sample', v8: 'sample', interfaces: ['sample network'], features: {} };
        case CMD.SCAN: return {
            hubs: [{ address: SAMPLE_ADDRESS, port: 8443, name: 'Sample DIRIGERA', service: '_ihsp._tcp' }],
            notes: ['Sample result; no network request made.']
        };
        case CMD.STATUS: return { fingerprint: SAMPLE_PIN, apiVersion: 'sample', model: 'DIRIGERA preview' };
        case CMD.PAIR_BEGIN: return { expiresInSeconds: 60 };
        case CMD.PAIR_WAIT: return { token: SAMPLE_TOKEN };
        case CMD.INVENTORY: return SAMPLE_INVENTORY;
        default: return {};
    }
}

// env: { localStorage, setTimeout }
function create(env) {
    const storage = env.localStorage;
    const later = env.setTimeout || setTimeout;

    return {
        preview: true,
        tokenStoreName: 'memory (preview)',
        sampleInventory: SAMPLE_INVENTORY,
        call(cmd, args, timeoutMs, callback) {
            later(() => callback(null, sampleReply(cmd)), REPLY_DELAY_MS);
        },
        credentials: {
            load: callback => callback(null, SAMPLE_TOKEN),
            save: (token, callback) => callback(null),
            clear: () => null
        },
        loadSettings() {
            let saved = {};
            try { saved = JSON.parse(storage.getItem(PREVIEW_KEY) || '{}'); } catch (error) { saved = {}; }
            const settings = Model.normalize(saved);
            settings.address = SAMPLE_ADDRESS;
            settings.fingerprint = SAMPLE_PIN;
            return settings;
        },
        // Only cosmetic preferences are kept; sample hub identity is never written.
        saveSettings(settings) {
            storage.setItem(PREVIEW_KEY, JSON.stringify({ title: settings.title, location: settings.location, theme: settings.theme,
                temperatureUnit: settings.temperatureUnit,
                timeFormat: settings.timeFormat, showSeconds: settings.showSeconds,
                navigationSounds: settings.navigationSounds, navigationSoundLevel: settings.navigationSoundLevel, screenMovement: settings.screenMovement }));
        },
        cache: {
            load(name) {
                try { return JSON.parse(storage.getItem(CACHE_PREFIX + name) || 'null'); } catch (error) { return null; }
            },
            save(name, value) { storage.setItem(CACHE_PREFIX + name, JSON.stringify(value)); }
        },
        // Sample weather for any location, under the searched name; no network request.
        getJson(url, timeoutMs, callback) {
            later(() => callback(null, url.indexOf('geocoding') >= 0 ? samplePlaces(url) : SAMPLE_FORECAST), REPLY_DELAY_MS);
        },
        keepScreenOn: () => null,
        directHttpsTest(address, callback) {
            callback(null, { skipped: 'Browser preview uses sample data; no hub request was sent.' });
        },
        quit: () => false
    };
}

module.exports = { create, PREVIEW_KEY, SAMPLE_ADDRESS, SAMPLE_PIN };
