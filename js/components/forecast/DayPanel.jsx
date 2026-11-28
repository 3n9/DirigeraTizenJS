import Weather from '../../weather.js';
import Forecast from '../../forecast.js';
import Temperature from '../../temperature.js';
import Moon from '../../moon.js';
import { Icon, WeatherIcon } from '../Icon.jsx';
import { DayChart } from './DayChart.jsx';
import { rainText } from './DayList.jsx';
import { longDay, placeClock } from './dates.js';

const capitalize = text => text.charAt(0).toUpperCase() + text.slice(1);

// Today: "H 4° · L -1°", and "· feels like -3°" when that differs noticeably.
function todaySub(day, current, unit) {
    const range = 'H ' + Temperature.short(day.max, unit) + ' · L ' + Temperature.short(day.min, unit);
    if (!Forecast.feelsDifferent(current.temperature, current.apparent)) return range;
    return range + ' · feels like ' + Temperature.short(current.apparent, unit);
}

// "5 m/s SW · gusts 9 m/s"
function windText(day, unit) {
    const direction = typeof day.windDirection === 'number' ? ' ' + Forecast.compass(day.windDirection) : '';
    const gusts = typeof day.gustMax === 'number' ? ' · gusts ' + Weather.wind(day.gustMax, unit) : '';
    return Weather.wind(day.windMax, unit) + direction + gusts;
}

// Today charts the next day from the hour in progress (so the chart can mark now), or from the
// next hour when the forecast has no time zone offset.
function todayHours(forecast, now) {
    const hours = Weather.hoursFromNow(forecast, now, 24);
    return hours.length ? hours : Weather.upcomingHours(forecast, now, 24);
}

// Rain, moon, wind, sun and daylight for the focused day.
function DayFacts({ day, change, moon, unit, timeFormat }) {
    const rain = Forecast.rain(day);
    // The arrow points where the wind blows to; Open-Meteo gives where it comes from.
    const windTowards = typeof day.windDirection === 'number' ? day.windDirection + 180 : null;
    return (
        <ul class="day-facts">
            <li>
                <Icon name="drop" className="fact-rain" />
                {rain ? rainText(rain, unit) : 'Dry'}
                <span class="fact-moon">
                    <WeatherIcon name="weatherMoon" className="fact-gap" moon={moon} />
                    {moon ? moon.name + ' · ' + Math.round(moon.fraction * 100) + '%' : 'Moon unavailable'}
                </span>
            </li>
            <li>
                {windTowards === null ? (
                    <Icon name="wind" />
                ) : (
                    <span class="wind-arrow" style={{ transform: 'rotate(' + windTowards + 'deg)' }}>
                        <Icon name="arrow" />
                    </span>
                )}
                {windText(day, unit)}
            </li>
            <li>
                <Icon name="sunrise" className="fact-sun" />
                {placeClock(day.sunrise, timeFormat)}
                <Icon name="sunset" className="fact-sun fact-gap" />
                {placeClock(day.sunset, timeFormat)}
            </li>
            <li class="fact-daylight">
                {typeof day.daylight === 'number' ? Forecast.duration(day.daylight) + ' of daylight' : ''}
                {change ? <span class="muted">{change}</span> : null}
            </li>
        </ul>
    );
}

// The focused day: its look and temperatures, the hours as a chart, then rain, wind and sun.
export function DayPanel({ forecast, day, index, now, unit, timeFormat, alerts, latitude }) {
    const today = index === 0;
    const current = forecast.current;
    const hours = today ? todayHours(forecast, now) : Weather.hoursOf(forecast, day.date);
    const code = today ? current.code : day.code;
    const title = today ? 'Today · Now' : longDay(day.date);
    const moon = today ? Moon.at(now, latitude) : Moon.forTime(forecast, day.date + 'T12:00', latitude);
    const temperature = today
        ? Weather.degrees(current.temperature, unit)
        : Temperature.short(day.max, unit) + ' / ' + Temperature.short(day.min, unit);
    const change = Forecast.daylightChange(day, Weather.dayBefore(forecast, day.date), today);
    return (
        <section class="day-panel" aria-label={title}>
            <div class="day-panel-look">
                <h2 class="day-panel-title">{title}</h2>
                <div class="day-panel-now">
                    <WeatherIcon
                        name={Weather.iconName(code, today ? current.isDay : true)}
                        className="day-panel-icon"
                        moon={moon}
                    />
                    <div>
                        <div class="day-panel-temp">{temperature}</div>
                        <div class="day-panel-condition">{Weather.describe(code).text}</div>
                    </div>
                </div>
                <div class="day-panel-sub">{today ? todaySub(day, current, unit) : ''}</div>
                {alerts.length ? (
                    <ul class="day-alerts">
                        {alerts.map(alert => (
                            <li key={alert.key} class={alert.level}>
                                <Icon name="warning" />
                                {capitalize(alert.text)}
                            </li>
                        ))}
                    </ul>
                ) : null}
            </div>
            <DayChart
                hours={hours}
                days={forecast.daily}
                now={today ? now : null}
                utcOffset={forecast.utcOffset}
                moon={moon}
                unit={unit}
                timeFormat={timeFormat}
            />
            <DayFacts day={day} change={change} moon={moon} unit={unit} timeFormat={timeFormat} />
        </section>
    );
}
