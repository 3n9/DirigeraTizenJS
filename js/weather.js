/* Weather from Open-Meteo (no API key; the browser calls it directly): URL building and
   response parsing as pure functions. The store does the requests through the platform. */
'use strict';

const REFRESH_MS = 20 * 60 * 1000;   // how often the forecast is renewed
// Stored with cached forecasts; bump it whenever parseForecast's output changes, so older
// caches are fetched again once instead of being shown with missing fields.
const FORMAT = 2;
const FORECAST_DAYS = 14;            // expanded view: today plus thirteen days
const COMPACT_DAYS = 7;              // Home card: today plus the next six days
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
        '&current=temperature_2m,apparent_temperature,weather_code,is_day,wind_speed_10m' +
        '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max' +
        '&timezone=auto&forecast_days=' + FORECAST_DAYS;
}

const number = value => (typeof value === 'number' && isFinite(value) ? value : null);

// Returns { current, daily } or throws when the response lacks the current conditions.
function parseForecast(response) {
    const current = response && response.current;
    if (!current || number(current.temperature_2m) === null) throw new Error('Weather response has no current conditions.');
    const daily = response.daily || {};
    const days = Array.isArray(daily.time) ? daily.time : [];
    return {
        current: {
            temperature: current.temperature_2m,
            apparent: number(current.apparent_temperature),
            code: number(current.weather_code),
            isDay: current.is_day !== 0,
            wind: number(current.wind_speed_10m)
        },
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

const degrees = value => (value === null || value === undefined ? '–' : Math.round(value) + '°');

module.exports = { REFRESH_MS, FORMAT, FORECAST_DAYS, COMPACT_DAYS, describe, splitLocation, geocodeUrl, pickPlace,
    forecastUrl, parseForecast, degrees };
