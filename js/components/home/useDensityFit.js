import { useCallback, useEffect, useLayoutEffect, useState } from 'preact/hooks';

const MODES = ['full', 'compact', 'tight'];

// The densest-needed layout ('full', 'compact', 'tight') at which the weather card fits in the
// column `ref`. Measured against the space left by the actual header/footer and TV font
// metrics; no flex gap or ResizeObserver (Chrome 63). Measuring forces layout several times, so
// it runs only when fitKey changes (something that changes the column's height) and on resize.
export function useDensityFit(ref, fitKey) {
    const [density, setDensity] = useState('full');
    const fit = useCallback(() => {
        const column = ref.current;
        if (!column || !column.clientHeight) return;
        const previous = column.getAttribute('data-density');
        let chosen = 'full';
        if (window.innerWidth > 650) {
            const weather = column.querySelector('.weather');
            // The card's bottom, measured from the column's top, with 10 px to spare.
            const fits = () =>
                weather.getBoundingClientRect().bottom - column.getBoundingClientRect().top + 10 <= column.clientHeight;
            for (let i = 0; i < MODES.length; i++) {
                chosen = MODES[i];
                column.setAttribute('data-density', chosen);
                if (fits()) break;
            }
        }
        column.setAttribute('data-density', previous);
        setDensity(chosen);
    }, [ref]);
    useLayoutEffect(fit, [fit, fitKey]);
    useEffect(() => {
        window.addEventListener('resize', fit);
        return () => window.removeEventListener('resize', fit);
    }, [fit]);
    return density;
}
