/* Clock display text, independent of the TV's locale-specific AM/PM spacing. */
'use strict';

const pad = value => ('0' + value).slice(-2);

function display(date, timeFormat, showSeconds) {
    const hours = date.getHours();
    const hour = timeFormat === '24' ? pad(hours) : String(hours % 12 || 12);
    const time = hour + ':' + pad(date.getMinutes()) + (showSeconds ? ':' + pad(date.getSeconds()) : '');
    return { time, period: timeFormat === '24' ? '' : hours < 12 ? 'am' : 'pm' };
}

// "3 pm" or "15:00" for an hour of the day (0–23), for the hourly forecast.
function hourText(hours, timeFormat) {
    if (timeFormat === '24') return pad(hours) + ':00';
    return (hours % 12 || 12) + ' ' + (hours < 12 ? 'am' : 'pm');
}

// "3:05 pm" or "15:05", for times in running text.
function shortTime(date, timeFormat) {
    const clock = display(date, timeFormat, false);
    return clock.time + (clock.period ? ' ' + clock.period : '');
}

// Milliseconds until just after the next multiple of `everyMs` (default one minute), so
// repeated timers stay on the second/minute boundary instead of drifting across it.
const SETTLE_MS = 50;
function nextTickDelay(nowMs, everyMs) {
    const period = everyMs || 60000;
    return period - (nowMs % period) + SETTLE_MS;
}

module.exports = { display, hourText, shortTime, nextTickDelay };
