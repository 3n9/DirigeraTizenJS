import Weather from '../../weather.js';
import Forecast from '../../forecast.js';
import Temperature from '../../temperature.js';
import { Icon, WeatherIcon } from '../Icon.jsx';
import { useKeepInView } from '../useKeepInView.js';
import { shortDay } from './dates.js';

const DAYS_PER_COLUMN = 7; // Nav.FORECAST_COLUMN

// The bar's colour runs from the day's low to its high (blue when cold, amber and red when warm).
const barColour = celsius => 'hsl(' + Forecast.hue(celsius) + ', 70%, var(--wx-bar-l))';

// "80% · 4.5 mm", or just the chance when the amount is small.
export const rainText = (rain, unit) =>
    rain.chance + '%' + (rain.amount === null ? '' : ' · ' + Forecast.amount(rain.amount, unit));

function DayRow({ day, index, range, current, unit, alerts, focused, onSelect }) {
    const element = useKeepInView(focused, { layout: true });
    const span = Forecast.bar(day, range);
    const rain = Forecast.rain(day);
    const label = shortDay(day.date, index);
    const className =
        'day-row' +
        (Forecast.isWeekend(day.date) ? ' weekend' : '') +
        (index === 0 ? ' today' : '') +
        (focused ? ' focused' : '');
    const barStyle = span && {
        left: span.left + '%',
        width: span.width + '%',
        background: 'linear-gradient(90deg, ' + barColour(day.min) + ', ' + barColour(day.max) + ')'
    };
    const showNow = index === 0 && typeof current === 'number' && range;
    return (
        <div
            ref={element}
            class={className}
            data-index={index}
            role="button"
            aria-label={label + ': ' + Weather.describe(day.code).text}
            onClick={() => onSelect(index)}
        >
            <span class="day-date">{label}</span>
            <WeatherIcon name={Weather.iconName(day.code, true)} className="day-icon" />
            <span class="day-low">{Temperature.short(day.min, unit)}</span>
            <span class="day-track">
                {span ? <span class="day-bar" style={barStyle} /> : null}
                {showNow ? <span class="day-now" style={{ left: Forecast.position(current, range) + '%' }} /> : null}
            </span>
            <span class="day-high">{Temperature.short(day.max, unit)}</span>
            <span class="day-rain">{rain ? [<Icon key="icon" name="drop" />, rainText(rain, unit)] : null}</span>
            <span class="day-alert">{alerts.length ? <Icon name="warning" className={alerts[0].level} /> : null}</span>
        </div>
    );
}

// Consecutive days grouped by whether they are weekend days, keeping each day's overall index.
function weekendGroups(days, first) {
    const groups = [];
    days.forEach((day, offset) => {
        const weekend = Forecast.isWeekend(day.date);
        const last = groups[groups.length - 1];
        if (last && last.weekend === weekend) last.days.push({ day, index: first + offset });
        else groups.push({ weekend, days: [{ day, index: first + offset }] });
    });
    return groups;
}

// One column of days. Neighbouring weekend days share a shaded band.
function DayColumn({ title, days, first, range, current, unit, alertsOf, focusedDay, onSelect }) {
    return (
        <section class="day-column" aria-label={title}>
            <h2 class="caption">
                {title}
                <span class="caption-unit">{unit === 'F' ? '°F' : '°C'}</span>
            </h2>
            {weekendGroups(days, first).map(group => {
                const rows = group.days.map(item => (
                    <DayRow
                        key={item.day.date}
                        day={item.day}
                        index={item.index}
                        range={range}
                        current={current}
                        unit={unit}
                        alerts={alertsOf(item.index)}
                        focused={item.index === focusedDay}
                        onSelect={onSelect}
                    />
                ));
                return group.weekend ? (
                    <div key={group.days[0].day.date} class="weekend-band">
                        {rows}
                    </div>
                ) : (
                    rows
                );
            })}
        </section>
    );
}

// The 14 days as two columns of rows, all on one temperature scale.
export function DayList({ forecast, days, current, unit, focusedDay, onSelect }) {
    const shared = {
        range: Forecast.scale(days, current),
        current,
        unit,
        alertsOf: index => Forecast.dayAlerts(forecast, days, index, unit),
        focusedDay,
        onSelect
    };
    const later = days.slice(DAYS_PER_COLUMN, DAYS_PER_COLUMN * 2);
    return (
        <div class="day-list">
            <DayColumn title="Next 7 days" days={days.slice(0, DAYS_PER_COLUMN)} first={0} {...shared} />
            {later.length ? (
                <DayColumn title="The week after" days={later} first={DAYS_PER_COLUMN} {...shared} />
            ) : null}
        </div>
    );
}
