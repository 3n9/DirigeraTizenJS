import Weather from '../../weather.js';
import Climate from '../../climate.js';
import Advice from '../../advice.js';
import Forecast from '../../forecast.js';

// Shown only while a reading needs attention (an always-on screen should not carry permanent
// alarms): what is wrong, where, and what to do. At most three lines.
const WARNINGS_SHOWN = 3;

// Indoor warnings plus today's and tomorrow's weather alerts, the worst first. When fresh air
// would help, the action comes from the airing advice ("good time to air out", "air out from
// 4 pm") instead of a plain "ventilate".
function warningsOf(state, now) {
    const settings = state.settings;
    const forecast = state.weather && state.weather.forecast;
    const advice = forecast
        ? Advice.airing(
              Climate.sensorsOf(state.inventory),
              Weather.hoursFromNow(forecast, now, 12),
              settings.temperatureUnit,
              settings.timeFormat
          )
        : null;
    const climate = Climate.warnings(state.inventory).map(item =>
        advice && item.ventilate ? Object.assign({}, item, { text: item.subject + ' · ' + advice.short }) : item
    );
    const all = (forecast ? Forecast.soonAlerts(forecast, now, settings.temperatureUnit) : []).concat(climate);
    return all.filter(item => item.level === 'poor').concat(all.filter(item => item.level !== 'poor'));
}

export function ClimateWarnings({ state }) {
    const list = warningsOf(state, Date.now());
    if (!list.length) return null;
    const more = list.length - WARNINGS_SHOWN;
    return (
        <ul class="climate-warnings">
            {list.slice(0, WARNINGS_SHOWN).map(item => (
                <li key={item.key} class={item.level}>
                    <span class="dot" />
                    {item.text}
                </li>
            ))}
            {more > 0 ? <li class="more">{'+ ' + more + ' more · OK on the weather card for details'}</li> : null}
        </ul>
    );
}
