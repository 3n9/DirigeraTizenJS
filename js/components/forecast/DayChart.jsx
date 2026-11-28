import ClockText from '../../clock.js';
import { Icon, WeatherIcon } from '../Icon.jsx';
import { placeClock } from './dates.js';
import Forecast from '../../forecast.js';
import Temperature from '../../temperature.js';

// The temperature gradient, hot to cold (30 °C to -10 °C, every 10°); colours in css/style.css.
const HEAT_STOPS = ['hot', 'warm', 'mild', 'freezing', 'cold'];

// A mark on the time axis: now, or a sunrise or sunset with its time.
function AxisMark({ mark, timeFormat }) {
    const style = { left: mark.x + '%' };
    if (mark.kind === 'now')
        return (
            <span class="chart-mark chart-now-label" style={style}>
                Now
            </span>
        );
    return (
        <span class="chart-mark chart-sun" style={style}>
            <Icon name={mark.kind} />
            {placeClock(mark.time, timeFormat)}
        </span>
    );
}

// The hours of the focused day as a chart: temperature line, rain-chance bars, a soft tint for
// daylight, a line at now (today), and labels for the warmest and coldest hour, sunrise and
// sunset, and every third hour.
// moon: the day's moon phase, for night icons.
export function DayChart({ hours, days, now, utcOffset, moon, unit, timeFormat }) {
    const drawn = Forecast.chart(hours, { days, now, utcOffset });
    const nowMark = drawn && drawn.marks.filter(mark => mark.kind === 'now')[0];
    if (!drawn)
        return (
            <div class="day-chart empty">
                <p class="muted">No hourly forecast for this day.</p>
            </div>
        );
    const line = drawn.points.map(point => point.x.toFixed(2) + ',' + point.y.toFixed(2)).join(' ');
    const first = drawn.points[0];
    const last = drawn.points[drawn.points.length - 1];
    // The same line closed along the bottom, filled faintly so it reads from across the room.
    const area = line + ' ' + last.x.toFixed(2) + ',100 ' + first.x.toFixed(2) + ',100';
    const marks = drawn.warmest.x === drawn.coldest.x ? [drawn.warmest] : [drawn.warmest, drawn.coldest];
    const barWidth = drawn.step * 0.6;
    return (
        <div class="day-chart" aria-hidden="true">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none">
                <defs>
                    <linearGradient
                        id="chart-heat"
                        gradientUnits="userSpaceOnUse"
                        x1="0"
                        x2="0"
                        y1={drawn.heat.top}
                        y2={drawn.heat.bottom}
                    >
                        {HEAT_STOPS.map((name, index) => (
                            <stop key={name} class={'heat-' + name} offset={index / (HEAT_STOPS.length - 1)} />
                        ))}
                    </linearGradient>
                    {drawn.daylight.map((band, index) => (
                        <linearGradient key={index} id={'chart-day-' + index}>
                            {band.stops.map(stop => (
                                <stop
                                    key={stop.offset}
                                    class="chart-day-stop"
                                    offset={stop.offset}
                                    stop-opacity={stop.opacity}
                                />
                            ))}
                        </linearGradient>
                    ))}
                </defs>
                {drawn.daylight.map((band, index) => (
                    <rect
                        key={index}
                        class="chart-day"
                        x={band.x}
                        y="0"
                        width={band.width}
                        height="100"
                        fill={'url(#chart-day-' + index + ')'}
                    />
                ))}
                <polygon class="chart-area" points={area} />
                {drawn.bars.map(bar =>
                    bar.height ? (
                        <rect
                            key={bar.x}
                            class="chart-rain"
                            x={bar.x - barWidth / 2}
                            y={100 - bar.height}
                            width={barWidth}
                            height={bar.height}
                            style={{ opacity: bar.strength }}
                        />
                    ) : null
                )}
                {drawn.freezing === null ? null : (
                    <line class="chart-freezing" x1="0" x2="100" y1={drawn.freezing} y2={drawn.freezing} />
                )}
                {nowMark ? <line class="chart-now" x1={nowMark.x} x2={nowMark.x} y1="0" y2="100" /> : null}
                <polyline class="chart-line" points={line} />
            </svg>
            {marks.map(mark => (
                <span key={mark.x} class="chart-temp" style={{ left: mark.x + '%', top: mark.y + '%' }}>
                    {Temperature.short(mark.value, unit)}
                </span>
            ))}
            {drawn.rainPeak ? (
                <span class="chart-rain-peak" style={{ left: drawn.rainPeak.x + '%', top: drawn.rainPeak.y + '%' }}>
                    {drawn.rainPeak.chance + '%'}
                </span>
            ) : null}
            {drawn.freezing === null ? null : (
                <span class="chart-freezing-label" style={{ top: drawn.freezing + '%' }}>
                    {Temperature.short(0, unit)}
                </span>
            )}
            {drawn.marks.map(mark => (
                <AxisMark key={mark.kind + mark.x} mark={mark} timeFormat={timeFormat} />
            ))}
            {drawn.labels.map(label => (
                <span key={label.x} class="chart-hour" style={{ left: label.x + '%' }}>
                    {label.icon ? <WeatherIcon name={label.icon} className="chart-hour-icon" moon={moon} /> : null}
                    {ClockText.hourText(label.hour, timeFormat)}
                </span>
            ))}
        </div>
    );
}
