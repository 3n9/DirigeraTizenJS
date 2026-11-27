/* The expanded forecast as pure functions: the shared temperature scale of the day list, bar
   positions and colours, and which rain details are worth showing. */
'use strict';

const Temperature = require('./temperature.js');

const RAIN_CHANCE_SHOWN = 20;  // % peak chance below which a day counts as dry in the list
const RAIN_AMOUNT_SHOWN = 1;   // mm below which the amount is left out

const isNumber = value => typeof value === 'number' && isFinite(value);

// The weekday (0 Sunday) of a place-local date, independent of the TV's time zone.
const weekday = date => new Date(date + 'T12:00:00Z').getUTCDay();
const isWeekend = date => weekday(date) === 0 || weekday(date) === 6;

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


// ---------- the one-line summary ----------

const SUMMARY_DAYS = 7;
const WET_CHANCE = 40;   // % peak chance (or 1 mm) from which a rainy or snowy code counts
const TREND_CHANGE = 5;  // degrees between the early and late week highs that count as a change
const LONG_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// 'rain', 'snow', 'storm' or null for a day that stays (mostly) dry.
function wetKind(day) {
    const wet = (isNumber(day.precipitationProbability) && day.precipitationProbability >= WET_CHANCE) ||
        (isNumber(day.precipitation) && day.precipitation >= RAIN_AMOUNT_SHOWN);
    const code = day.code;
    if (!wet || !isNumber(code)) return null;
    if (code >= 95) return 'storm';
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
    if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return 'rain';
    return null;
}

// When a run of wet days happens: "today", "tomorrow", "on Saturday", "today and tomorrow",
// "until Wednesday" or "Tue–Wed".
function when(days, start, end) {
    const long = index => LONG_DAYS[weekday(days[index].date)];
    const short = index => SHORT_DAYS[weekday(days[index].date)];
    if (start === end) return start === 0 ? 'today' : start === 1 ? 'tomorrow' : 'on ' + long(start);
    if (start === 0) return end === 1 ? 'today and tomorrow' : 'until ' + long(end);
    return short(start) + '–' + short(end);
}

// A sentence or two about the coming week, worth reading from the sofa:
// "Rain today and Sat–Sun, snow on Tuesday. Coldest night -5° on Monday."
function summary(days, unit) {
    const week = days.slice(0, SUMMARY_DAYS);
    if (!week.length) return '';
    const names = { rain: 'rain', snow: 'snow', storm: 'thunderstorms' };
    const runs = [];
    week.forEach((day, index) => {
        const kind = wetKind(day);
        const last = runs[runs.length - 1];
        if (kind && last && last.kind === kind && last.end === index - 1) last.end = index;
        else if (kind) runs.push({ kind, start: index, end: index });
    });
    // Grouped by kind, in order of first appearance: "rain today and Sat–Sun, snow on Tuesday".
    const kinds = [];
    runs.slice(0, 3).forEach(run => {
        const group = kinds.filter(item => item.kind === run.kind)[0];
        if (group) group.when.push(when(week, run.start, run.end));
        else kinds.push({ kind: run.kind, when: [when(week, run.start, run.end)] });
    });
    let wet = kinds.length ? kinds.map(item => names[item.kind] + ' ' + item.when.join(' and ')).join(', ')
        : 'dry for the next ' + week.length + ' days';
    wet = wet.charAt(0).toUpperCase() + wet.slice(1) + '.';

    const sentences = [wet];
    let coldest = -1;
    week.forEach((day, index) => { if (isNumber(day.min) && (coldest < 0 || day.min < week[coldest].min)) coldest = index; });
    if (coldest >= 0) {
        const night = coldest === 0 ? 'tonight' : coldest === 1 ? 'tomorrow night' : 'on ' + LONG_DAYS[weekday(week[coldest].date)];
        sentences.push('Coldest night ' + Temperature.short(week[coldest].min, unit) + ' ' + night + '.');
    }
    const highs = week.map(day => day.max).filter(isNumber);
    if (highs.length >= 6) {
        const average = list => list.reduce((sum, value) => sum + value, 0) / list.length;
        const change = average(highs.slice(-3)) - average(highs.slice(0, 3));
        if (change <= -TREND_CHANGE) sentences.push('Turning colder later in the week.');
        if (change >= TREND_CHANGE) sentences.push('Turning milder later in the week.');
    }
    return sentences.join(' ');
}

module.exports = { summary, wetKind, RAIN_CHANCE_SHOWN, RAIN_AMOUNT_SHOWN, scale, position, bar, hue, rain, amount, weekday, isWeekend };
