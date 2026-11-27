/* Format hub and forecast temperatures, which are always stored in Celsius. */
'use strict';

function format(value, unit, precision) {
    if (typeof value !== 'number' || !isFinite(value)) return '–';
    const fahrenheit = unit === 'F';
    const converted = fahrenheit ? (value * 9) / 5 + 32 : value;
    const number = precision === 1 ? (Math.round(converted * 10) / 10).toFixed(1) : String(Math.round(converted));
    return number + '°' + (fahrenheit ? 'F' : 'C');
}

// "4°" without the unit letter, for lists whose heading names the unit.
function short(value, unit) {
    return format(value, unit).replace(/[CF]$/, '');
}

module.exports = { format, short };
