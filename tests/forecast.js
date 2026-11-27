'use strict';
// The expanded forecast's pure rules (js/forecast.js).
const assert = require('assert');
const Forecast = require('../js/forecast.js');

const days = [{ min: -5, max: 0 }, { min: 1, max: 10 }, { min: null, max: 3 }];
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
assert.deepStrictEqual(Forecast.rain({ precipitationProbability: 25, precipitation: 0.2 }), { chance: 25, amount: null });
assert.deepStrictEqual(Forecast.rain({ precipitationProbability: 80, precipitation: 4.5 }), { chance: 80, amount: 4.5 });
assert.strictEqual(Forecast.amount(4.5, 'C'), '4.5 mm');
assert.strictEqual(Forecast.amount(25.4, 'F'), '1.00 in');
assert.strictEqual(Forecast.weekday('2026-11-28'), 6);
assert(Forecast.isWeekend('2026-11-29') && !Forecast.isWeekend('2026-11-30'));

console.log('Forecast tests passed');

// ---------- summary ----------
// 2026-11-26 is a Thursday.
const week = (overrides) => Array.from({ length: 7 }, (_, index) => Object.assign({
    date: '2026-11-' + (26 + index), code: 1, min: 2, max: 6, precipitationProbability: 5, precipitation: 0
}, overrides[index] || {}));
assert.strictEqual(Forecast.summary(week({})), 'Dry for the next 7 days. Coldest night 2° tonight.');
assert.strictEqual(Forecast.summary(week({
    0: { code: 61, precipitationProbability: 80 },
    2: { code: 63, precipitationProbability: 70 }, 3: { code: 61, precipitation: 3 },
    5: { code: 73, precipitationProbability: 60, min: -5 }
})), 'Rain today and Sat–Sun, snow on Tuesday. Coldest night -5° on Tuesday.');
assert.strictEqual(Forecast.summary(week({ 0: { code: 61, precipitationProbability: 80 }, 1: { code: 61, precipitationProbability: 80 } })),
    'Rain today and tomorrow. Coldest night 2° tonight.');
assert.strictEqual(Forecast.summary(week({ 0: { code: 95, precipitationProbability: 50 }, 1: { code: 95, precipitationProbability: 50 },
    2: { code: 95, precipitationProbability: 50 }, 1.5: {} })).split('.')[0], 'Thunderstorms until Saturday');
assert(/^Dry/.test(Forecast.summary(week({ 0: { code: 61, precipitationProbability: 30 } }))), 'unlikely rain does not count');
assert.strictEqual(Forecast.summary(week({ 1: { min: -3 } }), 'F').split('. ')[1], 'Coldest night 27° tomorrow night.');
assert(/Turning colder later in the week\.$/.test(Forecast.summary(week({ 4: { max: 0 }, 5: { max: -1 }, 6: { max: 0 } }))));
assert(/Turning milder later in the week\.$/.test(Forecast.summary(week({ 4: { max: 14 }, 5: { max: 13 }, 6: { max: 12 } }))));
assert.strictEqual(Forecast.summary([]), '');

console.log('Forecast summary tests passed');
