/* The Home wallpaper as pure functions: which scene the weather and daylight call for, and its
   colours for the selected theme. No DOM; js/components/Wallpaper.jsx draws the result. */
'use strict';

const Weather = require('./weather.js');

const MODES = ['off', 'static', 'animated'];
const MODE_LABELS = { off: 'Off', static: 'Static', animated: 'Animated' };
// What each mode does, as the Settings choices explain it.
const MODE_NOTES = {
    off: "The theme's own background",
    static: 'An illustrated landscape that changes with the weather and time of day',
    animated: 'The same landscape with gently moving clouds, rain and snow'
};
const normalizeMode = value => (MODES.indexOf(value) >= 0 ? value : 'off');

const MAX_AGE_MS = 2 * 60 * 60 * 1000; // older conditions give a neutral sky
const TWILIGHT_MS = 30 * 60 * 1000; // dawn and dusk: this long either side of sunrise and sunset

// ---------- conditions ----------

// The scene for an Open-Meteo weather code (WMO). Unknown codes are neutral: no precipitation.
function conditionOf(code) {
    if (typeof code !== 'number' || !isFinite(code)) return 'neutral';
    if (code === 0 || code === 1) return 'clear';
    if (code === 2) return 'partly';
    if (code === 3) return 'overcast';
    if (code === 45 || code === 48) return 'fog';
    if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return 'rain';
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
    if (code >= 95 && code <= 99) return 'storm';
    return 'neutral';
}

// How each condition looks: cover of the four cloud layers (back to front, 0–1), how much of
// the sun or moon shows, fog over the distance, precipitation, and how grey and dark the sky is.
const LOOKS = {
    clear: { clouds: [0, 0.35, 0, 0], sun: 1, fog: 0, precip: null, grey: 0, dark: 0 },
    partly: { clouds: [0.55, 0.7, 0.5, 0], sun: 0.85, fog: 0, precip: null, grey: 0.15, dark: 0 },
    overcast: { clouds: [0.9, 1, 1, 0.85], sun: 0.15, fog: 0.1, precip: null, grey: 0.6, dark: 0.1 },
    fog: { clouds: [0.5, 0.6, 0.4, 0], sun: 0.25, fog: 0.85, precip: null, grey: 0.5, dark: 0 },
    rain: { clouds: [0.9, 1, 1, 0.9], sun: 0, fog: 0.2, precip: 'rain', grey: 0.65, dark: 0.15 },
    snow: { clouds: [0.85, 0.95, 0.9, 0.7], sun: 0.1, fog: 0.25, precip: 'snow', grey: 0.55, dark: 0 },
    storm: { clouds: [1, 1, 1, 1], sun: 0, fog: 0.15, precip: 'rain', grey: 0.7, dark: 0.4 },
    neutral: { clouds: [0.4, 0.5, 0.3, 0], sun: 0.5, fog: 0, precip: null, grey: 0.3, dark: 0 }
};
const PRECIP_STRENGTH = { rain: 0.3, snow: 0.55, storm: 0.45 }; // restrained: a hint of weather

// ---------- daylight ----------

const LOCAL_TIME = /^\d{4}-\d\d-\d\dT\d\d:\d\d/;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

// Today's sunrise and sunset at the weather location (ms since the epoch), or null when the
// forecast has no usable times for the place's date (missing offset, polar day or night).
function sunTimes(forecast, nowMs) {
    if (!forecast || typeof forecast.utcOffset !== 'number' || !isFinite(forecast.utcOffset)) return null;
    const today = Weather.placeToday(forecast, nowMs);
    const day = (forecast.daily || []).filter(entry => entry.date === today)[0];
    if (!day || !LOCAL_TIME.test(day.sunrise || '') || !LOCAL_TIME.test(day.sunset || '')) return null;
    const sunrise = Weather.placeTime(day.sunrise, forecast.utcOffset);
    const sunset = Weather.placeTime(day.sunset, forecast.utcOffset);
    return isFinite(sunrise) && isFinite(sunset) && sunset > sunrise ? { sunrise, sunset } : null;
}

// Daylight at the weather location: level 0 (night) to 1 (day), rising over the half hour either
// side of sunrise and falling the same way around sunset; the phase name; and where the sun is
// across the day (0 at sunrise, 1 at sunset). Falls back to a fresh day/night flag, then to a
// neutral twilight.
function daylight(nowMs, forecast, fresh) {
    const sun = sunTimes(forecast, nowMs);
    if (sun) {
        const rising = clamp((nowMs - (sun.sunrise - TWILIGHT_MS)) / (2 * TWILIGHT_MS), 0, 1);
        const setting = clamp((sun.sunset + TWILIGHT_MS - nowMs) / (2 * TWILIGHT_MS), 0, 1);
        const level = Math.min(rising, setting);
        const noon = (sun.sunrise + sun.sunset) / 2;
        const phase = level >= 1 ? 'day' : level <= 0 ? 'night' : nowMs < noon ? 'dawn' : 'dusk';
        return { level, phase, arc: clamp((nowMs - sun.sunrise) / (sun.sunset - sun.sunrise), -0.05, 1.05) };
    }
    const current = fresh && forecast && forecast.current;
    if (current && typeof current.isDay === 'boolean') {
        return current.isDay ? { level: 1, phase: 'day', arc: 0.6 } : { level: 0, phase: 'night', arc: 0.6 };
    }
    return { level: 0.5, phase: 'twilight', arc: 0.5 };
}

const PHASE_LIGHT = {
    night: { level: 0, phase: 'night', arc: 0.5 },
    dawn: { level: 0.5, phase: 'dawn', arc: 0 },
    day: { level: 1, phase: 'day', arc: 0.5 },
    dusk: { level: 0.5, phase: 'dusk', arc: 1 },
    twilight: { level: 0.5, phase: 'twilight', arc: 0.5 }
};

// "?scene=rain,dusk" in the browser preview: a fixed condition and phase for checking a scene.
function parseOverride(search) {
    const match = /[?&]scene=([a-z]+)(?:,([a-z]+))?/.exec(String(search || ''));
    if (!match || !LOOKS[match[1]]) return null;
    return { condition: match[1], phase: PHASE_LIGHT[match[2]] ? match[2] : 'day' };
}

// What the wallpaper shows: the weather condition (current conditions for the saved location,
// at most two hours old) and the daylight there. override: from parseOverride, for the preview.
function sceneOf(settings, weather, nowMs, override) {
    if (override) return { condition: override.condition, light: PHASE_LIGHT[override.phase] };
    const forecast =
        settings.location && weather && weather.location === settings.location && weather.forecast
            ? weather.forecast
            : null;
    if (!forecast) return { condition: 'neutral', light: PHASE_LIGHT.twilight };
    const fresh = typeof weather.fetchedAt === 'number' && nowMs - weather.fetchedAt <= MAX_AGE_MS;
    const condition = fresh && forecast.current ? conditionOf(forecast.current.code) : 'neutral';
    return { condition, light: daylight(nowMs, forecast, fresh) };
}

// ---------- colours ----------

function parse(color) {
    if (color === 'transparent') return [0, 0, 0, 0];
    let match = /^#([0-9a-f]{6})$/i.exec(color);
    if (match) {
        const value = parseInt(match[1], 16);
        return [(value >> 16) & 255, (value >> 8) & 255, value & 255, 1];
    }
    match = /^rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)$/.exec(color);
    if (match) return [+match[1], +match[2], +match[3], +match[4]];
    throw new Error('Unsupported colour ' + color);
}
const hex = rgb =>
    '#' +
    rgb
        .slice(0, 3)
        .map(value => ('0' + Math.round(clamp(value, 0, 255)).toString(16)).slice(-2))
        .join('');
const mix = (a, b, t) => [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * t).concat(1);
const over = (top, bottom) => [0, 1, 2].map(i => top[i] * top[3] + bottom[i] * (1 - top[3])).concat(1);
function luminance(rgb) {
    const channel = value => {
        const c = value / 255;
        return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * channel(rgb[0]) + 0.7152 * channel(rgb[1]) + 0.0722 * channel(rgb[2]);
}
function contrast(a, b) {
    const high = Math.max(luminance(a), luminance(b));
    const low = Math.min(luminance(a), luminance(b));
    return (high + 0.05) / (low + 0.05);
}

// The scene's own colours at night, twilight and day, before the theme tones them down.
const SKY = {
    night: {
        sky: '#0c1631',
        horizon: '#24335a',
        far: '#18223d',
        near: '#10182b',
        forest: '#080d18',
        cloud: '#2b3653',
        sun: '#ffcf7a',
        moon: '#e3e9f6',
        fog: '#3b4762',
        rain: '#8ea4c6',
        snow: '#dfe7f3'
    },
    twilight: {
        sky: '#2c3b6c',
        horizon: '#e39a6c',
        far: '#5a4a70',
        near: '#352d4c',
        forest: '#1a1729',
        cloud: '#8a7192',
        sun: '#ffb072',
        moon: '#f2e8d2',
        fog: '#b29ba3',
        rain: '#a2a9c2',
        snow: '#eef0f6'
    },
    day: {
        sky: '#4f8fd6',
        horizon: '#acd3ef',
        far: '#5d7898',
        near: '#3b5269',
        forest: '#1f3328',
        cloud: '#f2f5f8',
        sun: '#fff1b3',
        moon: '#f4f6fb',
        fog: '#d6dee5',
        rain: '#c9d8ea',
        snow: '#ffffff'
    }
};
const NAMES = Object.keys(SKY.day);

// The scene's colours for a daylight level (0 night – 1 day) and a condition's greyness and
// darkness, before the theme.
function rawColors(level, look) {
    const low = level < 0.5 ? SKY.night : SKY.twilight;
    const high = level < 0.5 ? SKY.twilight : SKY.day;
    const t = level < 0.5 ? level * 2 : (level - 0.5) * 2;
    const colors = {};
    NAMES.forEach(name => {
        let rgb = mix(parse(low[name]), parse(high[name]), t);
        if (name !== 'sun' && name !== 'moon') {
            const grey = luminance(rgb) > 0.2 ? 200 : Math.round(Math.pow(luminance(rgb), 1 / 2.2) * 255);
            rgb = mix(rgb, [grey, grey, grey, 1], look.grey);
            rgb = mix(rgb, [0, 0, 0, 1], look.dark);
        }
        colors[name] = rgb;
    });
    return colors;
}

const MIN_TONE = 0.35; // every colour moves at least this far towards the theme's page colour

// Whether the theme's text, focus and tiles stay readable on a background colour: the same
// thresholds tests/themes.js holds the theme to on its own page.
function readable(rgb, theme) {
    const c = theme.parsed;
    const surface = over(c.surface, rgb);
    const raised = over(c.raised, rgb);
    return (
        contrast(c.text, rgb) >= 7 &&
        contrast(c.muted, rgb) >= 4.5 &&
        contrast(c.accent, rgb) >= 4.5 &&
        contrast(over(c.focus, rgb), rgb) >= 3 &&
        contrast(c.text, surface) >= 7 &&
        contrast(c.muted, surface) >= 4.5 &&
        contrast(c.text, raised) >= 7 &&
        contrast(c.tileOnText, over(c.tileOn, rgb)) >= 4.5
    );
}

const PAPER_TINT = 0.75; // light themes: how much of the scene's own hue stays in a colour
const PAPER_LIGHTEST = 0.7; // and how far towards white the lightest parts go (never white)

// The darkest background a light theme's dark text, accent and focus stay readable on: its page
// colour darkened as far as the contrast rules allow.
function paperFloor(theme) {
    const base = theme.parsed.base;
    let near = 0;
    let far = 1;
    for (let i = 0; i < 12; i++) {
        const middle = (near + far) / 2;
        if (readable(mix(base, [0, 0, 0, 1], middle), theme)) near = middle;
        else far = middle;
    }
    return luminance(parse(hex(mix(base, [0, 0, 0, 1], near))));
}

// Light themes have little room below their page colour (their text is dark), so the scene is
// drawn in a band from the darkest readable tone up to a lighter paper tone instead. Within a
// scene its colours keep their order from dark to light, spread over the band (`spread`: the
// scene's darkest and lightest luminance, and how far up the band it reaches: less at night),
// with a tint of their own hue. The page stays readable on every point of the band.
function onPaper(rgb, theme, spread) {
    const base = theme.parsed.base;
    const low = theme.floor;
    const high = luminance(mix(base, [255, 255, 255, 1], PAPER_LIGHTEST));
    const position = spread.high > spread.low ? (luminance(rgb) - spread.low) / (spread.high - spread.low) : 0.5;
    const target = low + (high - low) * spread.reach * Math.pow(clamp(position, 0, 1), 0.6);
    const tinted = mix(base, rgb, PAPER_TINT);
    // Lighten (towards white) or darken (towards black) the tint to the target luminance.
    const towards = luminance(tinted) < target ? [255, 255, 255, 1] : [0, 0, 0, 1];
    let near = 0;
    let far = 1;
    for (let i = 0; i < 12; i++) {
        const middle = (near + far) / 2;
        const value = luminance(mix(tinted, towards, middle));
        if (towards[0] === 0 ? value > target : value < target) near = middle;
        else far = middle;
    }
    return mix(tinted, towards, far);
}

// A scene colour toned for the theme: on light themes placed on the paper band (onPaper); then
// moved towards the page colour, at least MIN_TONE on dark themes, and further until everything
// the dashboard draws on it stays readable.
function toned(rgb, theme, spread) {
    const base = theme.parsed.base;
    const paper = theme.light;
    const start = paper ? onPaper(rgb, theme, spread) : rgb;
    for (let step = paper ? 0 : MIN_TONE; step < 1; step += 0.05) {
        const candidate = parse(hex(mix(start, base, step))); // checked as drawn: rounded to #rrggbb
        if (readable(candidate, theme)) return candidate;
    }
    return base;
}

// The theme's colours, parsed once.
function themeColors(colors) {
    const parsed = {};
    Object.keys(colors).forEach(name => {
        parsed[name] = parse(colors[name]);
    });
    const theme = { parsed, light: luminance(parsed.base) > 0.4 };
    if (theme.light) theme.floor = paperFloor(theme);
    return theme;
}

// Everything the wallpaper draws for a scene and theme colours: CSS colours per layer, the
// cloud layers' and fog's opacity, the sun and moon (position in % of the screen, opacity), and
// precipitation (kind and opacity).
function render(scene, colors) {
    const look = LOOKS[scene.condition] || LOOKS.neutral;
    const light = scene.light;
    const theme = themeColors(colors);
    const raw = rawColors(light.level, look);
    // The landscape's range (not the sun, moon, rain or snow, which are accents on top of it).
    const lights = ['sky', 'horizon', 'far', 'near', 'forest', 'cloud', 'fog'].map(name => luminance(raw[name]));
    const spread = {
        low: Math.min.apply(null, lights),
        high: Math.max.apply(null, lights),
        reach: 0.7 + 0.3 * light.level // a light theme's night uses the lower part of the band
    };
    const css = {};
    NAMES.forEach(name => {
        css[name] = hex(toned(raw[name], theme, spread));
    });
    const sunUp = clamp(light.level * 2, 0, 1); // the sun shows from mid-dawn to mid-dusk
    const arc = clamp(light.arc, 0, 1);
    const precip = look.precip;
    return {
        condition: scene.condition,
        phase: light.phase,
        colors: css,
        clouds: look.clouds,
        fog: look.fog,
        sun: {
            x: Math.round((10 + 80 * arc) * 10) / 10,
            y: Math.round((60 - 44 * Math.sin(Math.PI * arc)) * 10) / 10,
            opacity: Math.round(look.sun * sunUp * 100) / 100
        },
        moon: { opacity: Math.round(look.sun * (1 - sunUp) * 100) / 100 },
        precip: precip
            ? { kind: precip, opacity: PRECIP_STRENGTH[scene.condition === 'storm' ? 'storm' : precip] }
            : null
    };
}

module.exports = {
    MODES,
    MODE_LABELS,
    MODE_NOTES,
    MAX_AGE_MS,
    TWILIGHT_MS,
    normalizeMode,
    conditionOf,
    sunTimes,
    daylight,
    parseOverride,
    sceneOf,
    render,
    readable,
    themeColors,
    contrast,
    parse
};
