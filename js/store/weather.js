/* Store part: the Home weather (location, forecast fetch and its cache). */
'use strict';

const Weather = require('../weather.js');

function create(core) {
    const { platform, state, changed, notice, persist } = core;
    let weatherGeneration = 0;

    const cached = platform.cache.load('weather');
    if (cached && cached.location && cached.location === state.settings.location && cached.forecast) {
        state.weather = Object.assign({ loading: false, error: null }, cached);
    }

    // Renews the forecast when it is older than Weather.REFRESH_MS (or always with force).
    // Safe to call often; the place found for the location text is reused.
    function refreshWeather(force) {
        const location = state.settings.location;
        if (!location) {
            if (state.weather) {
                weatherGeneration++;
                state.weather = null;
                platform.cache.save('weather', null);
                changed();
            }
            return;
        }
        const weather =
            state.weather && state.weather.location === location
                ? state.weather
                : { location, place: null, forecast: null, fetchedAt: 0, loading: false, error: null };
        if (weather.loading && !force) return;
        if (
            !force &&
            weather.forecast &&
            weather.format === Weather.FORMAT &&
            Date.now() - weather.fetchedAt < Weather.REFRESH_MS
        )
            return;

        const generation = ++weatherGeneration;
        const current = () => generation === weatherGeneration;
        weather.loading = true;
        state.weather = weather;
        changed();

        const fail = message => {
            if (!current()) return;
            weather.loading = false;
            const repeated = weather.error === message;
            weather.error = message;
            if (repeated)
                changed(); // retried while offline: log it only once
            else notice('Weather update failed: ' + message, 'error');
        };
        const loadForecast = place =>
            platform.getJson(Weather.forecastUrl(place), 15000, (error, response) => {
                if (!current()) return;
                if (error) return fail(error.message);
                let forecast;
                try {
                    forecast = Weather.parseForecast(response);
                } catch (parseError) {
                    return fail(parseError.message);
                }
                Object.assign(weather, {
                    place,
                    forecast,
                    format: Weather.FORMAT,
                    fetchedAt: Date.now(),
                    loading: false,
                    error: null
                });
                platform.cache.save('weather', {
                    location,
                    place,
                    forecast,
                    format: Weather.FORMAT,
                    fetchedAt: weather.fetchedAt
                });
                changed();
            });

        if (weather.place) return loadForecast(weather.place);
        platform.getJson(Weather.geocodeUrl(location), 15000, (error, response) => {
            if (!current()) return;
            if (error) return fail(error.message);
            const place = Weather.pickPlace(location, response);
            if (!place) return fail('No place called "' + location + '" was found.');
            loadForecast(place);
        });
    }

    function setLocation(value) {
        state.settings.location = String(value || '')
            .trim()
            .slice(0, 80);
        persist();
        notice(state.settings.location ? 'Location saved.' : 'Location cleared.', 'ok');
        refreshWeather(true);
    }

    return { refreshWeather, setLocation };
}

module.exports = { create };
