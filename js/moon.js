/* Moon illumination adapted from SunCalc v1.9.0 (c) 2011–2015 Vladimir Agafonkin.
   Source: https://github.com/mourner/suncalc/blob/v1.9.0/suncalc.js
   Redistribution terms and disclaimer: ../licenses/suncalc.txt (BSD-2-Clause).
   Low-order solar/lunar coordinates give a weather-display approximation, not an ephemeris.
   No fixed-length lunar-cycle counter or network request is used. */
'use strict';

const Weather = require('./weather.js');
const RAD = Math.PI / 180;
const OBLIQUITY = 23.4397 * RAD;
const valid = value => typeof value === 'number' && isFinite(value);
const ra = (longitude, latitude) =>
    Math.atan2(
        Math.sin(longitude) * Math.cos(OBLIQUITY) - Math.tan(latitude) * Math.sin(OBLIQUITY),
        Math.cos(longitude)
    );
const dec = (longitude, latitude) =>
    Math.asin(
        Math.sin(latitude) * Math.cos(OBLIQUITY) + Math.cos(latitude) * Math.sin(OBLIQUITY) * Math.sin(longitude)
    );

function at(milliseconds, latitude) {
    if (!valid(milliseconds)) return null;
    const days = milliseconds / 86400000 - 10957.5; // days since J2000, 2000-01-01 12:00 UTC
    const anomaly = RAD * (357.5291 + 0.98560028 * days);
    const solarLongitude =
        anomaly +
        RAD * (1.9148 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly) + 0.0003 * Math.sin(3 * anomaly) + 102.9372) +
        Math.PI;
    const lunarAnomaly = RAD * (134.963 + 13.064993 * days);
    const lunarLongitude = RAD * (218.316 + 13.176396 * days + 6.289 * Math.sin(lunarAnomaly));
    const lunarLatitude = RAD * 5.128 * Math.sin(RAD * (93.272 + 13.22935 * days));
    const lunarDistance = 385001 - 20905 * Math.cos(lunarAnomaly);
    const solarDec = dec(solarLongitude, 0);
    const lunarDec = dec(lunarLongitude, lunarLatitude);
    const difference = ra(solarLongitude, 0) - ra(lunarLongitude, lunarLatitude);
    const separation = Math.acos(
        Math.max(
            -1,
            Math.min(
                1,
                Math.sin(solarDec) * Math.sin(lunarDec) + Math.cos(solarDec) * Math.cos(lunarDec) * Math.cos(difference)
            )
        )
    );
    const incidence = Math.atan2(149598000 * Math.sin(separation), lunarDistance - 149598000 * Math.cos(separation));
    const angle = Math.atan2(
        Math.cos(solarDec) * Math.sin(difference),
        Math.sin(solarDec) * Math.cos(lunarDec) - Math.cos(solarDec) * Math.sin(lunarDec) * Math.cos(difference)
    );
    const fraction = (1 + Math.cos(incidence)) / 2;
    const phase = 0.5 + (0.5 * incidence * (angle < 0 ? -1 : 1)) / Math.PI;
    const waxing = phase < 0.5;
    const name =
        fraction < 0.01
            ? 'New moon'
            : fraction > 0.99
              ? 'Full moon'
              : Math.abs(fraction - 0.5) < 0.04
                ? waxing
                    ? 'First quarter'
                    : 'Last quarter'
                : (waxing ? 'Waxing ' : 'Waning ') + (fraction < 0.5 ? 'crescent' : 'gibbous');
    return {
        fraction,
        phase,
        name,
        // Conventional hemisphere orientation, not the moon's changing tilt above the horizon.
        mirror: !waxing !== (valid(latitude) && latitude < 0)
    };
}

// Hourly phases use their forecast instant; future daily phases use place-local noon.
// Missing timezone information must not silently use the TV's own timezone.
function forTime(forecast, time, latitude) {
    if (!forecast || !valid(forecast.utcOffset) || typeof time !== 'string') return null;
    return at(Weather.placeTime(time, forecast.utcOffset), latitude);
}

// Illuminated part of a unit sphere projected into a 24×24 SVG. The terminator is an ellipse:
// right-hand light before mirroring, including correct quarter and gibbous shapes.
function litPath(fraction) {
    if (!valid(fraction) || fraction <= 0) return '';
    const terminator = 1 - 2 * Math.min(1, fraction);
    const edge =
        Math.abs(terminator) < 0.00001
            ? 'L12 3'
            : 'A' + (9 * Math.abs(terminator)).toFixed(5) + ' 9 0 0 ' + (terminator > 0 ? 0 : 1) + ' 12 3';
    return 'M12 3A9 9 0 0 1 12 21' + edge + 'Z';
}

module.exports = { at, forTime, litPath };
