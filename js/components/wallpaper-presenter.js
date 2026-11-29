// Crossfade completed scenery: two cached bitmaps, one fading in over the other (a composited
// opacity change, nothing is repainted). Weather and daylight changes blend over ten seconds, as
// do the cloud bands and precipitation. The outgoing canvas exists only during the fade; its
// backing store is then released.
export const FADE_MS = 10000;

export function createScenePresenter(container, cache, host) {
    let current = null;
    let outgoing = null;
    let timer = null;
    const finish = () => {
        if (timer !== null) host.clearTimeout(timer);
        timer = null;
        container.removeAttribute('data-blending');
        if (current) {
            current.style.transition = 'none';
            current.style.opacity = '1';
            current.style.willChange = '';
        }
        if (outgoing) {
            outgoing.remove();
            cache.release(outgoing);
            outgoing = null;
        }
    };
    return {
        show(bitmap, animate) {
            if (bitmap === current) return;
            finish();
            outgoing = current;
            current = bitmap;
            bitmap.style.transition = 'none';
            bitmap.style.opacity = '1';
            container.appendChild(bitmap);
            if (outgoing && animate) {
                bitmap.style.opacity = '0';
                bitmap.style.willChange = 'opacity';
                // Establish the transparent state before beginning the composited opacity fade.
                void bitmap.offsetWidth;
                bitmap.style.transition = 'opacity ' + FADE_MS + 'ms linear';
                bitmap.style.opacity = '1';
                container.setAttribute('data-blending', '');
                // Also works when transitionend is suppressed (hidden app, reduced motion, etc.).
                timer = host.setTimeout(finish, FADE_MS + 50);
            } else finish();
        },
        finish,
        dispose() {
            finish();
            if (current) {
                current.remove();
                cache.release(current);
                current = null;
            }
        }
    };
}
