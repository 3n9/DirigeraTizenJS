'use strict';
// Indoor climate (js/climate.js): summaries, room matching, warnings, detail rows, VOC trends.
const assert = require('assert');
const Climate = require('../js/climate.js');

const sensor = (id, roomId, roomName, readings, extra) =>
    Object.assign({ id, name: 'S' + id, roomId, roomName, reachable: true, sensor: readings }, extra);
const inventory = {
    rooms: [],
    scenes: [],
    devices: [
        { id: 'lamp', name: 'Lamp', roomId: 'r1', roomName: 'Living room', reachable: true, sensor: null },
        sensor('1', 'r1', 'Living room', { temperature: 21.44, humidity: 45, pm25: 4, voc: 102 }),
        sensor('2', 'r2', 'Kitchen', { temperature: 22.3, humidity: 41, pm25: 6, co2: 1180 }),
        sensor('3', 'r3', 'Bedroom', { temperature: 19.6, humidity: 52, battery: 12 }),
        sensor('4', 'r4', 'Hall', { temperature: 30, humidity: 10, co2: 2000 }, { reachable: false })
    ]
};

// sensors and summaries
const sensors = Climate.sensorsOf(inventory);
assert.deepStrictEqual(
    sensors.map(item => item.id),
    ['1', '2', '3', '4'],
    'devices without readings are not sensors'
);
assert.deepStrictEqual(
    Climate.summary(sensors),
    { temperature: 21.44, humidity: 45, air: 'Fair', count: 3 },
    'medians over reachable sensors; worst air rating'
);
assert.strictEqual(Climate.climateText(Climate.summary(sensors)), '21.4°C · 45%');
assert.strictEqual(Climate.climateText(Climate.summary(sensors), 'F'), '70.6°F · 45%');
assert.deepStrictEqual(Climate.summary([]), { temperature: null, humidity: null, air: null, count: 0 });
assert.strictEqual(Climate.climateText({ temperature: null, humidity: 40 }), '40%');
assert.strictEqual(Climate.median([3, 1, 2, 10]), 2.5);
assert.strictEqual(Climate.summary([sensors[2]]).air, null, 'no PM2.5 or CO₂: no air rating');
assert.strictEqual(Climate.airLevel({ pm25: 121 }), 2);
assert.strictEqual(Climate.airLevel({ co2: 1400 }), 1);

// warnings: only when out of range, poor first, unreachable sensors ignored
assert.deepStrictEqual(
    Climate.warnings(inventory).map(item => item.text),
    ['Kitchen CO₂ 1180 ppm · ventilate', 'S3 battery 12% · replace soon']
);
const bad = { devices: [sensor('7', 'r', 'Office', { humidity: 25, pm25: 130, co2: 1500 })] };
assert.deepStrictEqual(
    Climate.warnings(bad).map(item => [item.level, item.text]),
    [
        ['poor', 'Office CO₂ 1500 ppm · open a window now'],
        ['poor', 'Office PM2.5 130 µg/m³ · particles high'],
        ['fair', 'Office humidity 25% · air is dry']
    ]
);
assert.deepStrictEqual(
    Climate.warnings({ devices: [sensor('8', 'r', 'Bath', { humidity: 70 })] }).map(item => item.text),
    ['Bath humidity 70% · ventilate against damp']
);
assert.deepStrictEqual(Climate.warnings(null), []);

// detail rows and the tree's short text
assert.deepStrictEqual(Climate.details(sensors[0], 'up'), [
    { label: 'Temperature', value: '21.4°C', note: '' },
    { label: 'Humidity', value: '45%', note: 'Comfortable' },
    { label: 'PM2.5', value: '4 µg/m³', note: 'Good' },
    { label: 'VOC index', value: '102 ↑', note: '100 = usual' }
]);
assert.deepStrictEqual(
    Climate.details(sensors[2]).map(row => row.label + ' ' + row.note),
    ['Temperature ', 'Humidity Comfortable'],
    'no battery row: the Dirigera tab shows battery levels'
);
assert.strictEqual(Climate.shortText(sensors[1]), '22.3°C · 41% · PM2.5 6 · CO₂ 1180');
assert.strictEqual(Climate.shortText(sensors[1], 'F'), '72.1°F · 41% · PM2.5 6 · CO₂ 1180');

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

// one physical sensor reported as several hub devices
const part = (id, name, readings, extra) =>
    Object.assign(
        { id, relationId: null, name, roomId: 'r3', roomName: 'Bedroom', reachable: true, sensor: readings },
        extra
    );
const merged = devices => Climate.combineDevices(devices).filter(device => device.sensor);
let combined = merged([
    part('a', 'TIMMERFLOTTE', { temperature: 19.6, battery: 12 }, { relationId: 'x' }),
    { id: 'lamp', name: 'Lamp', sensor: null },
    part('b', 'TIMMERFLOTTE', { humidity: 52 }, { relationId: 'x' })
]);
assert.strictEqual(combined.length, 1, 'parts with the same relationId are one sensor');
assert.deepStrictEqual(combined[0].sensor, { temperature: 19.6, battery: 12, humidity: 52 });
assert.deepStrictEqual([combined[0].id, combined[0].name, combined[0].parts.length], ['a', 'TIMMERFLOTTE', 2]);
assert.strictEqual(
    Climate.combineDevices([part('a', 'T', { temperature: 1 }), { id: 'lamp', sensor: null }]).length,
    2,
    'other devices stay'
);
combined = merged([
    part('uuid-1_1', 'Sensor temperature', { temperature: 20 }),
    part('uuid-1_2', 'Sensor humidity', { humidity: 50 })
]);
assert.deepStrictEqual(
    [combined.length, combined[0].name],
    [1, 'Sensor'],
    'ids differing only in a suffix; the shared name'
);
combined = merged([part('p', 'TIMMERFLOTTE', { temperature: 20 }), part('q', 'TIMMERFLOTTE', { humidity: 50 })]);
assert.strictEqual(combined.length, 1, 'same name and room, measuring different things');
assert.strictEqual(
    merged([
        part('p', 'TIMMERFLOTTE', { temperature: 20, humidity: 40 }),
        part('q', 'TIMMERFLOTTE', { temperature: 22, humidity: 45 })
    ]).length,
    2,
    'two complete sensors with one default name stay apart'
);
assert.strictEqual(
    merged([
        part('p', 'TIMMERFLOTTE', { temperature: 20 }),
        part('q', 'TIMMERFLOTTE', { humidity: 50 }, { roomId: 'r9' })
    ]).length,
    2,
    'different rooms stay apart'
);
assert.strictEqual(
    merged([
        part('p', 'T', { temperature: 20 }, { relationId: 'x' }),
        part('q', 'T', { humidity: 50 }, { relationId: 'y' })
    ]).length,
    2,
    'different relations stay apart'
);
combined = merged([
    part('a', 'T', { temperature: 20 }, { relationId: 'x', reachable: false }),
    part('b', 'T', { temperature: 21, humidity: 50 }, { relationId: 'x' })
]);
assert.deepStrictEqual(
    [combined[0].reachable, combined[0].sensor.temperature],
    [true, 21],
    'a reachable part wins over a stale one'
);
combined = merged([
    part('a', 'T', { temperature: 20, battery: 5 }, { relationId: 'x', reachable: false, battery: 5 }),
    part('b', 'T', { humidity: 50, battery: 80 }, { relationId: 'x', battery: 80 })
]);
assert.deepStrictEqual(
    [combined[0].battery, combined[0].sensor.battery],
    [80, 80],
    'the battery level comes from the reachable part, the same in the tree and the indoor details'
);
const split = {
    devices: [
        part('a', 'TIMMERFLOTTE', { temperature: 19.6, battery: 12 }, { relationId: 'x' }),
        part('b', 'TIMMERFLOTTE', { humidity: 52 }, { relationId: 'x' })
    ]
};
assert.strictEqual(Climate.sensorsOf(split).length, 1);
assert.deepStrictEqual(
    Climate.details(Climate.sensorsOf(split)[0]).map(row => row.label),
    ['Temperature', 'Humidity'],
    'one card with both readings'
);

// indoor strip chips: icons, and colour only when a reading needs attention
const chipText = sensor =>
    Climate.chips({ sensor })
        .map(chip => chip.text + (chip.level ? '!' + chip.level : ''))
        .join(' ');
assert.strictEqual(chipText({ temperature: 21.44, humidity: 45, pm25: 4 }), '21.4° 45% Good');
assert.strictEqual(chipText({ temperature: 21, humidity: 25 }), '21.0° 25%!fair', 'dry air needs attention');
assert.strictEqual(chipText({ co2: 1180, pm25: 6 }), 'CO₂ 1180!fair', 'air shows the reading that needs attention');
assert.strictEqual(chipText({ co2: 800, pm25: 150 }), 'PM2.5 150!poor');
assert.strictEqual(Climate.chips({ sensor: { temperature: 0 } }, 'F')[0].text, '32.0°');

assert.strictEqual(
    chipText({ co2: 1100, pm25: 130 }),
    'PM2.5 130!poor',
    'show the pollutant responsible for the worst rating'
);
assert.strictEqual(chipText({ co2: 1500, pm25: 50 }), 'CO₂ 1500!poor', 'prefer CO₂ when it is worse');
assert.strictEqual(chipText({ co2: 1100, pm25: 50 }), 'CO₂ 1100!fair', 'ties consistently prefer CO₂');
assert.strictEqual(chipText({ pm25: 130 }), 'PM2.5 130!poor', 'a PM-only sensor still reports particles');

console.log('Climate tests passed');
