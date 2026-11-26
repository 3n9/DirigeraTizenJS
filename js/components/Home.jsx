import { useState, useEffect, useRef } from 'preact/hooks';
import Weather from '../weather.js';
import ClockText from '../clock.js';
import { Icon } from './Icon.jsx';

// Small shifts of the whole dashboard every few minutes, so static text does not burn into
// OLED panels or leave retention on LCDs.
const SHIFTS = [[0, 0], [14, 8], [-10, 16], [10, -12], [-16, -6], [6, 12]];
const SHIFT_EVERY_MS = 3 * 60 * 1000;

const locale = () => (typeof navigator !== 'undefined' && navigator.language) || 'en';

function format(date, options) {
    try { return new Intl.DateTimeFormat(locale(), options).format(date); }
    catch (error) { return date.toString(); }
}

// Re-renders just after every minute boundary, or every `everyMs` boundary when given.
function useNow(everyMs) {
    const [now, setNow] = useState(() => new Date());
    useEffect(() => {
        let timer = null;
        const schedule = () => {
            timer = setTimeout(() => { setNow(new Date()); schedule(); }, ClockText.nextTickDelay(Date.now(), everyMs));
        };
        schedule();
        return () => clearTimeout(timer);
    }, [everyMs]);
    return now;
}

function Clock({ timeFormat, showSeconds }) {
    const now = useNow(showSeconds ? 1000 : null);
    const clock = ClockText.display(now, timeFormat, showSeconds);
    return (
        <div class="clock">
            <div class={'clock-time' + (showSeconds ? ' with-seconds' : '')}>
                <span class="clock-digits">{clock.time}</span>
                {clock.period ? <span class="clock-meridiem">{clock.period}</span> : null}
            </div>
            <div class="clock-date">{format(now, { weekday: 'long', day: 'numeric', month: 'long' })}</div>
        </div>
    );
}

function dayName(date) {
    return format(new Date(date + 'T12:00:00'), { weekday: 'short' });
}

function WeatherCard({ weather, location, focused, onClick }) {
    const className = 'weather' + (focused ? ' focused' : '');
    if (!location) {
        return <div class={className + ' muted'} role="button" onClick={onClick}>
            Set a location in Settings to show the weather.
        </div>;
    }
    const forecast = weather && weather.forecast;
    if (!forecast) {
        const text = weather && weather.error ? 'Weather unavailable: ' + weather.error : 'Loading weather for ' + location + '…';
        return <div class={className + ' muted'} role="button" onClick={onClick}>{text}</div>;
    }
    const current = forecast.current;
    const now = Weather.describe(current.code, current.isDay);
    const place = weather.place && weather.place.name ? weather.place.name : location;
    return (
        <div class={className} role="button" onClick={onClick}>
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
                {forecast.daily.slice(1, Weather.COMPACT_DAYS).map(day => {
                    const look = Weather.describe(day.code, true);
                    return (
                        <div key={day.date} class="forecast-day">
                            <div class="muted">{dayName(day.date)}</div>
                            <div class="forecast-symbol" title={look.text}>{look.symbol}</div>
                            <div class="forecast-temps" title="Day / night">
                                {Weather.degrees(day.max) + '/' + Weather.degrees(day.min)}
                            </div>
                        </div>
                    );
                })}
            </div>
            {focused ? <div class="weather-hint">OK for 14-day forecast</div> : null}
        </div>
    );
}

function ForecastDetails({ weather, location, forecastRef, style }) {
    const days = weather && weather.forecast ? weather.forecast.daily.slice(0, Weather.FORECAST_DAYS) : [];
    const place = weather && weather.place && weather.place.name ? weather.place.name : Weather.splitLocation(location).name;
    return (
        <div class="forecast-expanded" style={style}>
            <div class="forecast-expanded-head">
                <h1>{place || 'Weather forecast'}</h1>
            </div>
            {days.length ? (
                <div class="forecast-expanded-grid" ref={forecastRef}>
                    {days.map((day, index) => {
                        const condition = Weather.describe(day.code, true);
                        const amount = day.precipitation === null || day.precipitation === undefined
                            ? '–' : day.precipitation.toFixed(1) + ' mm';
                        const chance = day.precipitationProbability === null || day.precipitationProbability === undefined
                            ? '–' : Math.round(day.precipitationProbability) + '%';
                        return (
                            <div class={'forecast-expanded-day' + (index === 0 ? ' today' : '')} key={day.date}>
                                <div class="forecast-expanded-date">{index === 0 ? 'Today'
                                    : format(new Date(day.date + 'T12:00:00'), { weekday: 'short', day: 'numeric', month: 'short' })}</div>
                                <div class={'forecast-expanded-symbol' + (condition.text.indexOf('Snow') === 0 ? ' snow' : '')}
                                    title={condition.text}>{condition.symbol}</div>
                                <div class="forecast-expanded-condition">{condition.text}</div>
                                <div class="forecast-expanded-temp">{Weather.degrees(day.max)} / {Weather.degrees(day.min)}</div>
                                <div class="forecast-expanded-precip">Precipitation {amount}</div>
                                <div class="forecast-expanded-chance">Peak chance {chance}</div>
                            </div>
                        );
                    })}
                </div>
            ) : <p class="muted">{!location ? 'Set a location in Settings to see the forecast.'
                : weather && weather.error ? 'Weather unavailable: ' + weather.error : 'Loading forecast…'}</p>}
            <p class="forecast-credit">Weather data by Open-Meteo.com</p>
        </div>
    );
}

function Tile({ tile, focused, onClick }) {
    const element = useRef(null);
    useEffect(() => {
        if (focused && element.current && element.current.scrollIntoView) element.current.scrollIntoView({ block: 'nearest' });
    }, [focused]);
    const kind = tile.id === 'scene' ? ' chip' : '';
    const className = 'tile tile-' + tile.id + kind + (tile.on ? ' on' : '') + (tile.disabled ? ' disabled' : '') + (focused ? ' focused' : '');
    if (tile.id === 'scene') {
        return (
            <div ref={element} class={className} role="button" onClick={onClick}>
                <Icon name="scene" className="chip-icon" />
                <span class="tile-title">{tile.title}</span>
            </div>
        );
    }
    return (
        <div ref={element} class={className} role="button" onClick={onClick}>
            <span class="tile-icon"><Icon name={tile.icon} /></span>
            <div class="tile-text">
                <div class="tile-title">{tile.title}</div>
                <div class="tile-detail">{tile.detail}</div>
            </div>
            {tile.level !== null ? <div class="tile-level"><div style={{ width: tile.level + '%' }} /></div> : null}
        </div>
    );
}

// Consecutive tiles of the same section, with the tile's index in the full list.
function sectionsOf(tiles) {
    const sections = [];
    tiles.forEach((tile, index) => {
        const last = sections[sections.length - 1];
        if (last && last.info.key === tile.section.key) last.items.push({ tile, index });
        else sections.push({ info: tile.section, items: [{ tile, index }] });
    });
    return sections;
}

function Devices({ state, tiles, focusedIndex, onClickTile }) {
    if (!state.settings.token) {
        return <div class="devices-empty muted">Pair with your DIRIGERA hub (Dirigera tab) to control lights here.</div>;
    }
    if (!tiles.length) {
        const text = state.deviceSync.error ? 'Hub unavailable: ' + state.deviceSync.error : 'Loading devices…';
        return <div class="devices-empty muted">{text}</div>;
    }
    return (
        <div class="devices">
            {state.deviceSync.error ? <div class="devices-warning">Hub unavailable · showing the last known state</div> : null}
            <div class="device-sections">
                {sectionsOf(tiles).map(section => (
                    <section key={section.info.key} class={'device-section ' + section.info.kind}>
                        <h2 class="section-title">
                            {section.info.title}
                            {section.info.detail ? <span class="section-detail">{section.info.detail}</span> : null}
                        </h2>
                        <div class={section.info.kind === 'scenes' ? 'chips' : 'tiles'}>
                            {section.items.map(item => (
                                <Tile key={item.tile.key} tile={item.tile} focused={item.index === focusedIndex}
                                    onClick={() => onClickTile(item.tile, item.index)} />
                            ))}
                        </div>
                    </section>
                ))}
            </div>
        </div>
    );
}

export function Home({ state, tiles, focusedIndex, weatherFocused, expanded, forecastRef, onClickWeather, onClickTile }) {
    const shiftTime = useNow(SHIFT_EVERY_MS);
    const shift = SHIFTS[Math.floor(shiftTime.getTime() / SHIFT_EVERY_MS) % SHIFTS.length];
    const style = { transform: 'translate(' + shift[0] + 'px, ' + shift[1] + 'px)' };
    // The expanded forecast can stay open for hours too, so it shifts the same way.
    if (expanded) return <ForecastDetails weather={state.weather} location={state.settings.location}
        forecastRef={forecastRef} style={style} />;
    return (
        <div class="home" style={style}>
            <div class="home-info">
                <Clock timeFormat={state.settings.timeFormat} showSeconds={state.settings.showSeconds} />
                <WeatherCard weather={state.weather} location={state.settings.location} focused={weatherFocused}
                    onClick={onClickWeather} />
            </div>
            <Devices state={state} tiles={tiles} focusedIndex={focusedIndex} onClickTile={onClickTile} />
        </div>
    );
}
