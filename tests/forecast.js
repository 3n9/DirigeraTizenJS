'use strict';
// The expanded forecast's pure rules (js/forecast.js).
const assert = require('assert');
const Forecast = require('../js/forecast.js');

const days = [
    { min: -5, max: 0 },
    { min: 1, max: 10 },
    { min: null, max: 3 }
];
assert.deepStrictEqual(Forecast.scale(days, 12), { low: -5, high: 12 }, 'lows, highs and the current temperature');
assert.deepStrictEqual(Forecast.scale([{ min: 2, max: 2 }]), { low: 1.5, high: 2.5 }, 'a flat range still has width');
assert.strictEqual(Forecast.scale([{ min: null, max: null }]), null);
const range = { low: -5, high: 15 };
assert.deepStrictEqual(Forecast.bar({ min: 0, max: 10 }, range), { left: 25, width: 50 });
assert.strictEqual(Forecast.bar({ min: 3, max: 3 }, range).width, 1.5, 'a day without spread still shows a sliver');
assert.strictEqual(Forecast.bar({ min: null, max: 3 }, range), null);
assert.strictEqual(Forecast.position(40, range), 100, 'clamped to the scale');
assert.strictEqual(Forecast.hue(-20), 215, 'cold is blue');
assert.strictEqual(Forecast.hue(30), 10, 'hot is red');
assert(Forecast.hue(10) < Forecast.hue(0));
assert.strictEqual(Forecast.rain({ precipitationProbability: 19, precipitation: 5 }), null, 'below 20% counts as dry');
assert.deepStrictEqual(Forecast.rain({ precipitationProbability: 25, precipitation: 0.2 }), {
    chance: 25,
    amount: null
});
assert.deepStrictEqual(Forecast.rain({ precipitationProbability: 80, precipitation: 4.5 }), {
    chance: 80,
    amount: 4.5
});
assert.strictEqual(Forecast.amount(4.5, 'C'), '4.5 mm');
assert.strictEqual(Forecast.amount(25.4, 'F'), '1.00 in');
assert.strictEqual(Forecast.weekday('2026-11-28'), 6);
assert(Forecast.isWeekend('2026-11-29') && !Forecast.isWeekend('2026-11-30'));

console.log('Forecast tests passed');

// ---------- summary ----------
// 2026-11-26 is a Thursday.
const week = overrides =>
    Array.from({ length: 7 }, (_, index) =>
        Object.assign(
            {
                date: '2026-11-' + (26 + index),
                code: 1,
                min: 2,
                max: 6,
                precipitationProbability: 5,
                precipitation: 0
            },
            overrides[index] || {}
        )
    );
assert.strictEqual(Forecast.summary(week({})), 'Dry for the next 7 days. Coldest night 2° tonight.');
assert.strictEqual(
    Forecast.summary(
        week({
            0: { code: 61, precipitationProbability: 80 },
            2: { code: 63, precipitationProbability: 70 },
            3: { code: 61, precipitation: 3 },
            5: { code: 73, precipitationProbability: 60, min: -5 }
        })
    ),
    'Rain today and Sat–Sun, snow on Tuesday. Coldest night -5° on Tuesday.'
);
const rainy = { code: 61, precipitationProbability: 80 };
assert.strictEqual(
    Forecast.summary(week({ 0: rainy, 1: rainy })),
    'Rain today and tomorrow. Coldest night 2° tonight.'
);
const stormy = { code: 95, precipitationProbability: 50 };
assert.strictEqual(
    Forecast.summary(week({ 0: stormy, 1: stormy, 2: stormy, 1.5: {} })).split('.')[0],
    'Thunderstorms until Saturday'
);
assert(
    /^Dry/.test(Forecast.summary(week({ 0: { code: 61, precipitationProbability: 30 } }))),
    'unlikely rain does not count'
);
assert.strictEqual(Forecast.summary(week({ 1: { min: -3 } }), 'F').split('. ')[1], 'Coldest night 27° tomorrow night.');
assert(
    /Turning colder later in the week\.$/.test(Forecast.summary(week({ 4: { max: 0 }, 5: { max: -1 }, 6: { max: 0 } })))
);
assert(
    /Turning milder later in the week\.$/.test(
        Forecast.summary(week({ 4: { max: 14 }, 5: { max: 13 }, 6: { max: 12 } }))
    )
);
assert.strictEqual(Forecast.summary([]), '');

console.log('Forecast summary tests passed');

// ---------- day panel ----------
const hours = [0, 1, 2, 3].map(index => ({
    time: (index === 3 ? '2026-11-27T00' : '2026-11-26T' + (21 + index)) + ':00',
    temperature: [2, 4, 3, null][index],
    isDay: index === 0,
    precipitationProbability: [0, 50, 100, null][index]
}));
const drawn = Forecast.chart(hours);
assert.strictEqual(drawn.step, 25);
assert.deepStrictEqual(
    drawn.points.map(point => point.x),
    [12.5, 37.5, 62.5],
    'hours without a temperature are skipped'
);
assert.strictEqual(drawn.warmest.value, 4);
assert.strictEqual(drawn.warmest.y, 14, 'the warmest hour at the top of the line area');
assert.strictEqual(drawn.coldest.y, 62);
assert.strictEqual(drawn.freezing, null, 'a day above freezing has no 0° line');
const frosty = Forecast.chart([
    { time: '2026-11-26T06:00', temperature: -2 },
    { time: '2026-11-26T07:00', temperature: 2 }
]);
assert.strictEqual(frosty.freezing, 38, 'the 0° line sits between the coldest and warmest hour');
assert.deepStrictEqual(
    frosty.heat,
    { top: 38 - 30 * 12, bottom: 38 + 10 * 12 },
    "the colour gradient spans 30° to -10° on the chart's own scale (12 per degree here)"
);
assert.deepStrictEqual(
    drawn.bars.map(bar => bar.height),
    [0, 15, 30, 0]
);
assert.deepStrictEqual(drawn.rainPeak, { x: 62.5, y: 70, chance: 100 }, 'the likeliest hour is labelled');
const drizzle = Forecast.chart(
    [5, 15, 15].map((chance, index) => ({
        time: '2026-11-26T0' + index + ':00',
        temperature: index,
        precipitationProbability: chance,
        precipitation: [0, 0.2, 3][index]
    }))
);
assert.deepStrictEqual(
    drizzle.bars.map(bar => [bar.height, bar.strength]),
    [
        [0, 0.4],
        [4.5, 0.45],
        [4.5, 0.9]
    ],
    'no bar under 10%; heavier rain draws a stronger bar'
);
assert.strictEqual(drizzle.rainPeak, null, 'a peak under 20% is not labelled');
assert.deepStrictEqual(
    drawn.daylight.map(band => [band.x, band.width]),
    [[0, 25]],
    "without sun times, daylight follows the hours' day flags"
);

// Daylight from the sun times: a band from sunrise to sunset that fades over an hour around each.
const dayHours = [];
for (let hour = 6; hour < 20; hour++)
    dayHours.push({ time: '2026-11-26T' + (hour < 10 ? '0' : '') + hour + ':00', temperature: hour });
const sunDays = [{ date: '2026-11-26', sunrise: '2026-11-26T08:00', sunset: '2026-11-26T16:30' }];
const sunBand = Forecast.chart(dayHours, { days: sunDays }).daylight;
const slot = 100 / 14;
assert.strictEqual(sunBand.length, 1);
assert(Math.abs(sunBand[0].x - 2 * slot) < 1e-9, 'the fade starts half an hour before sunrise');
assert(Math.abs(sunBand[0].width - 9.5 * slot) < 1e-9, 'and ends half an hour after sunset');
assert.deepStrictEqual(
    sunBand[0].stops.map(stop => stop.opacity),
    [0, 1, 1, 0]
);
const clipped = Forecast.chart(dayHours.slice(4), { days: sunDays }).daylight[0];
assert.strictEqual(clipped.x, 0, 'a band already in daylight starts at the left edge');
assert.strictEqual(clipped.stops[0].opacity, 1, 'without a fade-in');

// Marks on the time axis: now (today only), sunrise and sunset; hour labels near them give way.
const marked = Forecast.chart(dayHours, {
    days: sunDays,
    now: Date.UTC(2026, 10, 26, 6, 30) - 3600 * 1000,
    utcOffset: 3600
});
assert.deepStrictEqual(
    marked.marks.map(mark => [mark.kind, Math.round(mark.x * 100) / 100]),
    [
        ['now', Math.round(slot * 100) / 100],
        ['sunrise', Math.round(2.5 * slot * 100) / 100],
        ['sunset', Math.round(11 * slot * 100) / 100]
    ]
);
assert.strictEqual(marked.marks[1].time, '2026-11-26T08:00');
assert.deepStrictEqual(
    marked.labels.map(label => label.hour),
    [12, 15, 18],
    '6 am sits beside now and 9 am beside sunrise'
);
assert.deepStrictEqual(
    Forecast.chart(dayHours, { days: sunDays, now: Date.UTC(2026, 10, 26, 7, 50), utcOffset: 0 }).marks.map(
        mark => mark.kind
    ),
    ['now', 'sunset'],
    'a sunrise right after now gives way to the now mark'
);
assert.deepStrictEqual(
    Forecast.chart(dayHours, { days: sunDays }).marks.map(mark => mark.kind),
    ['sunrise', 'sunset'],
    'other days have no now mark'
);
assert.deepStrictEqual(
    drawn.labels.map(label => label.hour),
    [21, 0],
    'a label every three hours'
);
assert.deepStrictEqual(
    Forecast.chart([
        { time: '2026-11-26T21:00', temperature: 1, code: 0, isDay: false },
        { time: '2026-11-27T00:00', temperature: 2 }
    ]).labels.map(label => label.icon),
    ['weatherMoon', null],
    'hour labels carry the weather icon, when the hour has a code'
);
// A timestamp must occupy the same x whether it is a sample, label, now or a sun event.
const midnightHours = [
    { time: '2026-11-26T23:00', temperature: 1 },
    { time: '2026-11-27T00:00', temperature: 2 },
    { time: '2026-11-27T01:00', temperature: 3 }
];
const midnight = Forecast.chart(midnightHours, { now: Date.UTC(2026, 10, 26, 22), utcOffset: 7200 });
assert.strictEqual(midnight.marks[0].x, midnight.points[1].x, 'now at local midnight aligns with the midnight sample');
assert.strictEqual(
    Forecast.chart(midnightHours).labels[0].x,
    midnight.points[1].x,
    'midnight label uses the same axis'
);
const fractional = Forecast.chart(midnightHours, { now: Date.UTC(2026, 10, 26, 22, 30), utcOffset: 7200 });
assert(
    Math.abs(fractional.marks[0].x - (fractional.points[1].x + fractional.points[2].x) / 2) < 1e-9,
    'half past the hour is halfway between the matching samples'
);
const sunrise = Forecast.chart(dayHours, { days: sunDays });
assert.strictEqual(
    sunrise.marks.find(mark => mark.kind === 'sunrise').x,
    sunrise.points[2].x,
    'sunrise at 08:00 aligns with the 08:00 sample'
);
const gapped = Forecast.chart([midnightHours[0], midnightHours[2]], {
    now: Date.UTC(2026, 10, 27),
    utcOffset: 0
});
assert(
    Math.abs(gapped.marks[0].x - (gapped.points[0].x + gapped.points[1].x) / 2) < 1e-9,
    'missing hours preserve real time spacing'
);
assert.strictEqual(Forecast.chart(hours.slice(0, 1)), null);
assert.strictEqual(Forecast.compass(225), 'SW');
assert.strictEqual(Forecast.compass(350), 'N');
assert.strictEqual(Forecast.duration(27360), '7 h 36 min');
assert.strictEqual(
    Forecast.daylightChange({ daylight: 27360 }, { daylight: 27480 }, true),
    '2 min shorter than yesterday'
);
assert.strictEqual(
    Forecast.daylightChange({ daylight: 27600 }, { daylight: 27480 }, false),
    '2 min longer than the day before'
);
assert.strictEqual(Forecast.daylightChange({ daylight: 27480 }, { daylight: 27470 }, true), 'same as yesterday');
assert.strictEqual(Forecast.daylightChange({ daylight: 27480 }, null, true), '');
assert(Forecast.feelsDifferent(3.4, -0.6) && !Forecast.feelsDifferent(3.4, 1.5));

console.log('Forecast day panel tests passed');

// ---------- alerts ----------
const labels = (day, previous, unit) =>
    Forecast.alerts(
        Object.assign(
            { date: '2026-11-26', code: 1, min: 2, max: 6, precipitationProbability: 5, precipitation: 0, gustMax: 5 },
            day
        ),
        previous,
        unit
    ).map(item => item.label + ':' + item.text);
assert.deepStrictEqual(labels({}), []);
assert.deepStrictEqual(labels({ code: 61, precipitationProbability: 80, min: -1, max: 2 }), [
    'Black ice:black ice risk, rain around 0°'
]);
assert.deepStrictEqual(
    labels({ code: 61, precipitationProbability: 80, min: 1, max: 5 }),
    [],
    'rain well above 0° is just rain'
);
assert.deepStrictEqual(labels({ code: 66 }), ['Freezing rain:freezing rain, roads and paths icy']);
assert.deepStrictEqual(labels({ code: 63, precipitationProbability: 90, precipitation: 12.1 }), [
    'Heavy rain:heavy rain, 12.1 mm'
]);
assert.deepStrictEqual(labels({ code: 73, precipitationProbability: 90, precipitation: 11, min: -4, max: -1 }), [
    'Heavy snow:heavy snow, 11.0 mm as water'
]);
assert.deepStrictEqual(labels({ gustMax: 21 }), ['Strong gusts:gusts up to 21 m/s']);
assert.deepStrictEqual(labels({ gustMax: 21 }, null, 'F'), ['Strong gusts:gusts up to 47 mph']);
assert.deepStrictEqual(labels({ min: -2 }, { min: 1 }), ['Frost:first frost, low of -2°']);
assert.deepStrictEqual(labels({ min: -2 }, { min: -1 }), [], 'not the first frost');
assert.deepStrictEqual(labels({ gustMax: 16 }), [], 'a windy day is not yet an alert');
assert.deepStrictEqual(
    labels({ code: 63, precipitationProbability: 90, precipitation: 12, min: -1, max: 1, gustMax: 18 }).map(
        text => text.split(':')[0]
    ),
    ['Black ice', 'Heavy rain', 'Strong gusts'],
    'worst first'
);

const soon = Forecast.soonAlerts(
    {
        utcOffset: 0,
        current: { time: '2026-11-26T09:00' },
        daily: [
            { date: '2026-11-25', min: 2 },
            { date: '2026-11-26', min: -1, max: 3 },
            { date: '2026-11-27', min: 1, max: 4, gustMax: 18 },
            { date: '2026-11-28', min: 1, gustMax: 30 }
        ]
    },
    Date.UTC(2026, 10, 26, 9)
);
assert.deepStrictEqual(
    soon.map(item => item.text),
    ['Today: first frost, low of -1°', 'Tomorrow: gusts up to 18 m/s'],
    'only today and tomorrow, frost measured against yesterday'
);

assert.deepStrictEqual(
    Forecast.soonAlerts(
        {
            utcOffset: 0,
            current: { time: '2026-11-26T09:00' },
            daily: [{ date: '2026-11-26', min: -1, max: 2, gustMax: 25 }]
        },
        Date.UTC(2026, 10, 28),
        'C'
    ),
    [],
    'expired forecasts do not label historical alerts Today'
);

console.log('Forecast alert tests passed');
