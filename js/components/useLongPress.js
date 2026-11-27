import { useEffect, useRef } from 'preact/hooks';
import LongPress from '../long-press.js';

// The long-press state machine (js/long-press.js) for one component, calling the newest
// handlers: { onLong(target), onShort(target) }.
export function useLongPress(handlers) {
    const latest = useRef(handlers);
    latest.current = handlers;
    const machine = useRef(null);
    if (!machine.current) {
        machine.current = LongPress.create({
            setTimeout: (callback, ms) => setTimeout(callback, ms),
            clearTimeout: id => clearTimeout(id),
            onLong: target => latest.current.onLong(target),
            onShort: target => latest.current.onShort(target)
        });
    }
    useEffect(() => () => machine.current.cancel(), []);
    return machine.current;
}
