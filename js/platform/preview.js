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
    id,
    name,
    type: 'light',
    roomId,
    roomName,
    reachable: true,
    isOn,
    lightLevel,
    canToggle: true,
    canDim,
    colorTemperature: kelvin || null,
    warmthRange: kelvin ? { warm: 2202, cool: 4000 } : null,
    canWarmth: !!kelvin,
    colorHue: colour ? colour.hue : null,
    colorSaturation: colour ? colour.saturation : null,
    colorMode: colour ? colour.mode : null,
    canColor: !!colour
});
// The three IKEA climate sensors, with raw attributes as the service passes them along.
const sampleSensor = (id, name, roomId, roomName, raw, relationId) => ({
    id,
    relationId: relationId || null,
    name,
    type: 'environmentSensor',
    roomId,
    roomName,
    reachable: true,
    isOn: null,
    lightLevel: null,
    battery: typeof raw.batteryPercentage === 'number' ? raw.batteryPercentage : null,
    canToggle: false,
    canDim: false,
    raw,
    sensor: [
        ['temperature', 'currentTemperature'],
        ['humidity', 'currentRH'],
        ['pm25', 'currentPM25'],
        ['voc', 'vocIndex'],
        ['co2', 'currentCO2'],
        ['battery', 'batteryPercentage']
    ].reduce((readings, pair) => {
        if (typeof raw[pair[1]] === 'number') readings[pair[0]] = raw[pair[1]];
        return readings;
    }, {})
});
const SAMPLE_INVENTORY = {
    rooms: [
        { id: 'room-1', name: 'Living room' },
        { id: 'room-2', name: 'Kitchen' },
        { id: 'room-3', name: 'Bedroom' }
    ],
    devices: [
        sampleLight('light-1', 'Floor lamp', 'room-1', 'Living room', true, 70, true, 2700, {
            hue: 30,
            saturation: 0.8,
            mode: 'temperature'
        }),
        sampleLight('light-2', 'Ceiling light', 'room-1', 'Living room', false, 100, true, 4000),
        sampleLight('light-3', 'Worktop light', 'room-2', 'Kitchen', true, 40, true),
        {
            id: 'outlet-1',
            name: 'Coffee machine',
            type: 'outlet',
            roomId: 'room-2',
            roomName: 'Kitchen',
            reachable: true,
            isOn: false,
            lightLevel: null,
            canToggle: true,
            canDim: false
        },
        sampleSensor('sensor-1', 'VINDSTYRKA', 'room-1', 'Living room', {
            currentPM25: 4,
            currentRH: 45,
            currentTemperature: 21.4,
            vocIndex: 102
        }),
        sampleSensor('sensor-2', 'ALPSTUGA', 'room-2', 'Kitchen', {
            currentCO2: 1180,
            currentPM25: 6,
            currentRH: 41,
            currentTemperature: 22.3
        }),
        {
            id: 'remote-1',
            relationId: null,
            name: 'STYRBAR remote',
            type: 'lightController',
            roomId: 'room-2',
            roomName: 'Kitchen',
            reachable: true,
            battery: 64,
            isOn: null,
            lightLevel: null,
            canToggle: false,
            canDim: false,
            sensor: null,
            raw: null
        },
        // TIMMERFLOTTE arrives as two hub devices (temperature, humidity), as Matter sensors do.
        sampleSensor(
            'sensor-3_1',
            'TIMMERFLOTTE',
            'room-3',
            'Bedroom',
            { batteryPercentage: 12, currentTemperature: 19.6 },
            'relation-3'
        ),
        sampleSensor('sensor-3_2', 'TIMMERFLOTTE', 'room-3', 'Bedroom', { currentRH: 52 }, 'relation-3')
    ],
    scenes: [
        { id: 'scene-1', name: 'Evening' },
        { id: 'scene-2', name: 'Bright' }
    ]
};
const REPLY_DELAY_MS = 150;
const CACHE_PREFIX = 'dirigerajs.preview.cache.';
const SAMPLE_PLACE = {
    name: 'Sample city',
    country: 'Sample country',
    country_code: 'XX',
    latitude: 54.69,
    longitude: 25.28
};
// The place search answers with the city that was searched for (the location text before the
// comma), so the weather card shows the name typed in Settings; the forecast stays sample data.
function samplePlaces(url) {
    const match = /[?&]name=([^&]*)/.exec(url);
    const name = match ? decodeURIComponent(match[1]).trim() : '';
    return { results: [Object.assign({}, SAMPLE_PLACE, name ? { name } : {})] };
}
// Sample forecast in the browser's local time: yesterday (past_days=1) plus fourteen days, daily
// patterns repeating weekly, and hourly values shaped around each day's low and high.
const pad2 = value => ('0' + value).slice(-2);
const sampleDay = date => [date.getFullYear(), pad2(date.getMonth() + 1), pad2(date.getDate())].join('-');
const sampleTime = date => sampleDay(date) + 'T' + pad2(date.getHours()) + ':' + pad2(date.getMinutes());
const SAMPLE_OFFSETS = Array.from({ length: Weather.FORECAST_DAYS + 1 }, (_, index) => index - 1);
const sampleDates = SAMPLE_OFFSETS.map(offset => {
    const date = new Date();
    date.setDate(date.getDate() + offset);
    return sampleDay(date);
});
const weekly = values => SAMPLE_OFFSETS.map(offset => values[((offset % 7) + 7) % 7]); // today is values[0]
const SAMPLE_DAILY = {
    time: sampleDates,
    weather_code: weekly([3, 61, 71, 0, 2, 63, 1]),
    temperature_2m_max: weekly([4.1, 5.0, 1.2, -0.4, 2.5, 3.0, 4.0]),
    temperature_2m_min: weekly([-0.8, 1.3, -2.6, -5.1, -1.0, 0.2, 1.1]),
    precipitation_sum: weekly([0.2, 4.5, 1.0, 0, 0.4, 12.1, 0]),
    precipitation_probability_max: weekly([25, 80, 55, 5, 20, 90, 10]),
    wind_speed_10m_max: weekly([5, 9, 6, 3, 4, 12, 5]),
    wind_gusts_10m_max: weekly([9, 16, 11, 6, 8, 21, 9]),
    wind_direction_10m_dominant: weekly([220, 250, 320, 10, 180, 230, 200]),
    sunrise: sampleDates.map((date, index) => date + 'T08:' + pad2(10 + index)),
    sunset: sampleDates.map((date, index) => date + 'T16:' + pad2(5 - Math.min(index, 5))),
    daylight_duration: sampleDates.map((date, index) => (16 * 60 + 5 - Math.min(index, 5) - (8 * 60 + 10 + index)) * 60)
};
const sampleHours = [];
sampleDates.forEach((date, day) => {
    for (let hour = 0; hour < 24; hour++) sampleHours.push({ day, hour, time: date + 'T' + pad2(hour) + ':00' });
});
const warmth = hour => (1 - Math.cos(((hour - 4) / 24) * 2 * Math.PI)) / 2; // coldest at 04:00, warmest at 16:00
const windShare = hour => 0.5 + 0.5 * warmth(hour); // half the day's maximum at night, all of it in the afternoon
const SAMPLE_FORECAST = {
    current: {
        time: sampleTime(new Date()),
        temperature_2m: 3.4,
        apparent_temperature: -0.6,
        relative_humidity_2m: 87,
        weather_code: 3,
        is_day: 1,
        wind_speed_10m: 4.0
    },
    utc_offset_seconds: -new Date().getTimezoneOffset() * 60, // sample times are the browser's local time
    hourly: {
        time: sampleHours.map(item => item.time),
        temperature_2m: sampleHours.map(item => {
            const low = SAMPLE_DAILY.temperature_2m_min[item.day];
            const high = SAMPLE_DAILY.temperature_2m_max[item.day];
            return Math.round((low + (high - low) * warmth(item.hour)) * 10) / 10;
        }),
        weather_code: sampleHours.map(item => (item.hour % 6 === 1 ? 2 : SAMPLE_DAILY.weather_code[item.day])),
        is_day: sampleHours.map(item => (item.hour >= 8 && item.hour < 16 ? 1 : 0)),
        precipitation_probability: sampleHours.map(item =>
            Math.round(
                SAMPLE_DAILY.precipitation_probability_max[item.day] * (0.4 + 0.6 * warmth((item.hour + 6) % 24))
            )
        ),
        precipitation: sampleHours.map(item => Math.round((SAMPLE_DAILY.precipitation_sum[item.day] / 24) * 10) / 10),
        relative_humidity_2m: sampleHours.map(item => Math.round(92 - 15 * warmth(item.hour))),
        wind_speed_10m: sampleHours.map(
            item => Math.round(SAMPLE_DAILY.wind_speed_10m_max[item.day] * windShare(item.hour) * 10) / 10
        ),
        wind_direction_10m: sampleHours.map(item => SAMPLE_DAILY.wind_direction_10m_dominant[item.day]),
        wind_gusts_10m: sampleHours.map(item =>
            Math.round(SAMPLE_DAILY.wind_gusts_10m_max[item.day] * windShare(item.hour))
        )
    },
    daily: SAMPLE_DAILY
};

function sampleReply(cmd) {
    switch (cmd) {
        case CMD.INFO:
            return { node: 'sample', openssl: 'sample', v8: 'sample', interfaces: ['sample network'], features: {} };
        case CMD.SCAN:
            return {
                hubs: [{ address: SAMPLE_ADDRESS, port: 8443, name: 'Sample DIRIGERA', service: '_ihsp._tcp' }],
                notes: ['Sample result; no network request made.']
            };
        case CMD.STATUS:
            return { fingerprint: SAMPLE_PIN, apiVersion: 'sample', model: 'DIRIGERA preview' };
        case CMD.PAIR_BEGIN:
            return { expiresInSeconds: 60 };
        case CMD.PAIR_WAIT:
            return { token: SAMPLE_TOKEN };
        case CMD.INVENTORY:
            return SAMPLE_INVENTORY;
        default:
            return {};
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
            try {
                saved = JSON.parse(storage.getItem(PREVIEW_KEY) || '{}');
            } catch (error) {
                saved = {};
            }
            const settings = Model.normalize(saved);
            settings.address = SAMPLE_ADDRESS;
            settings.fingerprint = SAMPLE_PIN;
            return settings;
        },
        // Only cosmetic preferences are kept; sample hub identity is never written.
        saveSettings(settings) {
            const kept = [
                'title',
                'location',
                'theme',
                'temperatureUnit',
                'timeFormat',
                'showSeconds',
                'navigationSounds',
                'navigationSoundLevel',
                'screenMovement',
                'wallpaperMode',
                'wallpaperIntensity',
                'wallpaperScene'
            ];
            const saved = {};
            kept.forEach(key => {
                saved[key] = settings[key];
            });
            storage.setItem(PREVIEW_KEY, JSON.stringify(saved));
        },
        cache: {
            load(name) {
                try {
                    const cached = JSON.parse(storage.getItem(CACHE_PREFIX + name) || 'null');
                    // Older previews cached "Sample city" for every location. The store reuses
                    // that place even on refresh, so repair its display name before restoration.
                    if (name === 'weather' && cached && cached.place && typeof cached.location === 'string') {
                        const city = Weather.splitLocation(cached.location).name;
                        if (city) cached.place = Object.assign({}, cached.place, { name: city });
                    }
                    return cached;
                } catch (error) {
                    return null;
                }
            },
            save(name, value) {
                storage.setItem(CACHE_PREFIX + name, JSON.stringify(value));
            }
        },
        // Sample weather for any location, under the searched name; no network request.
        getJson(url, timeoutMs, callback) {
            later(
                () => callback(null, url.indexOf('geocoding') >= 0 ? samplePlaces(url) : SAMPLE_FORECAST),
                REPLY_DELAY_MS
            );
        },
        keepScreenOn: callback => callback(null),
        directHttpsTest(address, callback) {
            callback(null, { skipped: 'Browser preview uses sample data; no hub request was sent.' });
        },
        quit: () => false
    };
}

module.exports = { create, PREVIEW_KEY, SAMPLE_ADDRESS, SAMPLE_PIN };
