import { useCallback, useLayoutEffect, useRef, useState } from 'preact/hooks';

// The view state plus a ref that always holds the newest view. Keys pressed faster than the TV
// redraws must see the view the previous key produced, not the one from the last render:
// commitView(next) updates both. setView is still there for updates computed from the
// rendered view (clicks).
export function useLatestView(initial) {
    const [view, setView] = useState(initial);
    const latestView = useRef(view);
    latestView.current = view;
    const commitView = useCallback(next => {
        latestView.current = next;
        setView(next);
    }, []);
    return { view, latestView, commitView, setView };
}

// Remote keys for the whole document. The listeners are registered once, right after the
// first render (before paint), and always call the newest handlers.
export function useRemoteKeys(onKeyDown, onKeyUp) {
    const handlers = useRef(null);
    handlers.current = { onKeyDown, onKeyUp };
    useLayoutEffect(() => {
        const down = event => handlers.current.onKeyDown(event);
        const up = event => handlers.current.onKeyUp(event);
        document.addEventListener('keydown', down);
        document.addEventListener('keyup', up);
        return () => {
            document.removeEventListener('keydown', down);
            document.removeEventListener('keyup', up);
        };
    }, []);
}
