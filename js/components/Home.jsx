import { useState, useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import Weather from '../weather.js';
import ClockText from '../clock.js';
import { Icon } from './Icon.jsx';
import Climate from '../climate.js';
import Temperature from '../temperature.js';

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

const reading = (value, formatValue) => typeof value === 'number' ? formatValue(value) : '–';
const percent = value => reading(value, number => Math.round(number) + '%');
// The hour of a place-local "2026-11-26T15:00" in the clock's 12- or 24-hour format.
const hourLabel = (time, timeFormat) => ClockText.hourText(Number(time.slice(11, 13)), timeFormat);

// The hub may be unpaired or have no climate sensors; keep the Inside section in the same place.
function Indoor({ indoor, unit }) {
    return (
        <section class="weather__inside" aria-labelledby="inside-title">
            <h3 class="weather__eyebrow" id="inside-title">Inside</h3>
            {indoor && indoor.count ? (
                <dl class="weather__stats">
                    <div><dt>Temperature</dt><dd>{Temperature.format(indoor.temperature, unit, 1)}</dd></div>
                    <div><dt>Humidity</dt><dd>{percent(indoor.humidity)}</dd></div>
                    <div><dt>Air</dt><dd class={indoor.air ? 'air-' + indoor.air.toLowerCase() : ''}>{indoor.air || '–'}</dd></div>
                </dl>
            ) : <p class="weather__unavailable">Pair a hub with indoor sensors to see readings.</p>}
        </section>
    );
}

function OutdoorStats({ current, hours, unit }) {
    return (
        <dl class="weather__stats weather__outdoor">
            <div><dt>Wind</dt><dd>{Weather.wind(current.wind, unit)}</dd></div>
            <div><dt>Humidity</dt><dd>{percent(current.humidity)}</dd></div>
            <div><dt>Rain chance</dt><dd>{percent(hours[0] && hours[0].precipitationProbability)}</dd></div>
        </dl>
    );
}

function WeatherCard({ weather, location, indoor, unit, timeFormat, focused, onClick }) {
    const element = useRef(null);
    useEffect(() => {
        if (focused && element.current && element.current.scrollIntoView) element.current.scrollIntoView({ block: 'nearest' });
    }, [focused]);
    // Redrawn every minute, so the hours that have passed drop out even when no new forecast arrives.
    const clock = useNow();
    const className = 'weather' + (focused ? ' focused' : '');
    const forecast = weather && weather.forecast;
    const place = weather && weather.place && weather.place.name ? weather.place.name : Weather.splitLocation(location).name;
    const current = forecast && forecast.current;
    const now = current && Weather.describe(current.code, current.isDay);
    const hours = forecast ? Weather.upcomingHours(forecast, clock.getTime()) : [];
    const today = forecast && Weather.daysFrom(forecast, clock.getTime())[0];
    const fetched = weather && weather.fetchedAt ? new Date(weather.fetchedAt) : null;
    const fetchedText = fetched ? ClockText.shortTime(fetched, timeFormat) : '';
    // A failed refresh keeps the last forecast on screen; say so, and how old it is.
    const stale = !!(current && weather.error);
    return (
        <section ref={element} class={className} role="button" aria-labelledby="weather-title" onClick={onClick}>
            <div class="weather__head">
                <h2 class="section-title" id="weather-title">{place || 'Weather'}</h2>
                {fetchedText ? <p class={'weather__updated' + (stale ? ' stale' : '')}>
                    {stale ? 'Update failed · from ' : 'Updated '}<time dateTime={fetched.toISOString()}>{fetchedText}</time>
                </p> : null}
            </div>
            {current ? <>
                <div class="weather__now">
                    <Icon name={Weather.iconName(current.code, current.isDay)} className="weather__icon" />
                    <div class="weather__summary">
                        <p class="weather__temp">{Weather.degrees(current.temperature, unit)}</p>
                        <p class="weather__cond">{now.text}</p>
                        <p class="weather__feels">Feels like {Weather.degrees(current.apparent, unit)} · H {Weather.degrees(today && today.max, unit)} L {Weather.degrees(today && today.min, unit)}</p>
                    </div>
                </div>
                <OutdoorStats current={current} hours={hours} unit={unit} />
                <section class="weather__hourly" aria-label="Hourly forecast">
                    {hours.length ? <ol class="hourly">
                        {hours.map(hour => <li key={hour.time}>
                            <time dateTime={hour.time}>{hourLabel(hour.time, timeFormat)}</time>
                            <Icon name={Weather.iconName(hour.code, hour.isDay)} />
                            <span class="hourly__temp">{Weather.degrees(hour.temperature, unit)}</span>
                        </li>)}
                    </ol> : <p class="weather__unavailable">Hourly forecast unavailable.</p>}
                </section>
            </> : <p class="weather-message">{!location ? 'Set a location in Settings to show the weather.'
                : weather && weather.error ? 'Weather unavailable: ' + weather.error : 'Loading weather for ' + location + '…'}</p>}
            <Indoor indoor={indoor} unit={unit} />
        </section>
    );
}

// Indoor readings in the expanded forecast: every reading of every sensor, one card each.
function IndoorDetails({ sensors, trends, unit }) {
    if (!sensors.length) return null;
    // Cards are named by room; the sensor's own name only tells two sensors in one room apart.
    const shared = sensor => sensors.filter(other => other.roomName === sensor.roomName).length > 1;
    return (
        <section class="indoor-details">
            <h2 class="section-title">Indoors</h2>
            <div class="indoor-cards">
                {sensors.map(sensor => (
                    <div key={sensor.id} class={'indoor-card' + (sensor.reachable ? '' : ' dim')}>
                        <div class="indoor-card-head">
                            <span class="tile-icon"><Icon name="sensor" /></span>
                            <div>
                                <div class="indoor-card-name">{sensor.roomName || sensor.name}</div>
                                {sensor.roomName && shared(sensor) ? <div class="indoor-card-room">{sensor.name}</div> : null}
                                {sensor.reachable ? null : <div class="indoor-card-room">Unreachable</div>}
                            </div>
                        </div>
                        <dl class="indoor-rows">
                            {Climate.details(sensor, trends[sensor.id] && trends[sensor.id].trend, unit).map(row => [
                                <dt key={row.label + '-label'}>{row.label}</dt>,
                                <dd key={row.label + '-value'}>{row.value}{row.note ? <span class="indoor-note">{row.note}</span> : null}</dd>
                            ])}
                        </dl>
                    </div>
                ))}
            </div>
        </section>
    );
}

function ForecastDetails({ weather, location, sensors, trends, unit, forecastRef, style }) {
    const clock = useNow();
    const days = weather && weather.forecast ? Weather.daysFrom(weather.forecast, clock.getTime()).slice(0, Weather.FORECAST_DAYS) : [];
    const place = weather && weather.place && weather.place.name ? weather.place.name : Weather.splitLocation(location).name;
    return (
        <div class="forecast-expanded" style={style}>
            <div class="forecast-expanded-head">
                <h1>{place || 'Weather forecast'}</h1>
            </div>
            <div class="forecast-expanded-body" ref={forecastRef}>
            <IndoorDetails sensors={sensors} trends={trends} unit={unit} />
            {days.length ? <h2 class="section-title">Forecast</h2> : null}
            {days.length ? (
                <div class="forecast-expanded-grid">
                    {days.map((day, index) => {
                        const weekday = new Date(day.date + 'T12:00:00').getDay();
                        const weekend = weekday === 0 || weekday === 6;
                        const condition = Weather.describe(day.code, true);
                        const amount = day.precipitation === null || day.precipitation === undefined
                            ? '–' : day.precipitation.toFixed(1) + ' mm';
                        const chance = day.precipitationProbability === null || day.precipitationProbability === undefined
                            ? '–' : Math.round(day.precipitationProbability) + '%';
                        return (
                            <div class={'forecast-expanded-day' + (weekend ? ' weekend' : '')} key={day.date}>
                                <div class="forecast-expanded-date">{index === 0 ? 'Today'
                                    : format(new Date(day.date + 'T12:00:00'), { weekday: 'short', day: 'numeric', month: 'short' })}</div>
                                <div class={'forecast-expanded-symbol' + (condition.text.indexOf('Snow') === 0 ? ' snow' : '')}
                                    title={condition.text}>{condition.symbol}</div>
                                <div class="forecast-expanded-condition">{condition.text}</div>
                                <div class="forecast-expanded-temp">{Weather.degrees(day.max, unit)} / {Weather.degrees(day.min, unit)}</div>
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
                {tile.detail ? <div class="tile-detail">{tile.detail}</div> : null}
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

// Shown only while a reading needs attention (an always-on screen should not carry permanent
// alarms): what is wrong, where, and what to do. At most three lines.
const WARNINGS_SHOWN = 3;
function ClimateWarnings({ inventory }) {
    const list = Climate.warnings(inventory);
    if (!list.length) return null;
    const more = list.length - WARNINGS_SHOWN;
    return (
        <ul class="climate-warnings">
            {list.slice(0, WARNINGS_SHOWN).map(item => <li key={item.key} class={item.level}><span class="dot" />{item.text}</li>)}
            {more > 0 ? <li class="more">{'+ ' + more + ' more · OK on the weather card for details'}</li> : null}
        </ul>
    );
}

function Devices({ state, tiles, focusedIndex, onClickTile }) {
    if (!state.settings.token) {
        return <div class="devices-empty muted">Pair with your DIRIGERA hub (Dirigera tab) to control lights here.</div>;
    }
    if (!tiles.length) {
        // Before the inventory arrives: loading (or why it failed). After: a hub with nothing to
        // switch (only sensors, say) still shows its climate warnings.
        if (!state.inventory) {
            const text = state.deviceSync.error ? 'Hub unavailable: ' + state.deviceSync.error : 'Loading devices…';
            return <div class="devices-empty muted">{text}</div>;
        }
        return (
            <div class="devices">
                <ClimateWarnings inventory={state.inventory} />
                <div class="devices-empty muted">No lights, outlets or scenes on the hub yet.</div>
            </div>
        );
    }
    return (
        <div class="devices">
            {state.deviceSync.error ? <div class="devices-warning">Hub unavailable · showing the last known state</div> : null}
            <ClimateWarnings inventory={state.inventory} />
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
    const info = useRef(null);
    const [density, setDensity] = useState('full');
    // Fit against the space left by the actual header/footer and TV font metrics. No flex gap
    // or ResizeObserver dependency: Chrome 63 supports resize events and these measurements.
    const fitInfo = () => {
        const column = info.current;
        if (!column || !column.clientHeight) return;
        const previous = column.getAttribute('data-density');
        let chosen = 'full';
        if (window.innerWidth > 650) {
            const modes = ['full', 'compact', 'tight'];
            const weather = column.querySelector('.weather');
            for (let i = 0; i < modes.length; i++) {
                chosen = modes[i];
                column.setAttribute('data-density', chosen);
                if (weather.getBoundingClientRect().bottom - column.getBoundingClientRect().top + 10 <= column.clientHeight) break;
            }
        }
        column.setAttribute('data-density', previous);
        setDensity(chosen);
    };
    const shiftTime = useNow(SHIFT_EVERY_MS);
    const shift = SHIFTS[Math.floor(shiftTime.getTime() / SHIFT_EVERY_MS) % SHIFTS.length];
    const style = state.settings.screenMovement === false ? {} :
        { transform: 'translate(' + shift[0] + 'px, ' + shift[1] + 'px)' };
    // The expanded forecast can stay open for hours too, so it shifts the same way.
    const sensors = state.settings.token ? Climate.sensorsOf(state.inventory) : [];
    // Measuring forces layout several times, so it runs only when something that changes the
    // column's height changes (not on every focus move), and on window resizes.
    const weather = state.weather;
    const forecast = weather && weather.forecast;
    const fitKey = [expanded, state.settings.timeFormat, state.settings.showSeconds, state.settings.location,
        !!(forecast && forecast.current), !!(weather && weather.error),
        forecast ? Weather.upcomingHours(forecast, shiftTime.getTime()).length : 0,
        sensors.some(sensor => sensor.reachable)].join('|');
    useLayoutEffect(fitInfo, [fitKey]);
    useEffect(() => {
        window.addEventListener('resize', fitInfo);
        return () => window.removeEventListener('resize', fitInfo);
    }, []);
    if (expanded) return <ForecastDetails weather={state.weather} location={state.settings.location}
        sensors={sensors} trends={state.vocTrends || {}} unit={state.settings.temperatureUnit} forecastRef={forecastRef} style={style} />;
    return (
        <div class="home" style={style}>
            <div class="home-info" ref={info} data-density={density}>
                <Clock timeFormat={state.settings.timeFormat} showSeconds={state.settings.showSeconds} />
                <WeatherCard weather={state.weather} location={state.settings.location} indoor={Climate.summary(sensors)}
                    unit={state.settings.temperatureUnit} timeFormat={state.settings.timeFormat} focused={weatherFocused}
                    onClick={onClickWeather} />
            </div>
            <Devices state={state} tiles={tiles} focusedIndex={focusedIndex} onClickTile={onClickTile} />
        </div>
    );
}
