/* Store part: display and app settings (theme, wallpaper, clock, title, sounds, units). */
'use strict';

const Model = require('../model.js');
const Themes = require('../themes.js');
const Wallpaper = require('../wallpaper.js');

function create(core) {
    const { state, persist, notice } = core;

    function setTitle(value) {
        state.settings.title = Model.normalizeTitle(value);
        persist();
        notice('App title saved.', 'ok');
    }

    function setTheme(name) {
        if (!Themes.has(name)) return;
        state.settings.theme = name;
        persist();
        notice(Themes.fullLabel(name) + ' theme selected.');
    }

    function setWallpaperMode(mode) {
        if (Wallpaper.MODES.indexOf(mode) < 0) return;
        state.settings.wallpaperMode = mode;
        persist();
        notice('Wallpaper: ' + Wallpaper.MODE_LABELS[mode] + '.');
    }

    function setTimeFormat(format) {
        if (format !== '12' && format !== '24') return;
        state.settings.timeFormat = format;
        persist();
        notice(format + '-hour clock selected.');
    }

    function setShowSeconds(show) {
        if (typeof show !== 'boolean') return;
        state.settings.showSeconds = show;
        persist();
        notice(show ? 'Seconds shown on clock.' : 'Seconds hidden on clock.');
    }

    function setNavigationSounds(enabled) {
        if (typeof enabled !== 'boolean') return;
        state.settings.navigationSounds = enabled;
        persist();
        notice(enabled ? 'Navigation sounds on.' : 'Navigation sounds off.');
    }

    function setNavigationSoundLevel(level) {
        if (['low', 'medium', 'high'].indexOf(level) < 0) return;
        state.settings.navigationSoundLevel = level;
        persist();
        notice('Navigation sound level: ' + level + '.');
    }

    function setScreenMovement(enabled) {
        if (typeof enabled !== 'boolean') return;
        state.settings.screenMovement = enabled;
        persist();
        notice(enabled ? 'Screen movement on.' : 'Screen movement off.');
    }

    function setTemperatureUnit(unit) {
        if (unit !== 'C' && unit !== 'F') return;
        state.settings.temperatureUnit = unit;
        persist();
        notice((unit === 'F' ? 'Fahrenheit' : 'Celsius') + ' selected.');
    }

    return {
        setTitle,
        setTheme,
        setWallpaperMode,
        setTimeFormat,
        setShowSeconds,
        setNavigationSounds,
        setNavigationSoundLevel,
        setScreenMovement,
        setTemperatureUnit
    };
}

module.exports = { create };
