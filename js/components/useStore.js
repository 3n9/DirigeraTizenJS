import { useState, useLayoutEffect } from 'preact/hooks';

// Re-renders the component whenever the store reports a change; returns the (mutable) state.
// Preact batches the resulting updates, so a burst of notices causes one redraw.
// Subscribes in a layout effect (right after the first render) so no early change is missed.
export function useStore(store) {
    const [, setVersion] = useState(0);
    useLayoutEffect(() => store.subscribe(() => setVersion(version => version + 1)), [store]);
    return store.state;
}
