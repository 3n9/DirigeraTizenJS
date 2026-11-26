/* Desktop-browser preview platform: sample data, no hub requests, no secrets stored.
   Same interface as platform/tizen.js. */
'use strict';

const Protocol = require('../../shared/protocol.js');
const Model = require('../model.js');

const PREVIEW_KEY = 'dirigerajs.preview.settings';
const CMD = Protocol.COMMANDS;
const SAMPLE_PIN = new Array(65).join('A');
const SAMPLE_ADDRESS = '192.0.2.10'; // TEST-NET-1, never a real hub
const SAMPLE_TOKEN = 'sample-token';
const SAMPLE_INVENTORY = {
    rooms: ['Living room', 'Kitchen'],
    devices: ['Floor lamp · light', 'Ceiling light · light', 'Temperature sensor · sensor'],
    scenes: ['Evening', 'Bright']
};
const REPLY_DELAY_MS = 150;
const CACHE_PREFIX = 'dirigerajs.preview.cache.';
const SAMPLE_PLACE = { results: [{ name: 'Sample city', country: 'Sample country', country_code: 'XX', latitude: 54.69, longitude: 25.28 }] };
const SAMPLE_FORECAST = {
    current: { temperature_2m: 3.4, apparent_temperature: -0.6, weather_code: 3, is_day: 1, wind_speed_10m: 14.2 },
    daily: {
        time: ['2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29'],
        weather_code: [3, 61, 71, 0],
        temperature_2m_max: [4.1, 5.0, 1.2, -0.4],
        temperature_2m_min: [-0.8, 1.3, -2.6, -5.1]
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
            storage.setItem(PREVIEW_KEY, JSON.stringify({ location: settings.location, wallpaper: settings.wallpaper }));
        },
        cache: {
            load(name) {
                try { return JSON.parse(storage.getItem(CACHE_PREFIX + name) || 'null'); } catch (error) { return null; }
            },
            save(name, value) { storage.setItem(CACHE_PREFIX + name, JSON.stringify(value)); }
        },
        // Sample weather for any location; no network request.
        getJson(url, timeoutMs, callback) {
            later(() => callback(null, url.indexOf('geocoding') >= 0 ? SAMPLE_PLACE : SAMPLE_FORECAST), REPLY_DELAY_MS);
        },
        keepScreenOn: () => null,
        directHttpsTest(address, callback) {
            callback(null, { skipped: 'Browser preview uses sample data; no hub request was sent.' });
        },
        quit: () => false
    };
}

module.exports = { create, PREVIEW_KEY, SAMPLE_ADDRESS, SAMPLE_PIN };
