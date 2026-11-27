import Weather from '../weather.js';
import Forecast from '../forecast.js';
import Climate from '../climate.js';
import Temperature from '../temperature.js';
import { Icon, WeatherIcon } from './Icon.jsx';
import { useNow } from './time.js';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAYS_PER_COLUMN = 7;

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
                            <span class="indoor-card-name">{sensor.roomName || sensor.name}</span>
                            {sensor.roomName && shared(sensor) ? <span class="indoor-card-room">{sensor.name}</span> : null}
                            {sensor.reachable ? null : <span class="indoor-card-room">Unreachable</span>}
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

// The bar's colour runs from the day's low to its high (blue when cold, amber and red when warm).
const barColour = celsius => 'hsl(' + Forecast.hue(celsius) + ', 70%, var(--wx-bar-l))';

function DayRow({ day, index, range, current, unit }) {
    const span = Forecast.bar(day, range);
    const rain = Forecast.rain(day);
    const weekend = Forecast.isWeekend(day.date);
    const label = index === 0 ? 'Today' : WEEKDAYS[Forecast.weekday(day.date)] + ' ' + Number(day.date.slice(8, 10));
    const condition = Weather.describe(day.code).text;
    return (
        <div class={'day-row' + (weekend ? ' weekend' : '') + (index === 0 ? ' today' : '')} data-index={index}
            aria-label={label + ': ' + condition}>
            <span class="day-date">{label}</span>
            <WeatherIcon name={Weather.iconName(day.code, true)} className="day-icon" />
            <span class="day-low">{Temperature.short(day.min, unit)}</span>
            <span class="day-track">
                {span ? <span class="day-bar" style={{ left: span.left + '%', width: span.width + '%',
                    background: 'linear-gradient(90deg, ' + barColour(day.min) + ', ' + barColour(day.max) + ')' }} /> : null}
                {index === 0 && typeof current === 'number' && range
                    ? <span class="day-now" style={{ left: Forecast.position(current, range) + '%' }} /> : null}
            </span>
            <span class="day-high">{Temperature.short(day.max, unit)}</span>
            <span class="day-rain">{rain ? [
                <Icon key="icon" name="drop" />,
                rain.chance + '%' + (rain.amount === null ? '' : ' · ' + Forecast.amount(rain.amount, unit))
            ] : null}</span>
        </div>
    );
}

// One column of days. Neighbouring weekend days share a shaded band labelled "Weekend".
function DayColumn({ title, days, first, range, current, unit }) {
    const groups = [];
    days.forEach((day, offset) => {
        const weekend = Forecast.isWeekend(day.date);
        const last = groups[groups.length - 1];
        if (last && last.weekend === weekend) last.days.push({ day, index: first + offset });
        else groups.push({ weekend, days: [{ day, index: first + offset }] });
    });
    return (
        <section class="day-column" aria-label={title}>
            <h2 class="caption">{title}<span class="caption-unit">{unit === 'F' ? '°F' : '°C'}</span></h2>
            {groups.map(group => {
                const rows = group.days.map(item => <DayRow key={item.day.date} day={item.day} index={item.index}
                    range={range} current={current} unit={unit} />);
                return group.weekend
                    ? <div key={group.days[0].day.date} class="weekend-band"><span class="weekend-label">Weekend</span>{rows}</div>
                    : rows;
            })}
        </section>
    );
}

// The 14 days as two columns of rows, all on one temperature scale.
function DayList({ days, current, unit }) {
    const range = Forecast.scale(days, current);
    const columns = [days.slice(0, DAYS_PER_COLUMN), days.slice(DAYS_PER_COLUMN, DAYS_PER_COLUMN * 2)];
    return (
        <div class="day-list">
            <DayColumn title="Next 7 days" days={columns[0]} first={0} range={range} current={current} unit={unit} />
            {columns[1].length ? <DayColumn title="The week after" days={columns[1]} first={DAYS_PER_COLUMN}
                range={range} current={current} unit={unit} /> : null}
        </div>
    );
}

export function ForecastDetails({ weather, location, sensors, trends, unit, forecastRef, style }) {
    const clock = useNow();
    const forecast = weather && weather.forecast;
    const days = forecast ? Weather.daysFrom(forecast, clock.getTime()).slice(0, Weather.FORECAST_DAYS) : [];
    const place = weather && weather.place && weather.place.name ? weather.place.name : Weather.splitLocation(location).name;
    return (
        <div class="forecast-expanded" style={style}>
            <div class="forecast-expanded-head">
                <h1>{place || 'Weather forecast'}</h1>
                {days.length ? <p class="forecast-summary">{Forecast.summary(days, unit)}</p> : null}
            </div>
            <div class="forecast-expanded-body" ref={forecastRef}>
                <IndoorDetails sensors={sensors} trends={trends} unit={unit} />
                {days.length ? <DayList days={days} current={forecast.current.temperature} unit={unit} />
                    : <p class="muted">{!location ? 'Set a location in Settings to see the forecast.'
                        : weather && weather.error ? 'Weather unavailable: ' + weather.error : 'Loading forecast…'}</p>}
                <p class="forecast-credit">Weather data by Open-Meteo.com</p>
            </div>
        </div>
    );
}
