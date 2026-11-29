/* Indoor climate from the hub's environment sensors (VINDSTYRKA, ALPSTUGA, TIMMERFLOTTE) as pure
   functions: summaries for the Home weather card, warnings that appear only
   when a reading needs attention, and the detail rows of the expanded forecast.
   Limits (sources in docs/user-guide.md, "Indoor climate"):
   - humidity: 30–60% (ASHRAE comfort range; 40–60% is the stricter common target);
   - PM2.5: IKEA's VINDSTYRKA bands, good up to 35 µg/m³, poor above 120;
   - CO₂: 1000 ppm is the usual "ventilate" level (Health Canada), 1400 ppm poor;
   - VOC index: relative, 100 is the sensor's own 24-hour average, so it is shown as a trend
     and never rated on its own. */
'use strict';

const Temperature = require('./temperature.js');

const LIMITS = {
    humidityLow: 30,
    humidityHigh: 60,
    pm25Fair: 35,
    pm25Poor: 120,
    co2Fair: 1000,
    co2Poor: 1400,
    batteryLow: 15,
    vocChange: 10, // index points that count as rising or falling
    trendWindowMs: 15 * 60 * 1000 // compared with the reading about this long ago
};
const RATINGS = ['Good', 'Fair', 'Poor'];

const isNumber = value => typeof value === 'number' && isFinite(value);

// ---------- one physical sensor, several hub devices ----------
// A Matter sensor such as TIMMERFLOTTE can reach the hub as one device per measurement (one for
// temperature, one for humidity). Such parts are merged into one sensor. Parts belong together
// when the hub links them (same relationId), when their ids differ only in a "_1"/"_2" suffix, or
// (as a last resort) when they have the same name and room and measure different things, so two
// complete sensors that kept the same default name are never merged.
const readingKeys = device => Object.keys(device.sensor || {}).filter(key => key !== 'battery');
const baseId = id => String(id).replace(/_\d+$/, '');

function sameProduct(group, device) {
    if (group.relationId || device.relationId) return group.relationId === device.relationId;
    if (baseId(group.id) === baseId(device.id)) return true;
    const keys = readingKeys(group);
    return (
        group.name === device.name &&
        group.roomId === device.roomId &&
        group.roomName === device.roomName &&
        !readingKeys(device).some(key => keys.indexOf(key) >= 0)
    );
}

// The shared start of the parts' names ("TIMMERFLOTTE temperature" + "TIMMERFLOTTE humidity" ->
// "TIMMERFLOTTE"), or the first name when they share too little.
function sharedName(names) {
    let prefix = names[0];
    names.forEach(name => {
        while (name.indexOf(prefix) !== 0) prefix = prefix.slice(0, -1);
    });
    prefix = prefix.replace(/[\s\-–·:]+$/, '');
    return prefix.length >= 3 ? prefix : names[0];
}

// The device list with the parts of each sensor merged: the sensor takes the first part's place,
// its readings are the union of the parts' readings, and it is reachable when any part is.
function combineDevices(devices) {
    const list = [];
    devices.forEach(device => {
        if (!device.sensor) {
            list.push(device);
            return;
        }
        const group = list.filter(item => item.parts && sameProduct(item, device))[0];
        if (!group) {
            list.push(Object.assign({}, device, { parts: [device], sensor: Object.assign({}, device.sensor) }));
            return;
        }
        group.parts.push(device);
        // Readings from a reachable part win over a stale one from an unreachable part.
        const ordered = group.parts.filter(part => !part.reachable).concat(group.parts.filter(part => part.reachable));
        group.sensor = ordered.reduce((readings, part) => Object.assign(readings, part.sensor), {});
        group.reachable = group.parts.some(part => part.reachable);
        // The battery level follows the same rule as the readings: a reachable part's wins.
        const batteries = ordered.map(item => item.battery).filter(isNumber);
        group.battery = batteries.length ? batteries[batteries.length - 1] : null;
        group.name = sharedName(group.parts.map(part => part.name));
    });
    return list;
}

// Sensors with at least one climate reading (the service sets `sensor` only for those), each
// physical sensor once.
const sensorsOf = inventory => (inventory ? combineDevices(inventory.devices).filter(device => device.sensor) : []);
const live = sensors => sensors.filter(sensor => sensor.reachable);

function median(values) {
    const list = values.filter(isNumber).sort((a, b) => a - b);
    if (!list.length) return null;
    const middle = Math.floor(list.length / 2);
    return list.length % 2 ? list[middle] : (list[middle - 1] + list[middle]) / 2;
}

const temperature = (value, unit) => Temperature.format(value, unit, 1);
const percent = value => Math.round(value) + '%';
const ppm = value => Math.round(value) + ' ppm';
const micrograms = value => Math.round(value) + ' µg/m³';

// 0 good, 1 fair, 2 poor, or -1 when the sensor measures neither PM2.5 nor CO₂.
function airLevel(readings) {
    let level = -1;
    const rate = (value, fair, poor) => (value > poor ? 2 : value > fair ? 1 : 0);
    if (isNumber(readings.pm25)) level = Math.max(level, rate(readings.pm25, LIMITS.pm25Fair, LIMITS.pm25Poor));
    if (isNumber(readings.co2)) level = Math.max(level, rate(readings.co2, LIMITS.co2Fair, LIMITS.co2Poor));
    return level;
}

function humidityNote(value) {
    if (value < LIMITS.humidityLow) return 'Dry';
    if (value > LIMITS.humidityHigh) return 'Humid';
    return 'Comfortable';
}

// { temperature, humidity, air ('Good' | 'Fair' | 'Poor' | null), count } over the reachable
// sensors; medians, so one sensor next to a radiator does not skew the result.
function summary(sensors) {
    const list = live(sensors);
    const level = list.reduce((worst, sensor) => Math.max(worst, airLevel(sensor.sensor)), -1);
    return {
        temperature: median(list.map(sensor => sensor.sensor.temperature)),
        humidity: median(list.map(sensor => sensor.sensor.humidity)),
        air: level < 0 ? null : RATINGS[level],
        count: list.length
    };
}

// "21.4°C · 45%" (what is known), or ''.
function climateText(values, unit) {
    return [
        isNumber(values.temperature) ? temperature(values.temperature, unit) : '',
        isNumber(values.humidity) ? percent(values.humidity) : ''
    ]
        .filter(Boolean)
        .join(' · ');
}

// Readings that need attention, worst first: [{ key, level: 'fair' | 'poor', text, subject, ventilate }].
function warnings(inventory) {
    const list = [];
    live(sensorsOf(inventory)).forEach(device => {
        const r = device.sensor;
        const place = device.roomName || device.name;
        // subject: the reading alone; ventilate: fresh air helps (Home may replace the advice).
        const add = (kind, level, subject, action, ventilate) =>
            list.push({
                key: device.id + '-' + kind,
                level,
                subject,
                text: subject + ' · ' + action,
                ventilate: !!ventilate
            });
        if (isNumber(r.co2) && r.co2 > LIMITS.co2Fair) {
            add(
                'co2',
                r.co2 > LIMITS.co2Poor ? 'poor' : 'fair',
                place + ' CO₂ ' + ppm(r.co2),
                r.co2 > LIMITS.co2Poor ? 'open a window now' : 'ventilate',
                true
            );
        }
        if (isNumber(r.pm25) && r.pm25 > LIMITS.pm25Fair) {
            add(
                'pm25',
                r.pm25 > LIMITS.pm25Poor ? 'poor' : 'fair',
                place + ' PM2.5 ' + micrograms(r.pm25),
                r.pm25 > LIMITS.pm25Poor ? 'particles high' : 'particles raised'
            );
        }
        if (isNumber(r.humidity) && r.humidity < LIMITS.humidityLow)
            add('humidity', 'fair', place + ' humidity ' + percent(r.humidity), 'air is dry');
        if (isNumber(r.humidity) && r.humidity > LIMITS.humidityHigh) {
            add('humidity', 'fair', place + ' humidity ' + percent(r.humidity), 'ventilate against damp', true);
        }
        if (isNumber(r.battery) && r.battery <= LIMITS.batteryLow)
            add('battery', 'fair', device.name + ' battery ' + percent(r.battery), 'replace soon');
    });
    return list.filter(item => item.level === 'poor').concat(list.filter(item => item.level !== 'poor'));
}

const ARROWS = { up: ' ↑', down: ' ↓', steady: '' };

// Rows for the expanded forecast's "Indoors" cards: [{ label, value, note }]. Battery levels are left
// out (the Dirigera tab lists them, and a low one shows as a warning on Home).
function details(device, trend, unit) {
    const r = device.sensor;
    const rows = [];
    const level = value => RATINGS[airLevel(value)];
    if (isNumber(r.temperature)) rows.push({ label: 'Temperature', value: temperature(r.temperature, unit), note: '' });
    if (isNumber(r.humidity))
        rows.push({ label: 'Humidity', value: percent(r.humidity), note: humidityNote(r.humidity) });
    if (isNumber(r.pm25)) rows.push({ label: 'PM2.5', value: micrograms(r.pm25), note: level({ pm25: r.pm25 }) });
    if (isNumber(r.co2)) rows.push({ label: 'CO₂', value: ppm(r.co2), note: level({ co2: r.co2 }) });
    if (isNumber(r.voc))
        rows.push({ label: 'VOC index', value: Math.round(r.voc) + (ARROWS[trend] || ''), note: '100 = usual' });
    return rows;
}

// A sensor's readings for the expanded forecast's indoor strip, each with an icon and how much
// attention it needs: [{ key, icon, text, level: '' | 'fair' | 'poor' }]. Air quality shows as
// "Good" until a reading needs attention, then as that reading ("CO₂ 1180").
function chips(device, unit) {
    const r = device.sensor;
    const list = [];
    if (isNumber(r.temperature))
        list.push({
            key: 'temperature',
            icon: 'sensor',
            text: temperature(r.temperature, unit).replace(/[CF]$/, ''),
            level: ''
        });
    if (isNumber(r.humidity)) {
        list.push({
            key: 'humidity',
            icon: 'drop',
            text: percent(r.humidity),
            level: r.humidity < LIMITS.humidityLow || r.humidity > LIMITS.humidityHigh ? 'fair' : ''
        });
    }
    const air = airLevel(r);
    if (air === 0) list.push({ key: 'air', icon: 'leaf', text: 'Good', level: '' });
    if (air > 0) {
        const co2 = airLevel({ co2: r.co2 }) === air; // prefer CO₂ only when it shares the worst severity
        list.push({
            key: 'air',
            icon: 'leaf',
            text: co2 ? 'CO₂ ' + Math.round(r.co2) : 'PM2.5 ' + Math.round(r.pm25),
            level: air === 2 ? 'poor' : 'fair'
        });
    }
    return list;
}

// Short readings for a sensor's line in the inventory tree: "21.4°C · 45% · PM2.5 4".
function shortText(device, unit) {
    const r = device.sensor;
    return [
        climateText(r, unit),
        isNumber(r.pm25) ? 'PM2.5 ' + Math.round(r.pm25) : '',
        isNumber(r.co2) ? 'CO₂ ' + Math.round(r.co2) : '',
        isNumber(r.voc) ? 'VOC ' + Math.round(r.voc) : ''
    ]
        .filter(Boolean)
        .join(' · ');
}

// VOC trends: each sensor's reading is compared with a reference taken about 15 minutes earlier
// (readings arrive every minute, too close together to show a change). Returns the new map
// { deviceId: { reference, referenceAt, trend } }.
function updateTrends(previous, inventory, now) {
    const next = {};
    sensorsOf(inventory).forEach(device => {
        const value = device.sensor.voc;
        if (!isNumber(value)) return;
        const old = previous && previous[device.id];
        if (!old) {
            next[device.id] = { reference: value, referenceAt: now, trend: 'steady' };
            return;
        }
        const change = value - old.reference;
        const trend = change >= LIMITS.vocChange ? 'up' : change <= -LIMITS.vocChange ? 'down' : 'steady';
        next[device.id] =
            now - old.referenceAt >= LIMITS.trendWindowMs
                ? { reference: value, referenceAt: now, trend }
                : {
                      reference: old.reference,
                      referenceAt: old.referenceAt,
                      trend: trend === 'steady' ? old.trend : trend
                  };
    });
    return next;
}

module.exports = {
    LIMITS,
    combineDevices,
    sensorsOf,
    median,
    summary,
    climateText,
    warnings,
    details,
    chips,
    shortText,
    updateTrends,
    airLevel
};
