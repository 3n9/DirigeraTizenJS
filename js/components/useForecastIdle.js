import { useCallback, useEffect, useRef } from 'preact/hooks';
import View from '../view.js';

// The expanded forecast closes after this long without a key press, so an always-on screen
// returns to the dashboard (and its moving clock) instead of keeping one view for hours.
const FORECAST_IDLE_MS = 10 * 60 * 1000;

// Closes the expanded forecast after FORECAST_IDLE_MS without a key. latestView: the ref with
// the newest view (keys can arrive faster than renders); commitView(next) moves the focus.
// Returns { touch() }: call it on every key so the forecast stays open while in use.
export function useForecastIdle(view, latestView, commitView) {
    const timer = useRef(null);
    const arm = useCallback(() => {
        clearTimeout(timer.current);
        timer.current = setTimeout(() => {
            if (View.inForecast(latestView.current)) commitView({ ...latestView.current, region: View.REGION.WEATHER });
        }, FORECAST_IDLE_MS);
    }, [latestView, commitView]);
    const open = View.inForecast(view);
    useEffect(() => {
        if (open) arm();
        else clearTimeout(timer.current);
    }, [open, arm]);
    useEffect(() => () => clearTimeout(timer.current), []);
    return {
        touch() {
            if (View.inForecast(latestView.current)) arm();
        }
    };
}
