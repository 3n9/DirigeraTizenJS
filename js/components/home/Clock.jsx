import ClockText from '../../clock.js';
import { useNow, format } from '../time.js';

// The large Home clock with the date under it.
export function Clock({ timeFormat, showSeconds }) {
    const now = useNow(showSeconds ? 1000 : null);
    const clock = ClockText.display(now, timeFormat, showSeconds);
    return (
        <div class="clock">
            <div class={'clock-time' + (showSeconds ? ' with-seconds' : '')}>
                <span class="clock-digits">{clock.time}</span>
                {clock.period ? <span class="clock-meridiem">{clock.period}</span> : null}
            </div>
            <div class="clock-date">{format(now, { weekday: 'long', day: 'numeric', month: 'long' })}</div>
        </div>
    );
}
