/* The Home wallpaper as pure functions: which scene the weather and daylight call for, and its
   colours for the selected theme. No DOM; js/components/Wallpaper.jsx draws the result. */
'use strict';

const Moon = require('./moon.js');
const Weather = require('./weather.js');

const MODES = ['off', 'static', 'animated'];
const MODE_LABELS = { off: 'Off', static: 'Static', animated: 'Animated' };
const EFFECTS = {
    subtle: { rain: 0.12, snow: 0.18, storm: 0.16, windows: 0.102, drift: [640, 420] },
    balanced: { rain: 0.3, snow: 0.4, storm: 0.4, windows: 0.45, drift: [300, 180] },
    vivid: { rain: 0.45, snow: 0.6, storm: 0.55, windows: 0.7, drift: [180, 90] }
};
const INTENSITIES = Object.keys(EFFECTS);
const normalizeIntensity = value => (INTENSITIES.indexOf(value) >= 0 ? value : 'balanced');
const LANDSCAPES = ['forest', 'city', 'lake'];
const LANDSCAPE_LABELS = { forest: 'Forest', city: 'Cityscape', lake: 'Lakeside' };
const DETAILS = {
    forest: ['Pine ridges and a woodland cabin', 'Swaying pines, birds and summer fireflies'],
    city: ['A skyline that lights up at dusk', 'Changing windows, rooftop lights and passing cars'],
    lake: ['Mountains, pine islands and a lakeside cabin', 'Rippling reflections, morning mist and birds']
};
const CHOICES = [{ mode: 'off', landscape: null, detail: "The theme's own background" }];
LANDSCAPES.forEach(landscape => {
    CHOICES.push(
        { mode: 'static', landscape, detail: DETAILS[landscape][0] },
        { mode: 'animated', landscape, detail: DETAILS[landscape][1] }
    );
});
// "Off", or "Forest · Animated".
const describe = settings => {
    const mode = normalizeMode(settings.wallpaperMode);
    return mode === 'off'
        ? MODE_LABELS.off
        : LANDSCAPE_LABELS[normalizeLandscape(settings.wallpaperScene)] + ' · ' + MODE_LABELS[mode];
};
const normalizeMode = value => (MODES.indexOf(value) >= 0 ? value : 'off');
const normalizeLandscape = value => (LANDSCAPES.indexOf(value) >= 0 ? value : 'forest');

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

// How each condition looks: opacity of two sparse cloud bands (back to front, 0–1), how much of
// the sun or moon shows, precipitation, and how grey and dark the sky is. Fog (codes 45 and 48)
// is a greyer, quieter sky with fewer clouds.
const LOOKS = {
    clear: { clouds: [0, 0.16], sun: 1, precip: null, grey: 0, dark: 0 },
    partly: { clouds: [0.22, 0.14], sun: 0.85, precip: null, grey: 0.15, dark: 0 },
    overcast: { clouds: [0.28, 0.2], sun: 0.15, precip: null, grey: 0.6, dark: 0.1 },
    fog: { clouds: [0.16, 0.08], sun: 0.25, precip: null, grey: 0.5, dark: 0 },
    rain: { clouds: [0.28, 0.2], sun: 0, precip: 'rain', grey: 0.65, dark: 0.15 },
    snow: { clouds: [0.22, 0.16], sun: 0.1, precip: 'snow', grey: 0.55, dark: 0 },
    storm: { clouds: [0.3, 0.22], sun: 0, precip: 'rain', grey: 0.7, dark: 0.4 },
    neutral: { clouds: [0.1, 0.08], sun: 0.5, precip: null, grey: 0.3, dark: 0 }
};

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

// "?scene=rain,dusk" (or "?scene=rain,dusk,city") in the browser preview: a fixed condition,
// phase and landscape for checking a scene. Without a landscape, the one chosen in Settings.
function parseOverride(search) {
    const match = /[?&]scene=([a-z]+)(?:,([a-z]+))?(?:,([a-z]+))?/.exec(String(search || ''));
    if (!match || !LOOKS[match[1]]) return null;
    const override = { condition: match[1], phase: PHASE_LIGHT[match[2]] ? match[2] : 'day' };
    if (LANDSCAPES.indexOf(match[3]) >= 0) override.landscape = match[3];
    return override;
}

// What the wallpaper shows: the weather condition (current conditions for the saved location,
// at most two hours old) and the daylight there. override: from parseOverride, for the preview.
function sceneOf(settings, weather, nowMs, override) {
    const landscape = normalizeLandscape(override && override.landscape ? override.landscape : settings.wallpaperScene);
    const forecast = settings.location && weather && weather.location === settings.location ? weather.forecast : null;
    const fresh =
        !override && forecast && typeof weather.fetchedAt === 'number' && nowMs - weather.fetchedAt <= MAX_AGE_MS;
    const current = (fresh && forecast.current) || {};
    const hour = (fresh && Weather.hoursFromNow(forecast, nowMs, 1)[0]) || {};
    const condition = override ? override.condition : conditionOf(current.code);
    const light = override ? PHASE_LIGHT[override.phase] : daylight(nowMs, forecast, fresh);
    const latitude = forecast && weather.place && weather.place.latitude;
    const local = forecast && Number.isFinite(forecast.utcOffset) ? new Date(nowMs + forecast.utcOffset * 1000) : null;
    const month = (local || new Date(nowMs)).getUTCMonth();
    const season = ['winter', 'spring', 'summer', 'autumn'][
        Math.floor(((month + 1 + (latitude < 0 ? 6 : 0)) % 12) / 3)
    ];
    const late = !override && local && local.getUTCHours() < 5 && light.phase === 'night';
    const wind = Number.isFinite(current.wind) ? current.wind : hour.wind;
    const speed = Number.isFinite(wind) ? clamp(wind, 0, 14) : 3;
    // Wind direction is where it comes from. Only the east-west component moves across the screen.
    const direction = Number.isFinite(hour.windDirection) ? -Math.sin((hour.windDirection * Math.PI) / 180) : -1;
    const moon = Moon.at(nowMs, latitude);
    return {
        landscape,
        condition,
        light,
        season,
        late: !!late,
        temperature: Number.isFinite(current.temperature) ? current.temperature : null,
        wind: { speed, across: Math.round(speed * direction * 10) / 10 },
        strength: precipitationStrength(current.code, hour.precipitation),
        moon: { fraction: Math.round(moon.fraction * 100) / 100, mirror: moon.mirror }
    };
}

// Keep the current weather code authoritative. The hourly amount refines moderate showers.
function precipitationStrength(code, amount) {
    if ([51, 53, 56, 61, 66, 71, 77, 80, 85].includes(code)) return 0.65;
    if ([65, 67, 75, 82, 86, 96, 99].includes(code)) return 1.3;
    if (Number.isFinite(amount) && amount > 0) return clamp(0.8 + amount / 5, 0.8, 1.3);
    return 1;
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

// OKLCH (lightness, chroma, hue): toning and blending in it changes lightness and colourfulness
// without the muddy greys that mixing two RGB colours gives.
const toLinear = value => {
    const c = value / 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
};
const toByte = value => 255 * (value <= 0.0031308 ? 12.92 * value : 1.055 * Math.pow(value, 1 / 2.4) - 0.055);
function oklch(rgb) {
    const r = toLinear(rgb[0]);
    const g = toLinear(rgb[1]);
    const b = toLinear(rgb[2]);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
    const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
    return {
        L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
        C: Math.sqrt(A * A + B * B),
        h: Math.atan2(B, A)
    };
}
function linearOf(L, C, h) {
    const A = C * Math.cos(h);
    const B = C * Math.sin(h);
    const l = Math.pow(L + 0.3963377774 * A + 0.2158037573 * B, 3);
    const m = Math.pow(L - 0.1055613458 * A - 0.0638541728 * B, 3);
    const s = Math.pow(L - 0.0894841775 * A - 1.291485548 * B, 3);
    return [
        4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
        -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
        -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s
    ];
}
const inGamut = linear => linear.every(value => value >= -0.0005 && value <= 1.0005);
// An OKLCH colour as RGB, with its chroma reduced until it fits the screen's colours.
function rgbOf(color) {
    const L = clamp(color.L, 0, 1);
    let C = Math.max(0, color.C);
    if (!inGamut(linearOf(L, C, color.h))) {
        let low = 0;
        let high = C;
        for (let i = 0; i < 14; i++) {
            const middle = (low + high) / 2;
            if (inGamut(linearOf(L, middle, color.h))) low = middle;
            else high = middle;
        }
        C = low;
    }
    return linearOf(L, C, color.h)
        .map(value => clamp(toByte(clamp(value, 0, 1)), 0, 255))
        .concat(1);
}
// Between two OKLCH colours (in Lab, so hues blend without passing through grey).
function blend(a, b, t) {
    const A = a.C * Math.cos(a.h) + (b.C * Math.cos(b.h) - a.C * Math.cos(a.h)) * t;
    const B = a.C * Math.sin(a.h) + (b.C * Math.sin(b.h) - a.C * Math.sin(a.h)) * t;
    return { L: a.L + (b.L - a.L) * t, C: Math.sqrt(A * A + B * B), h: Math.atan2(B, A) };
}

// The scene's own colours at night, twilight and day, before the theme tones them down.
const SKY = {
    night: {
        sky: '#0c1631',
        horizon: '#24335a',
        far: '#18223d',
        near: '#10182b',
        front: '#080d18',
        windows: '#ffd27a',
        cloud: '#2b3653',
        sun: '#ffcf7a',
        moon: '#e3e9f6',
        rain: '#8ea4c6',
        snow: '#dfe7f3'
    },
    twilight: {
        sky: '#2c3b6c',
        horizon: '#e88fa0', // rose rather than orange: darkened, orange turns brown
        far: '#5a4a70',
        near: '#352d4c',
        front: '#1a1729',
        windows: '#ffc66e',
        cloud: '#8a7192',
        sun: '#ffb072',
        moon: '#f2e8d2',
        rain: '#a2a9c2',
        snow: '#eef0f6'
    },
    day: {
        sky: '#4f8fd6',
        horizon: '#acd3ef',
        far: '#5d7898',
        near: '#3b5269',
        front: '#1f3328',
        windows: '#f2d9a0',
        cloud: '#eef3fa',
        sun: '#fff1b3',
        moon: '#f4f6fb',
        rain: '#c9d8ea',
        snow: '#ffffff'
    }
};
// The city's buildings in place of the forest's ridges and trees: cooler, greyer and, in front,
// without the forest's green.
const CITY = {
    night: { far: '#1c2440', near: '#121a30', front: '#0a0f1c' },
    twilight: { far: '#4d4867', near: '#302c48', front: '#1a1828' },
    day: { far: '#6f8199', near: '#45566c', front: '#252e3b' }
};
const NAMES = Object.keys(SKY.day);
const paletteOf = (landscape, phase) =>
    landscape === 'city' ? Object.assign({}, SKY[phase], CITY[phase]) : SKY[phase];

// Colours that take their hue from the sky (with at least this share of its colourfulness), so
// clouds, rain and snow are never colourless grey.
const SKY_TINTED = { cloud: 0.35, rain: 0.45, snow: 0.25 };

// The scene's colours (OKLCH) for a daylight level (0 night – 1 day) and a condition's greyness
// and darkness, before the theme. Grey weather lowers colourfulness and lightness but keeps the
// hue: slate rather than mud.
function rawColors(level, look, landscape) {
    const low = paletteOf(landscape, level < 0.5 ? 'night' : 'twilight');
    const high = paletteOf(landscape, level < 0.5 ? 'twilight' : 'day');
    const t = level < 0.5 ? level * 2 : (level - 0.5) * 2;
    const colors = {};
    NAMES.forEach(name => {
        const color = blend(oklch(parse(low[name])), oklch(parse(high[name])), t);
        if (name !== 'sun' && name !== 'moon' && name !== 'windows') {
            color.C *= 1 - look.grey * 0.65;
            color.L *= 1 - look.dark * 0.5;
        }
        colors[name] = color;
    });
    Object.keys(SKY_TINTED).forEach(name => {
        colors[name].h = colors.sky.h;
        colors[name].C = Math.max(colors[name].C, colors.sky.C * SKY_TINTED[name]);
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

const PAPER_CHROMA = 0.8; // light themes: how much of the scene's colourfulness stays
const PAPER_LIGHTEST = 0.7; // and how far towards white the lightest parts go (never white)
const CHROMA_FADE = 0.45; // how much colourfulness fades as a colour is toned to the page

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
// with their own hue. The page stays readable on every point of the band.
function onPaper(color, theme, spread) {
    const low = theme.floor;
    const high = luminance(mix(theme.parsed.base, [255, 255, 255, 1], PAPER_LIGHTEST));
    const own = luminance(rgbOf(color));
    const position = spread.high > spread.low ? (own - spread.low) / (spread.high - spread.low) : 0.5;
    const target = low + (high - low) * spread.reach * Math.pow(clamp(position, 0, 1), 0.6);
    const C = color.C * PAPER_CHROMA;
    let near = 0;
    let far = 1;
    for (let i = 0; i < 16; i++) {
        const middle = (near + far) / 2;
        if (luminance(rgbOf({ L: middle, C, h: color.h })) < target) near = middle;
        else far = middle;
    }
    return { L: far, C, h: color.h };
}

// A scene colour (OKLCH) toned for the theme: on light themes placed on the paper band
// (onPaper); then its lightness moved towards the page colour's, at least MIN_TONE on dark
// themes and further until everything the dashboard draws on it stays readable, keeping its hue
// and most of its colourfulness. Returns RGB.
function toned(color, theme, spread) {
    const paper = theme.light;
    const start = paper ? onPaper(color, theme, spread) : color;
    const page = theme.base;
    for (let step = paper ? 0 : MIN_TONE; step <= 1.0001; step += 0.05) {
        const candidate = parse(
            hex(rgbOf({ L: start.L + (page.L - start.L) * step, C: start.C * (1 - step * CHROMA_FADE), h: start.h }))
        ); // checked as drawn: rounded to #rrggbb
        if (readable(candidate, theme)) return candidate;
    }
    return theme.parsed.base;
}

// Bring the sky closer to the page without mixing in the page's hue (which can turn a blue
// sky grey/brown). Check the rounded colour too, including on tightly constrained light themes.
function quietSky(value, theme, amount) {
    const own = oklch(parse(value));
    for (let step = amount; step > 0; step -= 0.025) {
        const candidate = parse(
            hex(
                rgbOf({
                    L: own.L + (theme.base.L - own.L) * step,
                    C: own.C * (1 - step * 0.2),
                    h: own.h
                })
            )
        );
        if (readable(candidate, theme)) return hex(candidate);
    }
    return value;
}

// A near-white cloud toned independently can become DARKER than its blue sky. Derive the
// cloud from the final sky instead: a small lightness lift with the same hue and most chroma.
// Cloud opacity controls the weather hint; it never turns the sky into a grey shadow.
function cloudTint(sky, theme) {
    const own = oklch(parse(sky));
    for (let lift = 0.055; lift >= 0.005; lift -= 0.005) {
        const candidate = parse(hex(rgbOf({ L: own.L + lift, C: own.C * 0.85, h: own.h })));
        if (luminance(candidate) > luminance(parse(sky)) && readable(candidate, theme)) return hex(candidate);
    }
    return sky;
}

// The theme's colours, parsed once.
function themeColors(colors) {
    const parsed = {};
    Object.keys(colors).forEach(name => {
        parsed[name] = parse(colors[name]);
    });
    const theme = { parsed, base: oklch(parsed.base), light: luminance(parsed.base) > 0.4 };
    if (theme.light) theme.floor = paperFloor(theme);
    return theme;
}

// Small transparent details can use brighter ink than the opaque scene. Limit the
// blended pixel (including overlapping flakes) against the dashboard contrast rules.
function accentInk(theme, background, ink, opacity) {
    const target = parse(ink);
    for (let step = 20; step > 0; step--) {
        const tint = hex(mix(background, target, step / 20));
        const pixel = mix(background, parse(tint), opacity).map(Math.round);
        if (readable(pixel, theme)) return tint;
    }
    return hex(background);
}

function precipitation(theme, css, kind, opacity, intensity) {
    if (intensity === 'subtle') return { kind, opacity, color: css[kind] };
    // Leave headroom for cool highlights on dark themes and blue shadows on light ones.
    const base = theme.light ? [255, 255, 255] : [0, 0, 0];
    for (const name of ['sky', 'horizon']) {
        css[name] = hex(mix(parse(css[name]), base, theme.light ? 0.45 : 0.18));
    }
    const sky = parse(css.sky);
    const horizon = mix(sky, parse(css.horizon), 0.45);
    const cloud = mix(sky, parse(cloudTint(css.sky, theme)), 0.3);
    const limit = theme.light ? Math.min : Math.max;
    const background = sky.map((v, i) => limit(v, horizon[i], cloud[i]));
    const snow = kind === 'snow';
    const ink = theme.light ? '#284973' : snow ? '#f5faff' : '#b5dbff';
    const farOpacity = snow ? opacity * 0.45 : 0;
    // Both levels use the same tint so increasing intensity always increases
    // contrast. Storms share the rain tile but have a stronger opacity.
    const peak = snow ? EFFECTS.vivid.snow + (1 - EFFECTS.vivid.snow) * EFFECTS.vivid.snow * 0.45 : EFFECTS.vivid.storm;
    const color = accentInk(theme, background, ink, peak);
    return { kind, opacity, color, farOpacity };
}

// Everything the wallpaper draws for a scene and theme colours: CSS colours per layer, the
// cloud bands' opacity, the sun and moon (position in % of the screen, opacity), and
// precipitation (kind and opacity).
function render(scene, colors, intensity) {
    const level = normalizeIntensity(intensity);
    const effects = EFFECTS[level];
    const look = LOOKS[scene.condition] || LOOKS.neutral;
    const light = scene.light;
    const theme = themeColors(colors);
    const raw = rawColors(light.level, look, scene.landscape);
    if (scene.landscape !== 'city') {
        const foliage = { winter: '#42586b', spring: '#416d46', summer: '#18513c', autumn: '#954721' };
        if (foliage[scene.season]) {
            const seasonal = blend(raw.front, oklch(parse(foliage[scene.season])), light.level * 0.85);
            raw.front = { ...seasonal, L: raw.front.L };
        }
        if (light.phase === 'dawn') raw.horizon = blend(raw.horizon, oklch(parse('#fc9ab1')), 0.6);
    }
    // The landscape's range (not the sun, moon, rain or snow, which are accents on top of it).
    const lights = ['sky', 'horizon', 'far', 'near', 'front', 'cloud'].map(name => luminance(rgbOf(raw[name])));
    const spread = {
        low: Math.min.apply(null, lights),
        high: Math.max.apply(null, lights),
        reach: 0.7 + 0.3 * light.level // a light theme's night uses the lower part of the band
    };
    const css = {};
    NAMES.forEach(name => {
        css[name] = hex(toned(raw[name], theme, spread));
    });
    css.sky = quietSky(css.sky, theme, 0.3);
    css.horizon = quietSky(css.horizon, theme, 0.4);
    const strength = scene.strength || 1;
    const opacity = Math.min(effects[scene.condition] * strength, EFFECTS.vivid[scene.condition]);
    const precip = look.precip ? precipitation(theme, css, look.precip, opacity, level) : null;
    css.cloud = cloudTint(css.sky, theme);
    const sunUp = clamp(light.level * 2, 0, 1); // the sun shows from mid-dawn to mid-dusk
    const arc = clamp(light.arc, 0, 1);
    const city = scene.landscape === 'city';
    // Give the windows a consistent backing. The sky can be much lighter than
    // the facades, so checking daytime panes against it washes out their colour.
    if (city && !theme.light) {
        css.far = hex(mix(parse(css.far), [2, 6, 12], 0.56));
        css.near = hex(mix(parse(css.near), [2, 6, 12], 0.6));
        css.front = hex(mix(parse(css.front), [2, 6, 12], 0.7));
    }
    const dayLights = 0.78 + look.grey * 0.22;
    const windows = city ? (scene.late ? 0.65 : 1 - light.level * (1 - dayLights)) * effects.windows : 0;
    const clear = scene.condition === 'clear' || scene.condition === 'partly';
    const cold = scene.condition === 'snow' || (scene.temperature !== null && scene.temperature < 8);
    const night = light.phase === 'night';
    const detail = { subtle: 0.38, balanced: 0.74, vivid: 1 }[level];
    const facade = parse(css.far);
    const windowColor =
        !windows || level === 'subtle'
            ? css.windows
            : accentInk(
                  theme,
                  night ? parse(css.sky) : facade,
                  theme.light ? '#fffaaf' : '#ffac35',
                  EFFECTS.vivid.windows
              );
    return {
        landscape: scene.landscape || 'forest',
        condition: scene.condition,
        phase: light.phase,
        colors: css,
        clouds: look.clouds,
        sun: {
            x: Math.round((10 + 80 * arc) * 10) / 10,
            y: Math.round((60 - 44 * Math.sin(Math.PI * arc)) * 10) / 10,
            opacity: Math.round(look.sun * sunUp * 100) / 100
        },
        moon:
            sunUp < 1 && look.sun
                ? { ...scene.moon, opacity: Math.round(look.sun * (1 - sunUp) * 100) / 100 }
                : { opacity: 0 },
        detail,
        strength,
        wind: scene.wind,
        occupancy: !city ? 0 : scene.late ? 0.42 : 1 - light.level * (0.63 - look.grey * 0.5),
        stars: night && clear ? detail * look.sun : 0,
        mist: !city && (scene.condition === 'fog' || (light.phase === 'dawn' && !precip)),
        birds: !city && clear && !night,
        fireflies:
            scene.landscape === 'forest' &&
            scene.season === 'summer' &&
            clear &&
            !scene.late &&
            (night || light.phase === 'dusk') &&
            (scene.temperature === null || scene.temperature >= 15),
        smoke: cold || (!city && light.level < 1 && scene.season !== 'summer'),
        cabin: (1 - light.level) * detail,
        highlight: accentInk(theme, parse(css.sky), theme.light ? '#365273' : '#f6faff', 0.55),
        warm: accentInk(theme, parse(css.front), theme.light ? '#a65722' : '#ffb754', 0.8),
        windows,
        windowColor,
        coolWindow: city ? accentInk(theme, facade, theme.light ? '#ffffff' : '#abdfff', EFFECTS.vivid.windows) : null,
        precip
    };
}

module.exports = {
    MODES,
    MODE_LABELS,
    INTENSITIES,
    EFFECTS,
    normalizeIntensity,
    CHOICES,
    describe,
    LANDSCAPES,
    LANDSCAPE_LABELS,
    normalizeLandscape,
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
