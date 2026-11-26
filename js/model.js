/* Saved-settings shape and normalization. */
'use strict';

const Validate = require('../shared/validate.js');
const Themes = require('./themes.js');

// Accepts anything read from storage; returns a complete, valid settings object.
// The token is never read from storage: it lives in the platform's secure store.
function normalize(saved) {
    saved = saved && typeof saved === 'object' ? saved : {};
    return {
        address: Validate.validAddress(saved.address) ? saved.address : '',
        fingerprint: Validate.validFingerprint(saved.fingerprint) ? saved.fingerprint.toUpperCase() : null,
        token: null,
        location: typeof saved.location === 'string' ? saved.location.trim().slice(0, 80) : '',
        theme: Themes.migrate(saved.theme) || Themes.migrate(saved.wallpaper) || 'midnight',
        timeFormat: saved.timeFormat === '24' ? '24' : '12',
        showSeconds: saved.showSeconds === true,
        navigationSounds: saved.navigationSounds === true
    };
}

// The fields that may be written to plain storage.
function publicState(settings) {
    return { address: settings.address, fingerprint: settings.fingerprint, location: settings.location, theme: settings.theme,
        timeFormat: settings.timeFormat, showSeconds: settings.showSeconds, navigationSounds: settings.navigationSounds };
}

module.exports = { validAddress: Validate.validAddress, normalize, publicState };
