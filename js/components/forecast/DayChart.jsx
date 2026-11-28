import ClockText from '../../clock.js';
import Forecast from '../../forecast.js';
import Temperature from '../../temperature.js';

// The hours of the focused day as a chart: temperature line, rain-chance bars, a soft tint for
// daylight, and labels for the warmest and coldest hour and every third hour.
export function DayChart({ hours, days, unit, timeFormat }) {
    const drawn = Forecast.chart(hours, { days });
    if (!drawn)
        return (
            <div class="day-chart empty">
                <p class="muted">No hourly forecast for this day.</p>
            </div>
        );
    const line = drawn.points.map(point => point.x.toFixed(2) + ',' + point.y.toFixed(2)).join(' ');
    const marks = drawn.warmest.x === drawn.coldest.x ? [drawn.warmest] : [drawn.warmest, drawn.coldest];
    const barWidth = drawn.step * 0.6;
    return (
        <div class="day-chart" aria-hidden="true">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none">
                <defs>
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
                {drawn.bars.map(bar =>
                    bar.height ? (
                        <rect
                            key={bar.x}
                            class="chart-rain"
                            x={bar.x - barWidth / 2}
                            y={100 - bar.height}
                            width={barWidth}
                            height={bar.height}
                        />
                    ) : null
                )}
                <polyline class="chart-line" points={line} />
            </svg>
            {marks.map(mark => (
                <span key={mark.x} class="chart-temp" style={{ left: mark.x + '%', top: mark.y + '%' }}>
                    {Temperature.short(mark.value, unit)}
                </span>
            ))}
            {drawn.labels.map(label => (
                <span key={label.x} class="chart-hour" style={{ left: label.x + '%' }}>
                    {ClockText.hourText(label.hour, timeFormat)}
                </span>
            ))}
        </div>
    );
}
