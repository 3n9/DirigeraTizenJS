// Static scenery is rasterized once per changed scene, never on an animation frame.
// Chrome 63 supports Image + SVG data URLs + canvas; no OffscreenCanvas is required.
import { ART } from './wallpaper-art.js';

const W = 1920;
const H = 1080;

function body(mask) {
    const svg = decodeURIComponent(mask.slice(mask.indexOf(',') + 1, -2));
    return svg.slice(svg.indexOf('>') + 1, svg.lastIndexOf('</svg>'));
}

const landscapes = {};
Object.keys(ART.landscapes).forEach(name => {
    landscapes[name] = {};
    Object.keys(ART.landscapes[name]).forEach(layer => {
        const image = ART.landscapes[name][layer];
        landscapes[name][layer] = image ? body(image) : '';
    });
});

export function bitmapKey(drawn, width, height) {
    const c = drawn.colors;
    return JSON.stringify([
        width,
        height,
        drawn.landscape,
        c.sky,
        c.horizon,
        c.far,
        c.near,
        c.front,
        c.windows,
        c.sun,
        c.moon,
        drawn.sun,
        drawn.moon,
        drawn.windows
    ]);
}

export function sceneSvg(drawn, width, height) {
    const c = drawn.colors;
    const art = landscapes[drawn.landscape];
    const layer = (name, opacity) => '<g fill="' + c[name] + '" opacity="' + opacity + '">' + art[name] + '</g>';
    const orb = (name, x, y, radius, opacity) => {
        // CSS vh-sized circles, including on screens whose aspect ratio differs from the artwork.
        const rx = (radius * height * W) / width;
        const ry = radius * H;
        return (
            '<g opacity="' +
            opacity +
            '"><ellipse cx="' +
            x +
            '" cy="' +
            y +
            '" rx="' +
            rx * 3 +
            '" ry="' +
            ry * 3 +
            '" fill="url(#' +
            name +
            ')"/><ellipse cx="' +
            x +
            '" cy="' +
            y +
            '" rx="' +
            rx +
            '" ry="' +
            ry +
            '" fill="' +
            c[name] +
            '"/></g>'
        );
    };
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" width="' +
        width +
        '" height="' +
        height +
        '" viewBox="0 0 1920 1080" preserveAspectRatio="none"><defs>' +
        '<linearGradient id="horizon" x2="0" y2="1"><stop offset=".05" stop-color="' +
        c.horizon +
        '" stop-opacity="0"/><stop offset=".7" stop-color="' +
        c.horizon +
        '"/></linearGradient>' +
        ['sun', 'moon']
            .map(
                name =>
                    '<radialGradient id="' +
                    name +
                    '"><stop stop-color="' +
                    c[name] +
                    '" stop-opacity=".25"/><stop offset="1" stop-color="' +
                    c[name] +
                    '" stop-opacity="0"/></radialGradient>'
            )
            .join('') +
        '</defs><rect width="1920" height="1080" fill="' +
        c.sky +
        '"/><rect width="1920" height="1080" fill="url(#horizon)" opacity=".45"/>' +
        orb('sun', (drawn.sun.x * W) / 100, (drawn.sun.y * H) / 100, 0.018, drawn.sun.opacity * 0.45) +
        orb('moon', 0.78 * W, 0.17 * H, 0.012, drawn.moon.opacity * 0.45) +
        // All scenery stays in the bottom fifth. Low opacity and dim windows leave the
        // dashboard over open sky rather than a full-height illustration.
        '<svg data-scenery="" x="0" y="864" width="1920" height="216" viewBox="0 864 1920 216" overflow="hidden">' +
        layer('far', 0.25) +
        layer('near', 0.3) +
        layer('windows', drawn.windows * 0.12) +
        layer('front', 0.45) +
        '</svg>' +
        '</svg>'
    );
}

// One completed bitmap survives Home unmounts. One pending decode is allowed; superseded
// requests are cancelled. A previous visible bitmap belongs to its presenter until released.
export function createBitmapCache(host) {
    let current = null;
    let pending = null;
    const release = canvas => {
        if (canvas && (!current || canvas !== current.canvas)) {
            canvas.width = 0;
            canvas.height = 0;
        }
    };
    const load = (drawn, width, height) => {
        const key = bitmapKey(drawn, width, height);
        if (pending) pending.cancel();
        if (current && current.key === key) return { promise: Promise.resolve(current.canvas), cancel() {} };
        const image = new host.Image();
        let finish;
        const promise = new Promise(resolve => {
            finish = resolve;
        });
        const request = {
            promise,
            cancel() {
                if (pending !== request) return;
                pending = null;
                image.onload = image.onerror = null;
                image.src = '';
                finish(null);
            }
        };
        pending = request;
        const dispose = () => {
            image.onload = image.onerror = null;
            image.src = '';
            pending = null;
        };
        image.onload = () => {
            let canvas;
            try {
                canvas = host.document.createElement('canvas');
                canvas.width = width;
                canvas.height = height;
                const context = canvas.getContext('2d', { alpha: false });
                if (!context) throw new Error('Wallpaper canvas is unavailable');
                context.drawImage(image, 0, 0, width, height);
                const previous = current;
                current = { key, canvas };
                if (previous && !previous.canvas.isConnected) release(previous.canvas);
                dispose();
                finish(canvas);
            } catch (error) {
                release(canvas);
                dispose();
                finish({ error });
            }
        };
        image.onerror = () => {
            dispose();
            finish({ error: new Error('Wallpaper scenery could not be decoded') });
        };
        try {
            image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(sceneSvg(drawn, width, height));
        } catch (error) {
            dispose();
            finish({ error });
        }
        return request;
    };
    // Wallpaper set Off: drop the kept bitmap and any decode in progress. A canvas still on
    // screen is left to its presenter, which releases it when it goes.
    const clear = () => {
        if (pending) pending.cancel();
        const canvas = current && current.canvas;
        current = null;
        if (canvas && !canvas.isConnected) release(canvas);
    };
    return { load, release, clear };
}

let sharedCache;
// Frees the shared bitmap, if one was ever made (Wallpaper set Off).
export function releaseBitmapCache() {
    if (sharedCache) sharedCache.clear();
}
export function bitmapCache() {
    if (!sharedCache) sharedCache = createBitmapCache(window);
    return sharedCache;
}
