/* Saved-settings shape and normalization. */
'use strict';

const Validate = require('../shared/validate.js');

const WALLPAPERS = ['midnight', 'ocean', 'forest'];

// Accepts anything read from storage; returns a complete, valid settings object.
// The token is never read from storage: it lives in the platform's secure store.
function normalize(saved) {
    saved = saved && typeof saved === 'object' ? saved : {};
    return {
        address: Validate.validAddress(saved.address) ? saved.address : '',
        fingerprint: Validate.validFingerprint(saved.fingerprint) ? saved.fingerprint.toUpperCase() : null,
        token: null,
        location: typeof saved.location === 'string' ? saved.location.trim().slice(0, 80) : '',
        wallpaper: WALLPAPERS.indexOf(saved.wallpaper) >= 0 ? saved.wallpaper : 'midnight'
    };
}

// The fields that may be written to plain storage.
function publicState(settings) {
    return { address: settings.address, fingerprint: settings.fingerprint, location: settings.location, wallpaper: settings.wallpaper };
}

module.exports = { WALLPAPERS, validAddress: Validate.validAddress, normalize, publicState };
