/* Weather from Open-Meteo (no API key; the browser calls it directly): URL building and
   response parsing as pure functions. The store does the requests through the platform. */
'use strict';

const Temperature = require('./temperature.js');

const REFRESH_MS = 20 * 60 * 1000;   // how often the forecast is renewed
// Stored with cached forecasts; bump it whenever parseForecast's output changes, so older
// caches are fetched again once instead of being shown with missing fields.
const FORMAT = 4;
const FORECAST_DAYS = 14;            // expanded view: today plus thirteen days
const COMPACT_HOURS = 6;             // Home card: the next six hours
// Hours kept from each forecast, so an old forecast (the TV offline) can still show the hours
// that are yet to come instead of hours already past.
const KEPT_HOURS = 48;
const GEOCODE_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';

// WMO weather interpretation codes, as used by Open-Meteo. Symbols are plain Unicode
// (not emoji) so they render with the TV's system fonts.
const CODES = [
    [[0], 'Clear', '☀', '☾'],
    [[1], 'Mainly clear', '☀', '☾'],
    [[2], 'Partly cloudy', '⛅', '☁'],
    [[3], 'Overcast', '☁'],
    [[45, 48], 'Fog', '≡'],
    [[51, 53, 55], 'Drizzle', '☂'],
    [[56, 57], 'Freezing drizzle', '☂'],
    [[61, 63, 65], 'Rain', '☂'],
    [[66, 67], 'Freezing rain', '☂'],
    [[71, 73, 75, 77], 'Snow', '❄'],
    [[80, 81, 82], 'Rain showers', '☂'],
    [[85, 86], 'Snow showers', '❄'],
    [[95, 96, 99], 'Thunderstorm', '⚡']
];

function describe(code, isDay) {
    for (let i = 0; i < CODES.length; i++) {
        const entry = CODES[i];
        if (entry[0].indexOf(code) >= 0) return { text: entry[1], symbol: isDay === false && entry[3] ? entry[3] : entry[2] };
    }
    return { text: 'Unknown', symbol: '?' };
}

function iconName(code, isDay) {
    if (code === 0 || code === 1) return isDay === false ? 'weatherMoon' : 'weatherSun';
    if (code === 2) return 'weatherPartly';
    if (code === 3 || code === 45 || code === 48) return 'weatherCloud';
    if (code >= 71 && code <= 77 || code === 85 || code === 86) return 'weatherSnow';
    if (code >= 95) return 'weatherStorm';
    return 'weatherRain';
}

// "Vilnius, Lithuania" -> { name: 'Vilnius', hint: 'lithuania' }
function splitLocation(location) {
    const parts = String(location || '').split(',');
    return { name: parts[0].trim(), hint: parts.slice(1).join(',').trim().toLowerCase() };
}

function geocodeUrl(location) {
    return GEOCODE_URL + '?name=' + encodeURIComponent(splitLocation(location).name) + '&count=10&language=en&format=json';
}

// Picks the search result that matches the text after the comma (country, country code or
// region), or the first result. Returns { name, country, latitude, longitude } or null.
function pickPlace(location, response) {
    const results = response && Array.isArray(response.results) ? response.results : [];
    const hint = splitLocation(location).hint;
    const matches = place => [place.country, place.country_code, place.admin1]
        .some(value => typeof value === 'string' && value.toLowerCase() === hint);
    const place = (hint && results.filter(matches)[0]) || results[0];
    if (!place || typeof place.latitude !== 'number' || typeof place.longitude !== 'number') return null;
    return { name: String(place.name || ''), country: String(place.country || ''), latitude: place.latitude, longitude: place.longitude };
}

function forecastUrl(place) {
    return FORECAST_URL + '?latitude=' + place.latitude + '&longitude=' + place.longitude +
        '&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,is_day,wind_speed_10m' +
        '&hourly=temperature_2m,weather_code,is_day,precipitation_probability' +
        '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max' +
        '&wind_speed_unit=ms&timezone=auto&forecast_days=' + FORECAST_DAYS;
}

const number = value => (typeof value === 'number' && isFinite(value) ? value : null);

// Returns { current, utcOffset, hourly, daily } or throws when the response lacks the current conditions.
function parseForecast(response) {
    const current = response && response.current;
    if (!current || number(current.temperature_2m) === null) throw new Error('Weather response has no current conditions.');
    const daily = response.daily || {};
    const days = Array.isArray(daily.time) ? daily.time : [];
    const hourly = response.hourly || {};
    const hours = Array.isArray(hourly.time) ? hourly.time : [];
    const currentTime = typeof current.time === 'string' ? current.time : '';
    return {
        current: {
            time: currentTime,
            temperature: current.temperature_2m,
            apparent: number(current.apparent_temperature),
            code: number(current.weather_code),
            isDay: current.is_day !== 0,
            wind: number(current.wind_speed_10m),
            humidity: number(current.relative_humidity_2m)
        },
        // Offset of the place's local time (the times above) from UTC, to compare them with now.
        utcOffset: number(response.utc_offset_seconds),
        // From the hour in progress on; upcomingHours() picks the ones still ahead when shown.
        hourly: hours.filter(time => typeof time === 'string' && (!currentTime || time.slice(0, 13) >= currentTime.slice(0, 13)))
            .slice(0, KEPT_HOURS).map(time => {
                const index = hours.indexOf(time);
                return { time, temperature: number((hourly.temperature_2m || [])[index]),
                    code: number((hourly.weather_code || [])[index]),
                    isDay: (hourly.is_day || [])[index] !== 0,
                    precipitationProbability: number((hourly.precipitation_probability || [])[index]) };
            }),
        daily: days.map((date, index) => ({
            date,
            code: number((daily.weather_code || [])[index]),
            max: number((daily.temperature_2m_max || [])[index]),
            min: number((daily.temperature_2m_min || [])[index]),
            precipitation: number((daily.precipitation_sum || [])[index]),
            precipitationProbability: number((daily.precipitation_probability_max || [])[index])
        }))
    };
}

const degrees = (value, unit) => Temperature.format(value, unit);

// Wind speed, fetched in m/s: mph alongside Fahrenheit, m/s alongside Celsius.
function wind(value, unit) {
    if (typeof value !== 'number' || !isFinite(value)) return '–';
    return unit === 'F' ? Math.round(value * 2.23694) + ' mph' : Math.round(value) + ' m/s';
}

// Milliseconds since the epoch of a place-local "2026-11-26T07:00" or "2026-11-26".
function placeTime(text, utcOffset) {
    const parts = String(text).split(/[-T:]/).map(Number);
    return Date.UTC(parts[0], parts[1] - 1, parts[2], parts[3] || 0, parts[4] || 0) - utcOffset * 1000;
}
const hasOffset = forecast => typeof forecast.utcOffset === 'number';

// The next `count` hours (default COMPACT_HOURS) that start after `nowMs`. The forecast is
// fetched every 20 minutes but may be hours old when the TV is offline, so this is worked out
// when the card is drawn, not when the forecast arrives.
function upcomingHours(forecast, nowMs, count) {
    const hours = (forecast && forecast.hourly) || [];
    const ahead = hasOffset(forecast)
        ? hours.filter(hour => placeTime(hour.time, forecast.utcOffset) > nowMs)
        : hours.filter(hour => !forecast.current.time || hour.time > forecast.current.time);
    return ahead.slice(0, count || COMPACT_HOURS);
}

// The daily forecast from the place's today on (an old forecast starts with days already past).
function daysFrom(forecast, nowMs) {
    const days = (forecast && forecast.daily) || [];
    if (!hasOffset(forecast)) return days;
    const today = new Date(nowMs + forecast.utcOffset * 1000).toISOString().slice(0, 10);
    const index = days.map(day => day.date).indexOf(today);
    return index > 0 ? days.slice(index) : days;
}

module.exports = { REFRESH_MS, FORMAT, FORECAST_DAYS, COMPACT_HOURS, describe, iconName, splitLocation, geocodeUrl, pickPlace,
    forecastUrl, parseForecast, upcomingHours, daysFrom, degrees, wind };
