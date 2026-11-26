import { useState, useEffect } from 'preact/hooks';
import Weather from '../weather.js';

// Small shifts of the whole dashboard every few minutes, so static text does not burn into
// OLED panels or leave retention on LCDs.
const SHIFTS = [[0, 0], [14, 8], [-10, 16], [10, -12], [-16, -6], [6, 12]];
const SHIFT_EVERY_MS = 3 * 60 * 1000;

const locale = () => (typeof navigator !== 'undefined' && navigator.language) || 'en';

function format(date, options) {
    try { return new Intl.DateTimeFormat(locale(), options).format(date); }
    catch (error) { return date.toString(); }
}

// Re-renders at the start of every minute (and every `everyMs` when given).
function useNow(everyMs) {
    const [now, setNow] = useState(() => new Date());
    useEffect(() => {
        let timer = null;
        const schedule = () => {
            const current = Date.now();
            const wait = everyMs || 60000 - (current % 60000) + 50;
            timer = setTimeout(() => { setNow(new Date()); schedule(); }, wait);
        };
        schedule();
        return () => clearTimeout(timer);
    }, [everyMs]);
    return now;
}

function Clock() {
    const now = useNow();
    return (
        <div class="clock">
            <div class="clock-time">{format(now, { hour: 'numeric', minute: '2-digit' })}</div>
            <div class="clock-date">{format(now, { weekday: 'long', day: 'numeric', month: 'long' })}</div>
        </div>
    );
}

function dayName(date, index) {
    if (index === 0) return 'Today';
    return format(new Date(date + 'T12:00:00'), { weekday: 'short' });
}

function WeatherCard({ weather, location }) {
    if (!location) {
        return <div class="weather muted">Set a location in Settings to show the weather.</div>;
    }
    const forecast = weather && weather.forecast;
    if (!forecast) {
        const text = weather && weather.error ? 'Weather unavailable: ' + weather.error : 'Loading weather for ' + location + '…';
        return <div class="weather muted">{text}</div>;
    }
    const current = forecast.current;
    const now = Weather.describe(current.code, current.isDay);
    const place = weather.place && weather.place.name ? weather.place.name : location;
    return (
        <div class="weather">
            <div class="weather-now">
                <span class="weather-symbol">{now.symbol}</span>
                <span class="weather-temp">{Weather.degrees(current.temperature)}</span>
                <div class="weather-text">
                    <div>{now.text}</div>
                    <div class="muted">
                        {'Feels like ' + Weather.degrees(current.apparent) + (current.wind === null ? '' : ' · wind ' + Math.round(current.wind) + ' km/h')}
                    </div>
                    <div class="muted">{place + (weather.error ? ' · update failed, showing last forecast' : '')}</div>
                </div>
            </div>
            <div class="forecast">
                {forecast.daily.slice(0, 4).map((day, index) => {
                    const look = Weather.describe(day.code, true);
                    return (
                        <div key={day.date} class="forecast-day">
                            <div class="muted">{dayName(day.date, index)}</div>
                            <div class="forecast-symbol" title={look.text}>{look.symbol}</div>
                            <div>{Weather.degrees(day.max) + ' / ' + Weather.degrees(day.min)}</div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

export function Home({ state }) {
    const shiftTime = useNow(SHIFT_EVERY_MS);
    const shift = SHIFTS[Math.floor(shiftTime.getTime() / SHIFT_EVERY_MS) % SHIFTS.length];
    return (
        <div class="home" style={{ transform: 'translate(' + shift[0] + 'px, ' + shift[1] + 'px)' }}>
            <Clock />
            <WeatherCard weather={state.weather} location={state.settings.location} />
        </div>
    );
}
