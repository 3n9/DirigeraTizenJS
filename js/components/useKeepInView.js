import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';

// Keeps an element in view while it has the remote focus. Returns the ref to attach.
// options.layout: scroll before paint (useLayoutEffect), for lists that would visibly jump.
// options.alignToTop: false aligns the bottom edge (scrollIntoView(false)) instead of the
//   nearest edge; used where the element can be taller than the gap left below it.
// options.when: an extra condition (false skips the scroll, e.g. while a text entry is open).
export function useKeepInView(focused, options) {
    const settings = options || {};
    const element = useRef(null);
    const useScrollEffect = settings.layout ? useLayoutEffect : useEffect;
    const active = focused && settings.when !== false;
    useScrollEffect(() => {
        const node = element.current;
        if (!active || !node || !node.scrollIntoView) return;
        node.scrollIntoView(settings.alignToTop === false ? false : { block: 'nearest' });
    }, [active]);
    return element;
}
