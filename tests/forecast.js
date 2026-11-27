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
