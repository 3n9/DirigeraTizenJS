import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';

const scrollTo = (node, bottom) => {
    if (node && node.scrollIntoView) node.scrollIntoView(bottom ? false : { block: 'nearest' });
};

// Keeps an element in view while it has the remote focus. Returns the ref to attach.
// options.layout: scroll before paint (useLayoutEffect), for lists that would visibly jump.
// options.alignToTop: false aligns the bottom edge (scrollIntoView(false)) instead of the
//   nearest edge; used where the element can be taller than the gap left below it.
// options.when: an extra condition (false skips the scroll, e.g. while a text entry is open).
export function useKeepInView(focused, options) {
    const settings = options || {};
    const element = useRef(null);
    const active = focused && settings.when !== false;
    const layout = !!settings.layout;
    const bottom = settings.alignToTop === false;
    // Both hooks always run (hook order must not change); only the chosen one scrolls.
    useLayoutEffect(() => {
        if (layout && active) scrollTo(element.current, bottom);
    }, [layout, active, bottom]);
    useEffect(() => {
        if (!layout && active) scrollTo(element.current, bottom);
    }, [layout, active, bottom]);
    return element;
}
