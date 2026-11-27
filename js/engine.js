/* The browser engine for Diagnostics. Tizen TVs report "AppleWebKit/537.36 ... TV Safari/537.36"
   without a Chrome version, so the Chromium release is estimated from the newest JavaScript
   features the engine has. Features are looked up by name: these are probes, not uses (the lint
   bans calling post-ES2017 APIs). Pure: the user agent and the global object are passed in. */
'use strict';

// [first Chromium release with it, path from the global object]
const CHROMIUM_FEATURES = [
    [92, 'Array.prototype.at'],
    [85, 'String.prototype.replaceAll'],
    [76, 'Promise.allSettled'],
    [73, 'Object.fromEntries'],
    [71, 'globalThis'],
    [69, 'Array.prototype.flat'],
    [66, 'String.prototype.trimStart'],
    [63, 'Promise.prototype.finally']
];

const lookup = (root, path) => path.split('.').reduce((owner, name) => (owner == null ? undefined : owner[name]), root);
const present = value => typeof value === 'function' || (typeof value === 'object' && value !== null);

// "Chromium 63–65 (feature check)" from what `root` (the global object) supports.
function chromiumEstimate(root) {
    for (let i = 0; i < CHROMIUM_FEATURES.length; i++) {
        if (present(lookup(root, CHROMIUM_FEATURES[i][1]))) {
            const low = CHROMIUM_FEATURES[i][0];
            const next = i > 0 ? CHROMIUM_FEATURES[i - 1][0] - 1 : 0;
            return 'Chromium ' + (next ? low + '–' + next : low + '+') + ' (feature check)';
        }
    }
    return 'Chromium older than 63 (feature check)';
}

// "Chrome 120.0.0.0 · Tizen 5.0", or the estimate when the user agent names no Chrome version.
function describe(userAgent, root) {
    const chrome = /Chrome\/([\d.]+)/.exec(userAgent || '');
    const tizen = /Tizen ([\d.]+)/.exec(userAgent || '');
    return [chrome ? 'Chrome ' + chrome[1] : chromiumEstimate(root), tizen ? 'Tizen ' + tizen[1] : null]
        .filter(Boolean)
        .join(' · ');
}

module.exports = { chromiumEstimate, describe };
