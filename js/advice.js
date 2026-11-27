/* Airing advice from the hub's sensors and the hourly forecast, as pure functions: when indoor
   CO₂ or humidity is high, is now a good time to open the windows, and if not, when? */
'use strict';

const Climate = require('./climate.js');
const Temperature = require('./temperature.js');
const ClockText = require('./clock.js');
const Weather = require('./weather.js');

const LOOK_AHEAD_HOURS = 12;
const WINDOW_HOURS = 2; // consecutive hourly buckets, including the current one for advice about now
const RAIN_CHANCE = 30; // % from which an hour counts as wet
const WINDY = 10; // m/s from which an hour is too windy to air out
const COLDEST = -15; // °C below which airing is not suggested

const isNumber = value => typeof value === 'number' && isFinite(value);
const complete = hour => [hour.temperature, hour.wind, hour.precipitationProbability].every(isNumber);
// Local timestamps are sufficient to detect gaps across dates; actual 'now' is checked by hoursFromNow.
const consecutive = (a, b) => Weather.placeTime(b.time, 0) - Weather.placeTime(a.time, 0) === 3600000;

// Water in the air, g/m³, from temperature (°C) and relative humidity (%).
function absoluteHumidity(celsius, humidity) {
    const saturation = 6.112 * Math.exp((17.67 * celsius) / (celsius + 243.5));
    return (saturation * humidity * 2.1674) / (273.15 + celsius);
}

// Why airing would help: CO₂ above the "ventilate" level, or humid air that the outdoor air
// (holding less water) would dry. [{ sensor, text }], worst first.
function reasons(sensors, outdoor) {
    const list = [];
    sensors
        .filter(sensor => sensor.reachable)
        .forEach(sensor => {
            const r = sensor.sensor;
            const place = sensor.roomName || sensor.name;
            if (isNumber(r.co2) && r.co2 > Climate.LIMITS.co2Fair) {
                list.push({ weight: r.co2, text: 'CO₂ ' + Math.round(r.co2) + ' ppm in the ' + place });
            }
            const drier =
                outdoor &&
                isNumber(outdoor.temperature) &&
                isNumber(outdoor.humidity) &&
                isNumber(r.temperature) &&
                absoluteHumidity(outdoor.temperature, outdoor.humidity) < absoluteHumidity(r.temperature, r.humidity);
            if (isNumber(r.humidity) && r.humidity > Climate.LIMITS.humidityHigh && drier) {
                list.push({
                    weight: r.humidity * 10,
                    text: 'humidity ' + Math.round(r.humidity) + '% in the ' + place
                });
            }
        });
    return list.sort((a, b) => b.weight - a.weight);
}

// What spoils an hour for airing, or '' when it is fine.
function spoiler(hour) {
    if (!complete(hour)) return 'unknown';
    if (isNumber(hour.precipitationProbability) && hour.precipitationProbability >= RAIN_CHANCE) return 'rain';
    if (isNumber(hour.wind) && hour.wind >= WINDY) return 'wind';
    if (isNumber(hour.temperature) && hour.temperature < COLDEST) return 'cold';
    return '';
}

const windWord = wind => (!isNumber(wind) ? '' : wind < 4 ? 'calm' : wind < 7 ? 'a light wind' : 'a breeze');
const SPOILERS = { rain: 'rain', wind: 'strong wind', cold: 'severe cold' };

// { kind: 'now' | 'later' | 'wait', text, short } or null when nothing needs airing.
// hours: Weather.hoursFromNow, beginning with the hour currently in progress.
function airing(sensors, hours, unit, timeFormat) {
    const ahead = hours.slice(0, LOOK_AHEAD_HOURS);
    const why = reasons(sensors, ahead[0]);
    if (
        !why.length ||
        ahead.length < WINDOW_HOURS ||
        !ahead.slice(0, WINDOW_HOURS).every(complete) ||
        !consecutive(ahead[0], ahead[1])
    )
        return null;
    const cause = why[0].text.charAt(0).toUpperCase() + why[0].text.slice(1);
    const good = index =>
        ahead.slice(index, index + WINDOW_HOURS).length === WINDOW_HOURS &&
        ahead.slice(index, index + WINDOW_HOURS).every(hour => !spoiler(hour)) &&
        consecutive(ahead[index], ahead[index + 1]);
    if (good(0)) {
        const hour = ahead[0];
        const conditions = [
            'dry',
            isNumber(hour.temperature) ? Temperature.short(hour.temperature, unit) : '',
            windWord(hour.wind)
        ]
            .filter(Boolean)
            .join(', ');
        return {
            kind: 'now',
            short: 'good time to air out',
            text: 'Good time to air out: ' + cause + '. The current and next hour are ' + conditions + '.'
        };
    }
    const reason = SPOILERS[spoiler(ahead[0]) || spoiler(ahead[1])];
    for (let index = 1; index < ahead.length; index++) {
        if (good(index)) {
            const at = ClockText.hourText(Number(ahead[index].time.slice(11, 13)), timeFormat);
            return {
                kind: 'later',
                short: 'air out from ' + at,
                text: 'Air out from ' + at + ', when the ' + reason + ' eases: ' + cause + '.'
            };
        }
    }
    // Do not claim bad conditions continue through gaps or unknown forecast values.
    if (!ahead.every(complete) || ahead.some((hour, index) => index > 0 && !consecutive(ahead[index - 1], hour)))
        return null;
    return {
        kind: 'wait',
        short: 'air briefly despite the ' + reason,
        text: 'Air out briefly: ' + cause + ', and ' + reason + ' continues for the next ' + ahead.length + ' hours.'
    };
}

module.exports = { airing, absoluteHumidity, reasons, spoiler };
