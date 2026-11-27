import { useState, useRef, useLayoutEffect, useEffect } from 'preact/hooks';
import { KEY } from '../nav.js';

const IDLE_MS = 60 * 1000;
const eligible = view => view.page === 'home' && view.region !== 'forecast' && view.region !== 'light' && !view.editing;

// Visibility is separate from navigation: waking the menu never changes focus or runs an action.
export function useHomeMenu(view) {
    const [hidden, setHidden] = useState(false);
    const current = useRef(view);
    current.current = view;
    const hiddenRef = useRef(false);
    const blockedKey = useRef(null);
    const timer = useRef(null);
    const generation = useRef(0);
    const clear = () => { clearTimeout(timer.current); generation.current++; };
    const show = () => { hiddenRef.current = false; setHidden(false); };
    const hide = () => { clear(); hiddenRef.current = true; setHidden(true); };
    const arm = () => {
        clear();
        if (!eligible(current.current) || hiddenRef.current || document.hidden) return;
        const pending = generation.current;
        timer.current = setTimeout(() => {
            if (pending === generation.current && eligible(current.current) && !document.hidden) hide();
        }, IDLE_MS);
    };
    useLayoutEffect(() => {
        if (!eligible(view)) show();
        arm();
        return clear;
    }, [view.page, view.region, view.editing]);
    useEffect(() => {
        const pointer = event => {
            const wasHidden = hiddenRef.current;
            show();
            arm();
            // A click used to reveal the menu must not also activate a device underneath it.
            if (wasHidden && event.type === 'click') { event.preventDefault(); event.stopPropagation(); }
        };
        const visibility = () => {
            blockedKey.current = null;
            show();
            arm();
        };
        document.addEventListener('click', pointer, true);
        document.addEventListener('mousemove', pointer);
        document.addEventListener('visibilitychange', visibility);
        return () => {
            clear();
            document.removeEventListener('click', pointer, true);
            document.removeEventListener('mousemove', pointer);
            document.removeEventListener('visibilitychange', visibility);
        };
    }, []);

    return {
        hidden: eligible(view) && hidden,
        onKeyDown(event, navigationView) {
            current.current = navigationView;
            const consume = () => { event.preventDefault(); event.stopPropagation(); return true; };
            if (blockedKey.current === event.keyCode) { arm(); return consume(); } // held wake/hide key repeats
            if (hiddenRef.current) {
                blockedKey.current = event.keyCode;
                show();
                arm();
                return consume();
            }
            const atHomeTab = current.current.page === 'home' && current.current.region === 'tabs' && current.current.tabIndex === 0;
            if (atHomeTab && event.keyCode === KEY.ENTER) {
                blockedKey.current = event.keyCode;
                hide();
                return consume();
            }
            arm();
            return false;
        },
        onKeyUp(event, navigationView) {
            current.current = navigationView;
            if (blockedKey.current !== event.keyCode) return false;
            blockedKey.current = null;
            arm();
            event.preventDefault();
            event.stopPropagation();
            return true;
        }
    };
}
