/* The expanded forecast as pure functions: the shared temperature scale of the day list, bar
   positions and colours, and which rain details are worth showing. */
'use strict';

const RAIN_CHANCE_SHOWN = 20;  // % peak chance below which a day counts as dry in the list
const RAIN_AMOUNT_SHOWN = 1;   // mm below which the amount is left out

const isNumber = value => typeof value === 'number' && isFinite(value);

// { low, high } over the days' lows and highs (and the current temperature), so every bar in
// the list sits on the same scale and cold or warm spells show as bars sliding left or right.
function scale(days, current) {
    const values = [];
    days.forEach(day => { if (isNumber(day.min)) values.push(day.min); if (isNumber(day.max)) values.push(day.max); });
    if (isNumber(current)) values.push(current);
    if (!values.length) return null;
    const low = Math.min.apply(null, values);
    const high = Math.max.apply(null, values);
    return high - low < 1 ? { low: low - 0.5, high: high + 0.5 } : { low, high };
}

// Percent along the scale (0–100).
function position(value, range) {
    return Math.max(0, Math.min(100, (value - range.low) / (range.high - range.low) * 100));
}

// { left, width } of a day's bar in percent, or null without a low and high.
function bar(day, range) {
    if (!range || !isNumber(day.min) || !isNumber(day.max)) return null;
    const left = position(day.min, range);
    return { left, width: Math.max(position(day.max, range) - left, 1.5) };
}

// Hue for a temperature in °C: blue at -10 and below, through teal and green, to red at 30.
function hue(celsius) {
    const t = Math.max(-10, Math.min(30, celsius));
    return Math.round(215 - (t + 10) / 40 * 205);
}

// The rain worth mentioning in a day row: { chance, amount } (null when not worth it), or null
// when the day counts as dry.
function rain(day) {
    if (!isNumber(day.precipitationProbability) || day.precipitationProbability < RAIN_CHANCE_SHOWN) return null;
    return {
        chance: Math.round(day.precipitationProbability),
        amount: isNumber(day.precipitation) && day.precipitation >= RAIN_AMOUNT_SHOWN ? day.precipitation : null
    };
}

// A rain amount in mm as "4.5 mm", or in inches alongside Fahrenheit.
function amount(mm, unit) {
    return unit === 'F' ? (mm / 25.4).toFixed(2) + ' in' : mm.toFixed(1) + ' mm';
}

// The weekday (0 Sunday) of a place-local date, independent of the TV's time zone.
const weekday = date => new Date(date + 'T12:00:00Z').getUTCDay();
const isWeekend = date => weekday(date) === 0 || weekday(date) === 6;

module.exports = { RAIN_CHANCE_SHOWN, RAIN_AMOUNT_SHOWN, scale, position, bar, hue, rain, amount, weekday, isWeekend };
