import { useLayoutEffect, useRef } from 'preact/hooks';
import Weather from '../weather.js';
import ClockText from '../clock.js';
import Forecast from '../forecast.js';
import Climate from '../climate.js';
import Advice from '../advice.js';
import Temperature from '../temperature.js';
import Moon from '../moon.js';
import { Icon, WeatherIcon } from './Icon.jsx';
import { useNow } from './time.js';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const LONG_WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS_PER_COLUMN = 7; // Nav.FORECAST_COLUMN

// Indoor readings when the strip is focused: every reading of every sensor, one card each.
const shared = (sensors, sensor) => sensors.filter(other => other.roomName === sensor.roomName).length > 1;

function IndoorDetails({ sensors, trends, unit }) {
    return (
        <section class="indoor-details" aria-label="Indoor readings">
            <div class="indoor-cards">
                {sensors.map(sensor => (
                    <div key={sensor.id} class={'indoor-card' + (sensor.reachable ? '' : ' dim')}>
                        <div class="indoor-card-head">
                            <span class="indoor-card-name">{sensor.roomName || sensor.name}</span>
                            {sensor.roomName && shared(sensors, sensor) ? <span class="indoor-card-room">{sensor.name}</span> : null}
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

// Inside, in one line: each sensor's room with its readings as icons, coloured only when a
// reading needs attention. Focus it (Up from the first days) for every reading.
function IndoorStrip({ sensors, unit, focused, onSelect }) {
    const element = useRef(null);
    useLayoutEffect(() => {
        if (focused && element.current && element.current.scrollIntoView) element.current.scrollIntoView({ block: 'nearest' });
    }, [focused]);
    return (
        <section ref={element} class={'indoor-strip' + (focused ? ' focused' : '')} role="button" aria-label="Inside" onClick={onSelect}>
            <h2 class="caption">Inside</h2>
            <div class="indoor-rooms">
                {sensors.map(sensor => (
                    <span key={sensor.id} class={'indoor-room' + (sensor.reachable ? '' : ' dim')}>
                        <span class="indoor-room-name">{sensor.roomName || sensor.name}
                            {sensor.roomName && shared(sensors, sensor) ? ' · ' + sensor.name : ''}</span>
                        {Climate.chips(sensor, unit).map(chip => (
                            <span key={chip.key} class={'indoor-chip' + (chip.level ? ' ' + chip.level : '')}>
                                <Icon name={chip.icon} />{chip.text}
                            </span>
                        ))}
                    </span>
                ))}
            </div>
        </section>
    );
}

// The bar's colour runs from the day's low to its high (blue when cold, amber and red when warm).
const barColour = celsius => 'hsl(' + Forecast.hue(celsius) + ', 70%, var(--wx-bar-l))';

function DayRow({ day, index, range, current, unit, alerts, focused, onSelect }) {
    const element = useRef(null);
    useLayoutEffect(() => {
        if (focused && element.current && element.current.scrollIntoView) element.current.scrollIntoView({ block: 'nearest' });
    }, [focused]);
    const span = Forecast.bar(day, range);
    const rain = Forecast.rain(day);
    const weekend = Forecast.isWeekend(day.date);
    const label = index === 0 ? 'Today' : WEEKDAYS[Forecast.weekday(day.date)] + ' ' + Number(day.date.slice(8, 10));
    const condition = Weather.describe(day.code).text;
    return (
        <div ref={element} class={'day-row' + (weekend ? ' weekend' : '') + (index === 0 ? ' today' : '') + (focused ? ' focused' : '')}
            data-index={index} role="button" aria-label={label + ': ' + condition} onClick={() => onSelect(index)}>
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
            <span class="day-alert">{alerts.length ? <Icon name="warning" className={alerts[0].level} /> : null}</span>
        </div>
    );
}

// One column of days. Neighbouring weekend days share a shaded band.
function DayColumn({ title, days, first, range, current, unit, alertsOf, focusedDay, onSelect }) {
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
                    range={range} current={current} unit={unit} alerts={alertsOf(item.index)} focused={item.index === focusedDay} onSelect={onSelect} />);
                return group.weekend
                    ? <div key={group.days[0].day.date} class="weekend-band">{rows}</div>
                    : rows;
            })}
        </section>
    );
}

// A place-local "2026-11-26T08:21" as the clock shows times ("8:21 am" or "08:21").
const placeClock = (time, timeFormat) => (time
    ? ClockText.shortTime(new Date(2000, 0, 1, Number(time.slice(11, 13)), Number(time.slice(14, 16))), timeFormat) : '–');

// The hours of the focused day as a chart: temperature line, rain-chance bars, night bands, and
// labels for the warmest and coldest hour and every third hour.
function DayChart({ hours, unit, timeFormat }) {
    const drawn = Forecast.chart(hours);
    if (!drawn) return <div class="day-chart empty"><p class="muted">No hourly forecast for this day.</p></div>;
    const line = drawn.points.map(point => point.x.toFixed(2) + ',' + point.y.toFixed(2)).join(' ');
    const marks = drawn.warmest.x === drawn.coldest.x ? [drawn.warmest] : [drawn.warmest, drawn.coldest];
    return (
        <div class="day-chart" aria-hidden="true">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none">
                {drawn.nights.map(night => <rect key={night.x} class="chart-night" x={night.x} y="0" width={night.width} height="100" />)}
                {drawn.bars.map(bar => (bar.height ? <rect key={bar.x} class="chart-rain" x={bar.x - drawn.step * 0.3}
                    y={100 - bar.height} width={drawn.step * 0.6} height={bar.height} /> : null))}
                <polyline class="chart-line" points={line} />
            </svg>
            {marks.map(mark => <span key={mark.x} class="chart-temp" style={{ left: mark.x + '%', top: mark.y + '%' }}>
                {Temperature.short(mark.value, unit)}</span>)}
            {drawn.labels.map(label => <span key={label.x} class="chart-hour" style={{ left: label.x + '%' }}>
                {ClockText.hourText(label.hour, timeFormat)}</span>)}
        </div>
    );
}

// The focused day: its look and temperatures, the hours as a chart, then rain, wind and sun.
function DayPanel({ forecast, day, index, now, unit, timeFormat, alerts, latitude }) {
    const today = index === 0;
    const hours = today ? Weather.upcomingHours(forecast, now, 24) : Weather.hoursOf(forecast, day.date);
    const current = forecast.current;
    const condition = Weather.describe(today ? current.code : day.code).text;
    const title = today ? 'Today · Now' : LONG_WEEKDAYS[Forecast.weekday(day.date)] + ', ' + Number(day.date.slice(8, 10)) + ' ' +
        MONTHS[Number(day.date.slice(5, 7)) - 1];
    const moon = today ? Moon.at(now, latitude) : Moon.forTime(forecast, day.date + 'T12:00', latitude);
    const rain = Forecast.rain(day);
    const change = Forecast.daylightChange(day, Weather.dayBefore(forecast, day.date), today);
    const windTowards = typeof day.windDirection === 'number' ? day.windDirection + 180 : null;
    return (
        <section class="day-panel" aria-label={title}>
            <div class="day-panel-look">
                <h2 class="day-panel-title">{title}</h2>
                <div class="day-panel-now">
                    <WeatherIcon name={Weather.iconName(today ? current.code : day.code, today ? current.isDay : true)} className="day-panel-icon" moon={moon} />
                    <div>
                        <div class="day-panel-temp">{today ? Weather.degrees(current.temperature, unit)
                            : Temperature.short(day.max, unit) + ' / ' + Temperature.short(day.min, unit)}</div>
                        <div class="day-panel-condition">{condition}</div>
                    </div>
                </div>
                <div class="day-panel-sub">
                    {today ? 'H ' + Temperature.short(day.max, unit) + ' · L ' + Temperature.short(day.min, unit) +
                        (Forecast.feelsDifferent(current.temperature, current.apparent)
                            ? ' · feels like ' + Temperature.short(current.apparent, unit) : '') : ''}
                </div>
                {alerts.length ? <ul class="day-alerts">{alerts.map(alert => <li key={alert.key} class={alert.level}>
                    <Icon name="warning" />{alert.text.charAt(0).toUpperCase() + alert.text.slice(1)}</li>)}</ul> : null}
            </div>
            <DayChart hours={hours} unit={unit} timeFormat={timeFormat} />
            <ul class="day-facts">
                <li><Icon name="drop" className="fact-rain" />{rain
                    ? rain.chance + '%' + (rain.amount === null ? '' : ' · ' + Forecast.amount(rain.amount, unit)) : 'Dry'}
                    <span class="fact-moon"><WeatherIcon name="weatherMoon" className="fact-gap" moon={moon} />
                        {moon ? moon.name + ' · ' + Math.round(moon.fraction * 100) + '%' : 'Moon unavailable'}</span></li>
                <li>
                    {windTowards === null ? <Icon name="wind" /> : <span class="wind-arrow" style={{ transform: 'rotate(' + windTowards + 'deg)' }}>
                        <Icon name="arrow" /></span>}
                    {Weather.wind(day.windMax, unit) + (typeof day.windDirection === 'number' ? ' ' + Forecast.compass(day.windDirection) : '') +
                        (typeof day.gustMax === 'number' ? ' · gusts ' + Weather.wind(day.gustMax, unit) : '')}
                </li>
                <li><Icon name="sunrise" className="fact-sun" />{placeClock(day.sunrise, timeFormat)}
                    <Icon name="sunset" className="fact-sun fact-gap" />{placeClock(day.sunset, timeFormat)}</li>
                <li class="fact-daylight">{typeof day.daylight === 'number' ? Forecast.duration(day.daylight) + ' of daylight' : ''}
                    {change ? <span class="muted">{change}</span> : null}</li>
            </ul>
        </section>
    );
}

// The 14 days as two columns of rows, all on one temperature scale.
function DayList({ forecast, days, current, unit, focusedDay, onSelect }) {
    const range = Forecast.scale(days, current);
    const alertsOf = index => Forecast.dayAlerts(forecast, days, index, unit);
    const columns = [days.slice(0, DAYS_PER_COLUMN), days.slice(DAYS_PER_COLUMN, DAYS_PER_COLUMN * 2)];
    return (
        <div class="day-list">
            <DayColumn title="Next 7 days" days={columns[0]} first={0} range={range} current={current} unit={unit}
                alertsOf={alertsOf} focusedDay={focusedDay} onSelect={onSelect} />
            {columns[1].length ? <DayColumn title="The week after" days={columns[1]} first={DAYS_PER_COLUMN}
                range={range} current={current} unit={unit} alertsOf={alertsOf} focusedDay={focusedDay} onSelect={onSelect} /> : null}
        </div>
    );
}

export function ForecastDetails({ weather, location, sensors, trends, unit, timeFormat, focusedDay, onSelectDay, forecastRef, style }) {
    const clock = useNow();
    const forecast = weather && weather.forecast;
    const days = forecast ? Weather.daysFrom(forecast, clock.getTime()).slice(0, Weather.FORECAST_DAYS) : [];
    const place = weather && weather.place && weather.place.name ? weather.place.name : Weather.splitLocation(location).name;
    const advice = forecast ? Advice.airing(sensors, Weather.hoursFromNow(forecast, clock.getTime(), 12), unit, timeFormat) : null;
    // Without days (no location or no forecast yet) the indoor strip holds the focus, as in Nav.
    focusedDay = days.length ? Math.min(focusedDay, days.length - 1) : -1;
    return (
        <div class="forecast-expanded" style={style}>
            <div class="forecast-expanded-head">
                <div class="forecast-title"><h1>{place || 'Weather forecast'}</h1><p class="forecast-credit">Weather data by Open-Meteo.com</p></div>
                {days.length ? <p class="forecast-summary">{Forecast.summary(days, unit)}</p> : null}
            </div>
            <div class="forecast-expanded-body" ref={forecastRef}>
                {sensors.length ? <IndoorStrip sensors={sensors} unit={unit} focused={focusedDay < 0} onSelect={() => onSelectDay(-1)} /> : null}
                {advice ? <p class={'airing ' + advice.kind}><Icon name="window" />{advice.text}</p> : null}
                {focusedDay < 0 && sensors.length ? <IndoorDetails sensors={sensors} trends={trends} unit={unit} />
                    : days.length ? <DayPanel forecast={forecast} day={days[Math.max(0, focusedDay)]} index={Math.max(0, focusedDay)}
                        now={clock.getTime()} unit={unit} timeFormat={timeFormat} latitude={weather && weather.place && weather.place.latitude}
                        alerts={Forecast.dayAlerts(forecast, days, Math.max(0, focusedDay), unit)} /> : null}
                {days.length ? <DayList forecast={forecast} days={days} current={forecast.current.temperature} unit={unit}
                    focusedDay={focusedDay} onSelect={onSelectDay} />
                    : <p class="muted">{!location ? 'Set a location in Settings to see the forecast.'
                        : weather && weather.error ? 'Weather unavailable: ' + weather.error : 'Loading forecast…'}</p>}
            </div>
        </div>
    );
}
