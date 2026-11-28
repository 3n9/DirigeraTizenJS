/* The expanded forecast as pure functions: the shared temperature scale of the day list, bar
   positions and colours, and which rain details are worth showing. */
'use strict';

const Temperature = require('./temperature.js');
const Weather = require('./weather.js');

const RAIN_CHANCE_SHOWN = 20; // % peak chance below which a day counts as dry in the list
const RAIN_AMOUNT_SHOWN = 1; // mm below which the amount is left out

const isNumber = value => typeof value === 'number' && isFinite(value);

// The weekday (0 Sunday) of a place-local date, independent of the TV's time zone.
const weekday = date => new Date(date + 'T12:00:00Z').getUTCDay();
const isWeekend = date => weekday(date) === 0 || weekday(date) === 6;

// { low, high } over the days' lows and highs (and the current temperature), so every bar in
// the list sits on the same scale and cold or warm spells show as bars sliding left or right.
function scale(days, current) {
    const values = [];
    days.forEach(day => {
        if (isNumber(day.min)) values.push(day.min);
        if (isNumber(day.max)) values.push(day.max);
    });
    if (isNumber(current)) values.push(current);
    if (!values.length) return null;
    const low = Math.min.apply(null, values);
    const high = Math.max.apply(null, values);
    return high - low < 1 ? { low: low - 0.5, high: high + 0.5 } : { low, high };
}

// Percent along the scale (0–100).
function position(value, range) {
    return Math.max(0, Math.min(100, ((value - range.low) / (range.high - range.low)) * 100));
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
    return Math.round(215 - ((t + 10) / 40) * 205);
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
const WET_CHANCE = 40; // % peak chance (or 1 mm) from which a rainy or snowy code counts
const TREND_CHANGE = 5; // degrees between the early and late week highs that count as a change
const LONG_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// 'rain', 'snow', 'storm' or null for a day that stays (mostly) dry.
function wetKind(day) {
    const wet =
        (isNumber(day.precipitationProbability) && day.precipitationProbability >= WET_CHANCE) ||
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
    let wet = kinds.length
        ? kinds.map(item => names[item.kind] + ' ' + item.when.join(' and ')).join(', ')
        : 'dry for the next ' + week.length + ' days';
    wet = wet.charAt(0).toUpperCase() + wet.slice(1) + '.';

    const sentences = [wet];
    let coldest = -1;
    week.forEach((day, index) => {
        if (isNumber(day.min) && (coldest < 0 || day.min < week[coldest].min)) coldest = index;
    });
    if (coldest >= 0) {
        const night =
            coldest === 0
                ? 'tonight'
                : coldest === 1
                  ? 'tomorrow night'
                  : 'on ' + LONG_DAYS[weekday(week[coldest].date)];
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

// ---------- alerts ----------

const HEAVY = 10; // mm of rain or melted snow in a day
const STRONG_GUSTS = 17; // m/s (61 km/h): about where weather services start wind warnings
const FREEZING_CODES = [56, 57, 66, 67];

// What to watch out for on a day: [{ key, label, text, level: 'fair' | 'poor' }], worst first.
// previous: the day before (for the first frost after milder nights).
function alerts(day, previous, unit) {
    const list = [];
    const kind = wetKind(day);
    if (FREEZING_CODES.indexOf(day.code) >= 0) {
        list.push({ key: 'ice', label: 'Freezing rain', text: 'freezing rain, roads and paths icy', level: 'poor' });
    } else if (kind === 'rain' && isNumber(day.min) && isNumber(day.max) && day.min <= 0 && day.max >= 0) {
        list.push({ key: 'ice', label: 'Black ice', text: 'black ice risk, rain around 0°', level: 'poor' });
    }
    if (
        isNumber(day.precipitation) &&
        day.precipitation >= HEAVY &&
        (kind === 'rain' || kind === 'snow' || kind === 'storm')
    ) {
        const snow = kind === 'snow';
        list.push({
            key: 'heavy',
            label: snow ? 'Heavy snow' : 'Heavy rain',
            text:
                (snow ? 'heavy snow, ' : 'heavy rain, ') + amount(day.precipitation, unit) + (snow ? ' as water' : ''),
            level: 'fair'
        });
    }
    if (isNumber(day.gustMax) && day.gustMax >= STRONG_GUSTS) {
        const gusts = unit === 'F' ? Math.round(day.gustMax * 2.23694) + ' mph' : Math.round(day.gustMax) + ' m/s';
        list.push({ key: 'gusts', label: 'Strong gusts', text: 'gusts up to ' + gusts, level: 'fair' });
    }
    if (previous && isNumber(day.min) && isNumber(previous.min) && day.min <= 0 && previous.min > 0) {
        list.push({
            key: 'frost',
            label: 'Frost',
            text: 'first frost, low of ' + Temperature.short(day.min, unit),
            level: 'fair'
        });
    }
    return list.filter(item => item.level === 'poor').concat(list.filter(item => item.level !== 'poor'));
}

// The alerts of days[index] (days from Weather.daysFrom), comparing with the day before it.
function dayAlerts(forecast, days, index, unit) {
    return alerts(days[index], index ? days[index - 1] : Weather.dayBefore(forecast, days[index].date), unit);
}

// Today's and tomorrow's alerts for the Home warnings: [{ key, level, text }].
function soonAlerts(forecast, nowMs, unit) {
    const days = Weather.daysFrom(forecast, nowMs);
    const list = [];
    days.slice(0, 2).forEach((day, index) =>
        dayAlerts(forecast, days, index, unit).forEach(alert =>
            list.push({
                key: 'weather-' + day.date + '-' + alert.key,
                level: alert.level,
                text: (index ? 'Tomorrow: ' : 'Today: ') + alert.text
            })
        )
    );
    return list;
}

// ---------- the day panel ----------

const CHART_TOP = 14; // % of the chart's height: the warmest hour
const CHART_BOTTOM = 62; // the coldest hour
const RAIN_HEIGHT = 30; // rain-chance bars rise up to this % from the bottom
const RAIN_BAR_MIN = 10; // % chance below which an hour gets no bar
const RAIN_HEAVY = 2; // mm in an hour at which a bar is drawn at full strength
const LABEL_EVERY = 3; // hours between time labels
const HOUR_MS = 3600000;
// The temperature colours (°C) run from HEAT_HOT at the top of the gradient to HEAT_COLD at the
// bottom, so a colour means the same temperature on every day.
const HEAT_HOT = 30;
const HEAT_COLD = -10;
const LABEL_GAP = 7.5; // % of the width an hour label keeps from the now and sun marks
const TWILIGHT_HOURS = 0.5; // daylight fades in and out over this long either side of sunrise/sunset

const round4 = value => Math.round(value * 10000) / 10000;

// How strong the daylight tint is at x (0–1), for a band from sunrise to sunset that fades over
// `fade` on both sides of each.
const daylightAt = (x, band, fade) =>
    Math.max(0, Math.min(1, (x - band.start + fade) / (2 * fade), (band.end + fade - x) / (2 * fade)));

// Daylight as bands across the chart, each with gradient stops (offset 0–1 across the band,
// opacity 0–1) that fade in at sunrise and out at sunset. From the days' sun times when every
// hour's day has them, otherwise from the hours' day/night flags (hard edges).
// The days with both sun times, by date.
function sunTimes(days) {
    const sunOf = {};
    (days || []).forEach(day => {
        if (day.sunrise && day.sunset) sunOf[day.date] = day;
    });
    return sunOf;
}

function daylightBands(hours, step, days, position) {
    const sunOf = sunTimes(days);
    if (!hours.every(hour => sunOf[hour.time.slice(0, 10)])) return flagBands(hours, step, position);
    const fade = TWILIGHT_HOURS * step;
    const bands = [];
    Object.keys(sunOf).forEach(date => {
        const band = { start: position(sunOf[date].sunrise), end: position(sunOf[date].sunset) };
        const from = Math.max(0, band.start - fade);
        const to = Math.min(100, band.end + fade);
        if (to <= from) return;
        const points = [from, band.start - fade, band.start + fade, band.end - fade, band.end + fade, to]
            .map(round4)
            .filter((x, index, all) => x >= round4(from) && x <= round4(to) && all.indexOf(x) === index)
            .sort((a, b) => a - b);
        bands.push({
            x: from,
            width: to - from,
            stops: points.map(x => ({
                offset: round4((x - from) / (to - from)),
                opacity: round4(daylightAt(x, band, fade))
            }))
        });
    });
    return bands;
}

function flagBands(hours, step, position) {
    const runs = [];
    hours.forEach((hour, index) => {
        const last = runs[runs.length - 1];
        if (hour.isDay === false) return;
        if (last && last.end === index - 1 && position(hour.time) - position(hours[last.end].time) <= step + 1e-9)
            last.end = index;
        else runs.push({ start: index, end: index });
    });
    const solid = [
        { offset: 0, opacity: 1 },
        { offset: 1, opacity: 1 }
    ];
    return runs.map(run => ({
        x: position(hours[run.start].time) - step / 2,
        width: position(hours[run.end].time) - position(hours[run.start].time) + step,
        stops: solid
    }));
}

// A day's hours as a chart in a 0–100 box (SVG viewBox and HTML overlay share it): the
// temperature line, rain-chance bars, daylight bands, time labels (with the hour's weather icon)
// every three hours, and where
// the warmest and coldest hours are. null with fewer than two hours.
// context (optional): { days, now, utcOffset } — the daily forecast for sunrise and sunset, and
// for today the time now (ms) and the place's offset (s), to mark now.
// marks: now, sunrise and sunset on the time axis; hour labels too close to one are left out.
// bars: rain chance as height and amount as strength; rainPeak: the likeliest hour's label, or null.
// freezing: the y of 0 °C when the day crosses or touches it, otherwise null.
function chart(hours, context) {
    const n = hours.length;
    const temps = hours.map(hour => hour.temperature).filter(isNumber);
    if (n < 2 || temps.length < 2) return null;
    const options = context || {};
    const coldestTemp = Math.min.apply(null, temps);
    const warmestTemp = Math.max.apply(null, temps);
    let low = coldestTemp;
    let high = warmestTemp;
    if (high - low < 2) {
        low -= 1;
        high += 1;
    }
    // One timestamp axis for samples, labels, daylight and time markers. Half-hour margins
    // keep the endpoint labels and rain bars inside the chart without shifting their timestamps.
    const first = Weather.placeTime(hours[0].time, 0);
    const last = Weather.placeTime(hours[n - 1].time, 0);
    const span = last - first + HOUR_MS;
    if (!isFinite(span) || span <= HOUR_MS) return null;
    const step = (100 * HOUR_MS) / span;
    const atTime = milliseconds => ((milliseconds - first + HOUR_MS / 2) / span) * 100;
    const position = time => atTime(Weather.placeTime(time, 0));
    const x = index => position(hours[index].time);
    const y = value => CHART_TOP + ((high - value) / (high - low)) * (CHART_BOTTOM - CHART_TOP);
    const points = [];
    let warmest = -1;
    let coldest = -1;
    hours.forEach((hour, index) => {
        if (isNumber(hour.temperature)) {
            points.push({ x: x(index), y: y(hour.temperature) });
            if (warmest < 0 || hour.temperature > hours[warmest].temperature) warmest = index;
            if (coldest < 0 || hour.temperature < hours[coldest].temperature) coldest = index;
        }
    });
    // Rain: bar height is the chance, strength (opacity, 0–1) the amount; the likeliest hour is labelled.
    const bars = hours.map((hour, index) => {
        const chance = hour.precipitationProbability;
        const shown = isNumber(chance) && chance >= RAIN_BAR_MIN;
        const amount = isNumber(hour.precipitation) ? Math.min(1, hour.precipitation / RAIN_HEAVY) : 0.25;
        return {
            x: x(index),
            height: shown ? (chance / 100) * RAIN_HEIGHT : 0,
            chance: shown ? chance : 0,
            strength: round4(0.4 + 0.5 * amount)
        };
    });
    const peak = bars.reduce((best, bar) => (bar.chance > best.chance ? bar : best), bars[0]);
    const rainPeak =
        peak.chance >= RAIN_CHANCE_SHOWN ? { x: peak.x, y: 100 - peak.height, chance: Math.round(peak.chance) } : null;
    const mark = index => ({ x: x(index), y: y(hours[index].temperature), value: hours[index].temperature });
    const inside = value => value >= 0 && value <= 100;
    const marks = [];
    const clear = label => marks.every(item => Math.abs(item.x - label.x) >= LABEL_GAP);
    if (isNumber(options.now) && isNumber(options.utcOffset)) {
        const now = atTime(options.now + options.utcOffset * 1000);
        if (inside(now)) marks.push({ kind: 'now', x: now });
    }
    // A sunrise or sunset right next to now is left out (the day facts list both times).
    const sunOf = sunTimes(options.days);
    Object.keys(sunOf).forEach(date =>
        ['sunrise', 'sunset'].forEach(kind => {
            const sun = { kind, x: position(sunOf[date][kind]), time: sunOf[date][kind] };
            if (inside(sun.x) && clear(sun)) marks.push(sun);
        })
    );
    marks.sort((a, b) => a.x - b.x);
    return {
        step,
        points,
        bars,
        rainPeak,
        daylight: daylightBands(hours, step, options.days, position),
        labels: hours
            .map((hour, index) => ({
                x: x(index),
                hour: Number(hour.time.slice(11, 13)),
                icon: isNumber(hour.code) ? Weather.iconName(hour.code, hour.isDay) : null
            }))
            .filter(label => label.hour % LABEL_EVERY === 0 && clear(label)),
        marks,
        // The 0 °C level, when the day's temperatures reach it from both sides.
        // Where the temperature gradient starts and ends in the chart's y (often outside 0–100).
        heat: { top: y(HEAT_HOT), bottom: y(HEAT_COLD) },
        freezing: coldestTemp <= 0 && warmestTemp >= 0 ? y(0) : null,
        warmest: mark(warmest),
        coldest: mark(coldest)
    };
}

const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
// "SW" for the direction the wind comes from (degrees).
const compass = degrees => COMPASS[Math.round((((degrees % 360) + 360) % 360) / 45) % 8];

// "7 h 36 min" for a day length in seconds.
function duration(seconds) {
    const minutes = Math.round(seconds / 60);
    return Math.floor(minutes / 60) + ' h ' + (minutes % 60) + ' min';
}

// How the day length changes from the day before: "2 min shorter than yesterday", or '' when
// either length is unknown. `today` names the comparison for the first day.
function daylightChange(day, before, today) {
    if (!before || !isNumber(day.daylight) || !isNumber(before.daylight)) return '';
    const minutes = Math.round((day.daylight - before.daylight) / 60);
    const than = today ? 'than yesterday' : 'than the day before';
    if (!minutes) return 'same as ' + (today ? 'yesterday' : 'the day before');
    return Math.abs(minutes) + ' min ' + (minutes < 0 ? 'shorter ' : 'longer ') + than;
}

// "Feels like" is worth showing only when it differs from the temperature by this much.
const FEELS_DIFFERENT = 3;
const feelsDifferent = (temperature, apparent) =>
    isNumber(temperature) && isNumber(apparent) && Math.abs(apparent - temperature) >= FEELS_DIFFERENT;

module.exports = {
    alerts,
    dayAlerts,
    soonAlerts,
    chart,
    compass,
    duration,
    daylightChange,
    feelsDifferent,
    summary,
    wetKind,
    RAIN_CHANCE_SHOWN,
    RAIN_AMOUNT_SHOWN,
    scale,
    position,
    bar,
    hue,
    rain,
    amount,
    weekday,
    isWeekend
};
