/* Clock display text, independent of the TV's locale-specific AM/PM spacing. */
'use strict';

const pad = value => ('0' + value).slice(-2);

function display(date, timeFormat, showSeconds) {
    const hours = date.getHours();
    const hour = timeFormat === '24' ? pad(hours) : String(hours % 12 || 12);
    const time = hour + ':' + pad(date.getMinutes()) + (showSeconds ? ':' + pad(date.getSeconds()) : '');
    return { time, period: timeFormat === '24' ? '' : hours < 12 ? 'am' : 'pm' };
}

// Milliseconds until just after the next multiple of `everyMs` (default one minute), so
// repeated timers stay on the second/minute boundary instead of drifting across it.
const SETTLE_MS = 50;
function nextTickDelay(nowMs, everyMs) {
    const period = everyMs || 60000;
    return period - (nowMs % period) + SETTLE_MS;
}

module.exports = { display, nextTickDelay };
