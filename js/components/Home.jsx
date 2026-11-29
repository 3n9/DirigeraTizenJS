import { useRef } from 'preact/hooks';
import { useNow } from './time.js';
import { ForecastDetails } from './forecast/ForecastDetails.jsx';
import { Clock } from './home/Clock.jsx';
import { WeatherCard } from './home/WeatherCard.jsx';
import { Devices } from './home/Devices.jsx';
import { useDensityFit } from './home/useDensityFit.js';
import Weather from '../weather.js';
import Climate from '../climate.js';

// Small shifts of the whole dashboard every few minutes, so static text does not burn into
// OLED panels or leave retention on LCDs.
// css/style.css pads .home and .forecast-expanded by more than the largest shift, or the edges clip.
export const SHIFTS = [
    [0, 0],
    [14, 8],
    [-10, 16],
    [10, -12],
    [-16, -6],
    [6, 12]
];
const SHIFT_EVERY_MS = 3 * 60 * 1000;

const noop = () => {};

// What changes the height of the clock-and-weather column (the density fit runs again on change).
function fitKeyOf(state, expanded, sensors, now) {
    const settings = state.settings;
    const weather = state.weather;
    const forecast = weather && weather.forecast;
    return [
        expanded,
        settings.timeFormat,
        settings.showSeconds,
        settings.location,
        !!(forecast && forecast.current),
        !!(weather && weather.error),
        forecast ? Weather.upcomingHours(forecast, now).length : 0,
        sensors.some(sensor => sensor.reachable)
    ].join('|');
}

// Home: the clock and weather on the left, devices on the right; or, expanded, the forecast.
export function Home(props) {
    const {
        state,
        idle,
        tiles,
        focusedIndex,
        weatherFocused,
        expanded,
        forecastRef,
        forecastIndex,
        onClickWeather,
        onClickTile,
        onSelectDay
    } = props;
    const settings = state.settings;
    const info = useRef(null);
    const shiftTime = useNow(SHIFT_EVERY_MS);
    const shift = SHIFTS[Math.floor(shiftTime.getTime() / SHIFT_EVERY_MS) % SHIFTS.length];
    // The expanded forecast can stay open for hours too, so it shifts the same way.
    const style =
        settings.screenMovement === false ? {} : { transform: 'translate(' + shift[0] + 'px, ' + shift[1] + 'px)' };
    const sensors = settings.token ? Climate.sensorsOf(state.inventory) : [];
    const density = useDensityFit(info, fitKeyOf(state, expanded, sensors, shiftTime.getTime()));
    if (expanded) {
        return (
            <ForecastDetails
                weather={state.weather}
                location={settings.location}
                sensors={sensors}
                trends={state.vocTrends || {}}
                unit={settings.temperatureUnit}
                timeFormat={settings.timeFormat}
                focusedDay={forecastIndex || 0}
                onSelectDay={onSelectDay || noop}
                forecastRef={forecastRef}
                style={style}
            />
        );
    }
    return (
        <div class="home" style={style}>
            <div class="home-info" ref={info} data-density={density}>
                <Clock timeFormat={settings.timeFormat} showSeconds={settings.showSeconds} />
                <WeatherCard
                    weather={state.weather}
                    location={settings.location}
                    indoor={Climate.summary(sensors)}
                    unit={settings.temperatureUnit}
                    timeFormat={settings.timeFormat}
                    focused={weatherFocused && !idle}
                    idle={idle}
                    onClick={onClickWeather}
                />
            </div>
            <div
                class={'home-devices home-controls' + (idle ? ' is-hidden' : '')}
                aria-hidden={idle ? 'true' : undefined}
            >
                <Devices state={state} tiles={tiles} focusedIndex={focusedIndex} onClickTile={onClickTile} />
            </div>
        </div>
    );
}
