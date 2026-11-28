// Day and month names for the expanded forecast. Dates are place-local "2026-11-26" strings.
import Forecast from '../../forecast.js';
import ClockText from '../../clock.js';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const LONG_WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December'
];

const dayOfMonth = date => Number(date.slice(8, 10));

// "Today" for the first day, otherwise "Sat 28".
export const shortDay = (date, index) =>
    index === 0 ? 'Today' : WEEKDAYS[Forecast.weekday(date)] + ' ' + dayOfMonth(date);

// "Saturday, 28 November".
export const longDay = date =>
    LONG_WEEKDAYS[Forecast.weekday(date)] + ', ' + dayOfMonth(date) + ' ' + MONTHS[Number(date.slice(5, 7)) - 1];

// A place-local "2026-11-26T08:21" as the clock shows times ("8:21 am" or "08:21").
export const placeClock = (time, timeFormat) =>
    time
        ? ClockText.shortTime(new Date(2000, 0, 1, Number(time.slice(11, 13)), Number(time.slice(14, 16))), timeFormat)
        : '–';
