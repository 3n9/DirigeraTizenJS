/* Saved-settings shape and normalization. */
'use strict';

const Validate = require('../shared/validate.js');
const Themes = require('./themes.js');
const Wallpaper = require('./wallpaper.js');
const DEFAULT_TITLE = 'DIRIGERA';
const TITLE_MAX_LENGTH = 16;
const normalizeTitle = value =>
    typeof value === 'string'
        ? value.trim().replace(/\s+/g, ' ').slice(0, TITLE_MAX_LENGTH) || DEFAULT_TITLE
        : DEFAULT_TITLE;

// The saved theme, or the one saved under its old name (wallpaper), or Midnight when neither
// exists any more.
function savedTheme(saved) {
    if (Themes.has(saved.theme)) return saved.theme;
    return Themes.has(saved.wallpaper) ? saved.wallpaper : 'midnight';
}

// Accepts anything read from storage; returns a complete, valid settings object.
// The token is never read from storage: it lives in the platform's secure store.
function normalize(saved) {
    saved = saved && typeof saved === 'object' ? saved : {};
    return {
        address: Validate.validAddress(saved.address) ? saved.address : '',
        fingerprint: Validate.validFingerprint(saved.fingerprint) ? saved.fingerprint.toUpperCase() : null,
        token: null,
        title: normalizeTitle(saved.title),
        location: typeof saved.location === 'string' ? saved.location.trim().slice(0, 80) : '',
        theme: savedTheme(saved),
        temperatureUnit: saved.temperatureUnit === 'F' ? 'F' : 'C',
        timeFormat: saved.timeFormat === '24' ? '24' : '12',
        showSeconds: saved.showSeconds === true,
        navigationSounds: saved.navigationSounds === true,
        navigationSoundLevel:
            ['low', 'medium', 'high'].indexOf(saved.navigationSoundLevel) >= 0 ? saved.navigationSoundLevel : 'medium',
        screenMovement: saved.screenMovement !== false,
        wallpaperMode: Wallpaper.normalizeMode(saved.wallpaperMode),
        wallpaperIntensity: Wallpaper.normalizeIntensity(saved.wallpaperIntensity),
        wallpaperScene: Wallpaper.normalizeLandscape(saved.wallpaperScene)
    };
}

// The fields that may be written to plain storage.
function publicState(settings) {
    return {
        address: settings.address,
        fingerprint: settings.fingerprint,
        title: normalizeTitle(settings.title),
        location: settings.location,
        theme: settings.theme,
        temperatureUnit: settings.temperatureUnit,
        timeFormat: settings.timeFormat,
        showSeconds: settings.showSeconds,
        navigationSounds: settings.navigationSounds,
        navigationSoundLevel: settings.navigationSoundLevel,
        screenMovement: settings.screenMovement,
        wallpaperMode: settings.wallpaperMode,
        wallpaperIntensity: settings.wallpaperIntensity,
        wallpaperScene: settings.wallpaperScene
    };
}

module.exports = { validAddress: Validate.validAddress, normalize, normalizeTitle, TITLE_MAX_LENGTH, publicState };
