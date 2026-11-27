'use strict';
// Airing advice (js/advice.js): when indoor air needs refreshing, is now a good time?
const assert = require('assert');
const Advice = require('../js/advice.js');

const sensor = (room, readings, reachable) => ({ id: room, name: 'S', roomName: room, reachable: reachable !== false, sensor: readings });
const hours = list => list.map((hour, index) => Object.assign({ time: '2026-11-26T' + String(14 + index).padStart(2, '0') + ':00',
    temperature: 4, humidity: 85, wind: 2, precipitationProbability: 5 }, hour));
const dry = hours([{}, {}, {}, {}]);
const stale = [sensor('Kitchen', { co2: 1180, temperature: 22, humidity: 41 })];

assert.strictEqual(Advice.airing([sensor('Kitchen', { co2: 700, humidity: 45 })], dry), null, 'nothing to air out');
assert.strictEqual(Advice.airing([sensor('Kitchen', { co2: 1500 }, false)], dry), null, 'unreachable sensors are ignored');

const now = Advice.airing(stale, dry, 'C', '24');
assert.strictEqual(now.kind, 'now');
assert.strictEqual(now.short, 'good time to air out');
assert.strictEqual(now.text, 'Good time to air out: CO₂ 1180 ppm in the Kitchen. The next 2 hours are dry, 4°, calm.');

const later = Advice.airing(stale, hours([{ precipitationProbability: 80 }, { precipitationProbability: 60 }, {}, {}]), 'C', '12');
assert.deepStrictEqual([later.kind, later.short], ['later', 'air out from 4 pm']);
assert.strictEqual(later.text, 'Air out from 4 pm, when the rain eases: CO₂ 1180 ppm in the Kitchen.');
assert.strictEqual(Advice.airing(stale, hours([{ wind: 12 }, {}, {}]), 'C', '24').short, 'air out from 15:00', 'strong wind waits too');

const wait = Advice.airing(stale, hours([{ precipitationProbability: 90 }, { precipitationProbability: 90 }, { precipitationProbability: 90 }]));
assert.deepStrictEqual([wait.kind, wait.short], ['wait', 'air briefly despite the rain']);

// Humid air is worth airing only when the outdoor air holds less water.
const humid = [sensor('Bathroom', { humidity: 70, temperature: 22 })];
assert.strictEqual(Advice.airing(humid, dry).kind, 'now', 'cold outdoor air dries a warm room');
assert.strictEqual(Advice.airing(humid, hours([{ temperature: 26, humidity: 90 }, { temperature: 26, humidity: 90 }])), null,
    'warm humid outdoor air would not help');
assert(Advice.absoluteHumidity(22, 70) > Advice.absoluteHumidity(4, 85));

console.log('Airing advice tests passed');
