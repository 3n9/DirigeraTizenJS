'use strict';
// Airing advice (js/advice.js): when indoor air needs refreshing, is now a good time?
const assert = require('assert');
const Advice = require('../js/advice.js');
const Weather = require('../js/weather.js');

const sensor = (room, readings, reachable) => ({
    id: room,
    name: 'S',
    roomName: room,
    reachable: reachable !== false,
    sensor: readings
});
const hours = list =>
    list.map((hour, index) =>
        Object.assign(
            {
                time: '2026-11-26T' + String(14 + index).padStart(2, '0') + ':00',
                temperature: 4,
                humidity: 85,
                wind: 2,
                precipitationProbability: 5
            },
            hour
        )
    );
const dry = hours([{}, {}, {}, {}]);
const stale = [sensor('Kitchen', { co2: 1180, temperature: 22, humidity: 41 })];

assert.strictEqual(Advice.airing([sensor('Kitchen', { co2: 700, humidity: 45 })], dry), null, 'nothing to air out');
assert.strictEqual(
    Advice.airing([sensor('Kitchen', { co2: 1500 }, false)], dry),
    null,
    'unreachable sensors are ignored'
);

const now = Advice.airing(stale, dry, 'C', '24');
assert.strictEqual(now.kind, 'now');
assert.strictEqual(now.short, 'good time to air out');
assert.strictEqual(
    now.text,
    'Good time to air out: CO₂ 1180 ppm in the Kitchen. The current and next hour are dry, 4°, calm.'
);

const later = Advice.airing(
    stale,
    hours([{ precipitationProbability: 80 }, { precipitationProbability: 60 }, {}, {}]),
    'C',
    '12'
);
assert.deepStrictEqual([later.kind, later.short], ['later', 'air out from 4 pm']);
assert.strictEqual(later.text, 'Air out from 4 pm, when the rain eases: CO₂ 1180 ppm in the Kitchen.');
assert.strictEqual(
    Advice.airing(stale, hours([{ wind: 12 }, {}, {}]), 'C', '24').short,
    'air out from 15:00',
    'strong wind waits too'
);

const raining = { precipitationProbability: 90 };
const wait = Advice.airing(stale, hours([raining, raining, raining]));
assert.deepStrictEqual([wait.kind, wait.short], ['wait', 'air briefly despite the rain']);

// Humid air is worth airing only when the outdoor air holds less water.
const humid = [sensor('Bathroom', { humidity: 70, temperature: 22 })];
assert.strictEqual(Advice.airing(humid, dry).kind, 'now', 'cold outdoor air dries a warm room');
assert.strictEqual(
    Advice.airing(
        humid,
        hours([
            { temperature: 26, humidity: 90 },
            { temperature: 26, humidity: 90 }
        ])
    ),
    null,
    'warm humid outdoor air would not help'
);
assert(Advice.absoluteHumidity(22, 70) > Advice.absoluteHumidity(4, 85));

// Missing data must not become a claim that the weather is dry and suitable.
['temperature', 'wind', 'precipitationProbability'].forEach(field => {
    const incomplete = hours([{ [field]: null }, {}]);
    assert.strictEqual(Advice.airing(stale, incomplete), null, field + ' is required for a suitable window');
});
assert.strictEqual(
    Advice.airing(stale, [
        { time: '2026-11-26T14:00', temperature: null, wind: null, precipitationProbability: null },
        { time: '2026-11-26T15:00', temperature: null, wind: null, precipitationProbability: null }
    ]),
    null,
    'entirely unknown weather does not produce advice'
);
assert.strictEqual(
    Advice.airing(stale, hours([{ precipitationProbability: 90 }, { precipitationProbability: 90 }, { wind: null }])),
    null,
    'unknown later conditions do not become a claim that rain continues'
);
const gap = hours([{}, {}]);
gap[1].time = '2026-11-26T16:00';
assert.strictEqual(Advice.airing(stale, gap), null, 'a gap cannot stand in for two consecutive hours');

// At 13:05, rain in the current hour still matters even when 14:00 onwards is dry.
const forecast = {
    utcOffset: 7200,
    current: { time: '2026-11-26T13:00' },
    hourly: [13, 14, 15, 16].map(hour => ({
        time: '2026-11-26T' + hour + ':00',
        temperature: 4,
        humidity: 85,
        wind: 2,
        precipitationProbability: hour === 13 ? 90 : 5
    }))
};
const at = Date.UTC(2026, 10, 26, 11, 5); // 13:05 at the weather location
const currentHours = Weather.hoursFromNow(forecast, at, 12);
assert.strictEqual(currentHours[0].time, '2026-11-26T13:00');
assert.strictEqual(Weather.upcomingHours(forecast, at)[0].time, '2026-11-26T14:00', 'Home still lists future hours');
assert.strictEqual(Advice.airing(stale, currentHours, 'C', '24').short, 'air out from 14:00');
assert.strictEqual(
    Weather.hoursFromNow(forecast, Date.UTC(2026, 10, 26, 15), 12).length,
    0,
    'expired hourly data is unavailable'
);
assert.strictEqual(
    Weather.hoursFromNow(Object.assign({}, forecast, { hourly: forecast.hourly.slice(1) }), at).length,
    0,
    'a missing current hour cannot support advice about now'
);
assert.strictEqual(
    Weather.hoursFromNow(Object.assign({}, forecast, { utcOffset: null }), at).length,
    0,
    'without a timezone offset, timing cannot be established'
);

console.log('Airing advice tests passed');
