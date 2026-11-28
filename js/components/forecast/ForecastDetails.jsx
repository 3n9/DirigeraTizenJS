import Weather from '../../weather.js';
import Forecast from '../../forecast.js';
import Advice from '../../advice.js';
import { Icon } from '../Icon.jsx';
import { useNow } from '../time.js';
import { IndoorDetails, IndoorStrip } from './Indoor.jsx';
import { DayPanel } from './DayPanel.jsx';
import { DayList } from './DayList.jsx';

// What shows instead of the days when there are none.
function noDaysText(weather, location) {
    if (!location) return 'Set a location in Settings to see the forecast.';
    return weather && weather.error ? 'Weather unavailable: ' + weather.error : 'Loading forecast…';
}

// The expanded forecast (OK on the weather card): heading and summary, the indoor strip and airing
// advice, the focused day (or every indoor reading), then the 14 days.
// focusedDay: -1 for the indoor strip, otherwise the day's index.
export function ForecastDetails(props) {
    const { weather, location, sensors, trends, unit, timeFormat, focusedDay, onSelectDay, forecastRef, style } = props;
    const clock = useNow();
    const now = clock.getTime();
    const forecast = weather && weather.forecast;
    const place = weather && weather.place;
    const days = forecast ? Weather.daysFrom(forecast, now).slice(0, Weather.FORECAST_DAYS) : [];
    const title = place && place.name ? place.name : Weather.splitLocation(location).name;
    const advice = forecast ? Advice.airing(sensors, Weather.hoursFromNow(forecast, now, 12), unit, timeFormat) : null;
    // Without days (no location or no forecast yet) the indoor strip holds the focus, as in Nav.
    const focused = days.length ? Math.min(focusedDay, days.length - 1) : -1;
    const dayIndex = Math.max(0, focused);
    const showIndoor = focused < 0 && sensors.length > 0;
    return (
        <div class="forecast-expanded" style={style}>
            <div class="forecast-expanded-head">
                <div class="forecast-title">
                    <h1>{title || 'Weather forecast'}</h1>
                    <p class="forecast-credit">Weather data by Open-Meteo.com · CC BY 4.0</p>
                </div>
                {days.length ? <p class="forecast-summary">{Forecast.summary(days, unit)}</p> : null}
            </div>
            <div class="forecast-expanded-body" ref={forecastRef}>
                {sensors.length ? (
                    <IndoorStrip sensors={sensors} unit={unit} focused={focused < 0} onSelect={() => onSelectDay(-1)} />
                ) : null}
                {advice ? (
                    <p class={'airing ' + advice.kind}>
                        <Icon name="window" />
                        {advice.text}
                    </p>
                ) : null}
                {showIndoor ? <IndoorDetails sensors={sensors} trends={trends} unit={unit} /> : null}
                {!showIndoor && days.length ? (
                    <DayPanel
                        forecast={forecast}
                        day={days[dayIndex]}
                        index={dayIndex}
                        now={now}
                        unit={unit}
                        timeFormat={timeFormat}
                        latitude={place && place.latitude}
                        alerts={Forecast.dayAlerts(forecast, days, dayIndex, unit)}
                    />
                ) : null}
                {days.length ? (
                    <DayList
                        forecast={forecast}
                        days={days}
                        current={forecast.current.temperature}
                        unit={unit}
                        focusedDay={focused}
                        onSelect={onSelectDay}
                    />
                ) : (
                    <p class="muted">{noDaysText(weather, location)}</p>
                )}
            </div>
        </div>
    );
}
