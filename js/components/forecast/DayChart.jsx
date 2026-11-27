import ClockText from '../../clock.js';
import Forecast from '../../forecast.js';
import Temperature from '../../temperature.js';

// The hours of the focused day as a chart: temperature line, rain-chance bars, night bands, and
// labels for the warmest and coldest hour and every third hour.
export function DayChart({ hours, unit, timeFormat }) {
    const drawn = Forecast.chart(hours);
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
                {drawn.nights.map(night => (
                    <rect key={night.x} class="chart-night" x={night.x} y="0" width={night.width} height="100" />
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
