import Weather from '../../weather.js';
import ClockText from '../../clock.js';
import Forecast from '../../forecast.js';
import Temperature from '../../temperature.js';
import Moon from '../../moon.js';
import { WeatherIcon } from '../Icon.jsx';
import { useNow } from '../time.js';
import { useKeepInView } from '../useKeepInView.js';

const reading = (value, formatValue) => (typeof value === 'number' ? formatValue(value) : '–');
const percent = value => reading(value, number => Math.round(number) + '%');
// The hour of a place-local "2026-11-26T15:00" in the clock's 12- or 24-hour format.
const hourLabel = (time, timeFormat) => ClockText.hourText(Number(time.slice(11, 13)), timeFormat);

// The hub may be unpaired or have no climate sensors; keep the Inside section in the same place.
function Indoor({ indoor, unit }) {
    if (!indoor || !indoor.count) {
        return (
            <section class="weather__inside" aria-labelledby="inside-title">
                <h3 class="weather__eyebrow" id="inside-title">
                    Inside
                </h3>
                <p class="weather__unavailable">Pair a hub with indoor sensors to see readings.</p>
            </section>
        );
    }
    return (
        <section class="weather__inside" aria-labelledby="inside-title">
            <h3 class="weather__eyebrow" id="inside-title">
                Inside
            </h3>
            <dl class="weather__stats">
                <div>
                    <dt>Temperature</dt>
                    <dd>{Temperature.format(indoor.temperature, unit, 1)}</dd>
                </div>
                <div>
                    <dt>Humidity</dt>
                    <dd>{percent(indoor.humidity)}</dd>
                </div>
                <div>
                    <dt>Air</dt>
                    <dd class={indoor.air ? 'air-' + indoor.air.toLowerCase() : ''}>{indoor.air || '–'}</dd>
                </div>
            </dl>
        </section>
    );
}

function OutdoorStats({ current, hours, unit }) {
    return (
        <dl class="weather__stats weather__outdoor">
            <div>
                <dt>Wind</dt>
                <dd>{Weather.wind(current.wind, unit)}</dd>
            </div>
            <div>
                <dt>Humidity</dt>
                <dd>{percent(current.humidity)}</dd>
            </div>
            <div>
                <dt>Rain chance</dt>
                <dd>{percent(hours[0] && hours[0].precipitationProbability)}</dd>
            </div>
        </dl>
    );
}

// "Feels like -3°C · H 4°C L -1°C" (feels like only when it differs noticeably).
function feelsText(current, today, unit) {
    const feels = Forecast.feelsDifferent(current.temperature, current.apparent)
        ? 'Feels like ' + Weather.degrees(current.apparent, unit) + ' · '
        : '';
    return feels + 'H ' + Weather.degrees(today && today.max, unit) + ' L ' + Weather.degrees(today && today.min, unit);
}

// What the card says instead of the weather when there is none.
function messageText(weather, location) {
    if (!location) return 'Set a location in Settings to show the weather.';
    return weather && weather.error ? 'Weather unavailable: ' + weather.error : 'Loading weather for ' + location + '…';
}

function Hourly({ forecast, hours, latitude, unit, timeFormat }) {
    if (!hours.length) return <p class="weather__unavailable">Hourly forecast unavailable.</p>;
    return (
        <ol class="hourly">
            {hours.map(hour => (
                <li key={hour.time}>
                    <time dateTime={hour.time}>{hourLabel(hour.time, timeFormat)}</time>
                    <WeatherIcon
                        name={Weather.iconName(hour.code, hour.isDay)}
                        moon={Moon.forTime(forecast, hour.time, latitude)}
                    />
                    <span class="hourly__temp">{Weather.degrees(hour.temperature, unit)}</span>
                </li>
            ))}
        </ol>
    );
}

// Home's weather: place, now, outdoor readings, the next hours and the indoor summary.
// OK (or a click) expands it into the 14-day forecast. idle: Home's minimal view, which hides the
// "Updated" time with the menu (a failed update stays visible: it says the weather is old).
export function WeatherCard({ weather, location, indoor, unit, timeFormat, focused, idle, onClick }) {
    const element = useKeepInView(focused);
    // Redrawn every minute, so the hours that have passed drop out even when no new forecast arrives.
    const now = useNow().getTime();
    const forecast = weather && weather.forecast;
    const place = weather && weather.place;
    const title = place && place.name ? place.name : Weather.splitLocation(location).name;
    const current = forecast && forecast.current;
    const latitude = place && place.latitude;
    const hours = forecast ? Weather.upcomingHours(forecast, now) : [];
    const today = forecast && Weather.daysFrom(forecast, now)[0];
    const fetched = weather && weather.fetchedAt ? new Date(weather.fetchedAt) : null;
    // A failed refresh keeps the last forecast on screen; say so, and how old it is.
    const stale = !!(current && weather.error);
    return (
        <section
            ref={element}
            class={'weather' + (focused ? ' focused' : '')}
            role="button"
            aria-labelledby="weather-title"
            onClick={onClick}
        >
            <div class="weather__head">
                <h2 class="section-title" id="weather-title">
                    {title || 'Weather'}
                </h2>
                {fetched ? (
                    <p
                        class={'weather__updated' + (stale ? ' stale' : ' home-controls' + (idle ? ' is-hidden' : ''))}
                        aria-hidden={idle && !stale ? 'true' : undefined}
                    >
                        {stale ? 'Update failed · from ' : 'Updated '}
                        <time dateTime={fetched.toISOString()}>{ClockText.shortTime(fetched, timeFormat)}</time>
                    </p>
                ) : null}
            </div>
            {current ? (
                <>
                    <div class="weather__now">
                        <WeatherIcon
                            name={Weather.iconName(current.code, current.isDay)}
                            className="weather__icon"
                            moon={Moon.at(now, latitude)}
                        />
                        <div class="weather__summary">
                            <p class="weather__temp">{Weather.degrees(current.temperature, unit)}</p>
                            <p class="weather__cond">{Weather.describe(current.code, current.isDay).text}</p>
                            <p class="weather__feels">{feelsText(current, today, unit)}</p>
                        </div>
                    </div>
                    <OutdoorStats current={current} hours={hours} unit={unit} />
                    <section class="weather__hourly" aria-label="Hourly forecast">
                        <Hourly
                            forecast={forecast}
                            hours={hours}
                            latitude={latitude}
                            unit={unit}
                            timeFormat={timeFormat}
                        />
                    </section>
                </>
            ) : (
                <p class="weather-message">{messageText(weather, location)}</p>
            )}
            <Indoor indoor={indoor} unit={unit} />
        </section>
    );
}
