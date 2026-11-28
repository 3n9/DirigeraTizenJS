'use strict';
const assert = require('assert');
const path = require('path');
const esbuild = require('esbuild');
const { JSDOM } = require('jsdom');
const { bundleOptions } = require('../scripts/build.js');
const Moon = require('../js/moon.js');
const Weather = require('../js/weather.js');

// Independent primary-phase times, Universal Time, from the US Naval Observatory:
// https://aa.usno.navy.mil/calculated/moon/phases?date=2024-04-06&format=p&nump=4
// SunCalc is a low-order approximation: allow 2 percentage points at quarter phases and
// 0.01 of a cycle in phase angle, rather than claiming ephemeris precision.
const primary = [
    ['2024-04-08T18:21:00Z', 0, 0, 'New moon'],
    ['2024-04-15T19:13:00Z', 0.25, 0.5, 'First quarter'],
    ['2024-04-23T23:49:00Z', 0.5, 1, 'Full moon'],
    ['2024-05-01T11:27:00Z', 0.75, 0.5, 'Last quarter']
];
primary.forEach(([time, phase, fraction, name]) => {
    const moon = Moon.at(Date.parse(time), 45);
    const difference = Math.abs(moon.phase - phase);
    assert(Math.min(difference, 1 - difference) < 0.01, time + ' phase matches the independent reference');
    assert(Math.abs(moon.fraction - fraction) < 0.02, time + ' illumination matches the reference');
    assert.strictEqual(moon.name, name);
});
const north = Moon.at(Date.parse(primary[1][0]), 45);
const south = Moon.at(Date.parse(primary[1][0]), -45);
assert.strictEqual(north.fraction, south.fraction, 'illumination is global at the same instant');
assert.strictEqual(north.phase, south.phase);
assert.strictEqual(north.mirror, false, 'northern waxing moon lights the right side');
assert.strictEqual(south.mirror, true, 'southern waxing moon reverses orientation');
assert.strictEqual(Moon.at(Date.parse(primary[3][0]), 45).mirror, true, 'waning lights the opposite side');
assert.strictEqual(Moon.at(Date.parse(primary[3][0]), -45).mirror, false);
assert.deepStrictEqual(
    Moon.forTime({ utcOffset: 7200 }, '2024-04-15T21:13', 45),
    north,
    'hourly timestamps use the forecast timezone'
);
assert.deepStrictEqual(
    Moon.forTime({ utcOffset: -36000 }, '2024-04-14T23:00', 45),
    Moon.at(Date.UTC(2024, 3, 15, 9), 45),
    'date rollover follows the weather location'
);
assert.strictEqual(
    Moon.forTime({ utcOffset: null }, '2024-04-15T12:00', 45),
    null,
    'missing timezone is not replaced with the TV timezone'
);
assert.strictEqual(Moon.forTime(null, '2024-04-15T12:00', 45), null);
assert.strictEqual(Moon.at(NaN), null);
assert.strictEqual(Moon.at(null), null);

// Continuous geometry distinguishes crescents, quarters, gibbous, new and full moons.
assert.strictEqual(Moon.litPath(0), '');
assert(Moon.litPath(0.25).includes('A4.50000 9 0 0 0'), 'crescent subtracts a half ellipse');
assert(Moon.litPath(0.5).includes('L12 3'), 'quarter terminator is straight');
assert(Moon.litPath(0.75).includes('A4.50000 9 0 0 1'), 'gibbous adds a half ellipse');
assert(Moon.litPath(1).includes('A9.00000 9 0 0 1'), 'full moon covers both half discs');
assert.strictEqual(Weather.iconName(2, false), 'weatherPartlyNight');
assert.strictEqual(Weather.iconName(2, true), 'weatherPartly');
assert.strictEqual(Weather.iconName(0, true), 'weatherSun', 'whole-day clear forecasts keep a sun');

const options = bundleOptions({
    stdin: {
        contents: `
import { h, render } from 'preact';
import { WeatherIcon } from './components/Icon.jsx';
window.drawIcon = props => render(h(WeatherIcon, props), document.body);
`,
        resolveDir: path.join(__dirname, '../js'),
        loader: 'jsx'
    },
    write: false
});
delete options.entryPoints;
delete options.plugins; // this component does not load themes/, and plugins need the async API
const dom = new JSDOM('<!doctype html><body></body>', { runScripts: 'outside-only' });
dom.window.eval(esbuild.buildSync(options).outputFiles[0].text);
const { document } = dom.window;
dom.window.drawIcon({ name: 'weatherMoon', moon: north });
assert.strictEqual(document.querySelector('.moon-lit').getAttribute('d'), Moon.litPath(north.fraction));
assert(document.querySelector('.moon-disc'), 'the full outline keeps new moons visible');
dom.window.drawIcon({ name: 'weatherMoon', moon: south });
assert(document.querySelector('g').getAttribute('transform').includes('scale(-1 1)'));
dom.window.drawIcon({ name: 'weatherPartlyNight', moon: north });
assert(
    document.querySelector('.moon-cloud') && document.querySelector('.moon-lit'),
    'cloudy nights use a moon and cloud'
);
dom.window.drawIcon({ name: 'weatherSun', moon: north });
assert.strictEqual(document.querySelector('.moon-disc'), null, 'daytime icons do not become moon phases');
dom.window.drawIcon({ name: 'weatherMoon' });
assert.strictEqual(
    document.querySelector('.moon-lit').getAttribute('d'),
    Moon.litPath(0.25),
    'unavailable phase has a legible generic fallback'
);
dom.window.close();
console.log('Moon phase and icon tests passed');
