import { useState, useEffect } from 'preact/hooks';
import ClockText from '../clock.js';

const locale = () => (typeof navigator !== 'undefined' && navigator.language) || 'en';

export function format(date, options) {
    try {
        return new Intl.DateTimeFormat(locale(), options).format(date);
    } catch (error) {
        return date.toString();
    }
}

// Re-renders just after every minute boundary, or every `everyMs` boundary when given.
export function useNow(everyMs) {
    const [now, setNow] = useState(() => new Date());
    useEffect(() => {
        let timer = null;
        const schedule = () => {
            timer = setTimeout(
                () => {
                    setNow(new Date());
                    schedule();
                },
                ClockText.nextTickDelay(Date.now(), everyMs)
            );
        };
        schedule();
        return () => clearTimeout(timer);
    }, [everyMs]);
    return now;
}
