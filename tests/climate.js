'use strict';
// Indoor climate (js/climate.js): summaries, room matching, warnings, detail rows, VOC trends.
const assert = require('assert');
const Climate = require('../js/climate.js');

const sensor = (id, roomId, roomName, readings, extra) => Object.assign({ id, name: 'S' + id, roomId, roomName, reachable: true,
  sensor: readings }, extra);
const inventory = { rooms: [], scenes: [], devices: [
  { id: 'lamp', name: 'Lamp', roomId: 'r1', roomName: 'Living room', reachable: true, sensor: null },
  sensor('1', 'r1', 'Living room', { temperature: 21.44, humidity: 45, pm25: 4, voc: 102 }),
  sensor('2', 'r2', 'Kitchen', { temperature: 22.3, humidity: 41, pm25: 6, co2: 1180 }),
  sensor('3', 'r3', 'Bedroom', { temperature: 19.6, humidity: 52, battery: 12 }),
  sensor('4', 'r4', 'Hall', { temperature: 30, humidity: 10, co2: 2000 }, { reachable: false })
] };

// sensors and summaries
const sensors = Climate.sensorsOf(inventory);
assert.deepStrictEqual(sensors.map(item => item.id), ['1', '2', '3', '4'], 'devices without readings are not sensors');
assert.deepStrictEqual(Climate.summary(sensors), { temperature: 21.44, humidity: 45, air: 'Fair', count: 3 },
  'medians over reachable sensors; worst air rating');
assert.strictEqual(Climate.climateText(Climate.summary(sensors)), '21.4° · 45%');
assert.deepStrictEqual(Climate.summary([]), { temperature: null, humidity: null, air: null, count: 0 });
assert.strictEqual(Climate.climateText({ temperature: null, humidity: 40 }), '40%');
assert.strictEqual(Climate.median([3, 1, 2, 10]), 2.5);
assert.strictEqual(Climate.summary([sensors[2]]).air, null, 'no PM2.5 or CO₂: no air rating');
assert.strictEqual(Climate.airLevel({ pm25: 121 }), 2);
assert.strictEqual(Climate.airLevel({ co2: 1400 }), 1);

// room matching: by id, by name when the sensor has no id, by name for name-only rooms
assert.deepStrictEqual(Climate.inRoom(sensors, 'r1', 'Living room').map(item => item.id), ['1']);
assert.deepStrictEqual(Climate.inRoom([sensor('5', null, 'Living room', { temperature: 20 })], 'r1', 'Living room').length, 1);
assert.deepStrictEqual(Climate.inRoom([sensor('6', 'other', 'Living room', { temperature: 20 })], 'r1', 'Living room').length, 0);
assert.deepStrictEqual(Climate.inRoom(sensors, null, 'Kitchen').map(item => item.id), ['2']);

// warnings: only when out of range, poor first, unreachable sensors ignored
assert.deepStrictEqual(Climate.warnings(inventory).map(item => item.text),
  ['Kitchen CO₂ 1180 ppm · ventilate', 'S3 battery 12% · replace soon']);
const bad = { devices: [sensor('7', 'r', 'Office', { humidity: 25, pm25: 130, co2: 1500 })] };
assert.deepStrictEqual(Climate.warnings(bad).map(item => [item.level, item.text]), [
  ['poor', 'Office CO₂ 1500 ppm · open a window now'],
  ['poor', 'Office PM2.5 130 µg/m³ · particles high'],
  ['fair', 'Office humidity 25% · air is dry']
]);
assert.deepStrictEqual(Climate.warnings({ devices: [sensor('8', 'r', 'Bath', { humidity: 70 })] }).map(item => item.text),
  ['Bath humidity 70% · ventilate against damp']);
assert.deepStrictEqual(Climate.warnings(null), []);

// detail rows and the tree's short text
assert.deepStrictEqual(Climate.details(sensors[0], 'up'), [
  { label: 'Temperature', value: '21.4°', note: '' },
  { label: 'Humidity', value: '45%', note: 'Comfortable' },
  { label: 'PM2.5', value: '4 µg/m³', note: 'Good' },
  { label: 'VOC index', value: '102 ↑', note: '100 = usual' }
]);
assert.deepStrictEqual(Climate.details(sensors[2]).map(row => row.label + ' ' + row.note), ['Temperature ', 'Humidity Comfortable', 'Battery Low']);
assert.strictEqual(Climate.shortText(sensors[1]), '22.3° · 41% · PM2.5 6 · CO₂ 1180');

// VOC trend against a reference about 15 minutes old
const minute = 60 * 1000;
const withVoc = voc => ({ devices: [sensor('1', 'r1', 'Living room', { voc })] });
let trends = Climate.updateTrends({}, withVoc(100), 0);
assert.strictEqual(trends['1'].trend, 'steady');
trends = Climate.updateTrends(trends, withVoc(105), minute);
assert.strictEqual(trends['1'].trend, 'steady', 'small changes are noise');
trends = Climate.updateTrends(trends, withVoc(115), 2 * minute);
assert.strictEqual(trends['1'].trend, 'up');
assert.strictEqual(trends['1'].reference, 100, 'the reference stays until the window has passed');
trends = Climate.updateTrends(trends, withVoc(112), 16 * minute);
assert.deepStrictEqual(trends['1'], { reference: 112, referenceAt: 16 * minute, trend: 'up' });
trends = Climate.updateTrends(trends, withVoc(95), 17 * minute);
assert.strictEqual(trends['1'].trend, 'down');
assert.deepStrictEqual(Climate.updateTrends(trends, { devices: [] }, 18 * minute), {}, 'removed sensors are dropped');

console.log('Climate tests passed');
