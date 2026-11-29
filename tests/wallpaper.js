'use strict';
// The Home wallpaper's scene rules (js/wallpaper.js): modes, weather codes, daylight at the
// weather location, fallbacks, and readability of the dashboard on every scene colour.
const assert = require('assert');
const Wallpaper = require('../js/wallpaper.js');
const Themes = require('../js/themes.js');

// ---------- modes ----------
assert.deepStrictEqual(Wallpaper.MODES, ['off', 'static', 'animated']);
assert.strictEqual(Wallpaper.normalizeMode('animated'), 'animated');
['', 'video', null, undefined, 3, { mode: 'static' }].forEach(value =>
    assert.strictEqual(Wallpaper.normalizeMode(value), 'off', 'unknown or corrupt modes are Off')
);

// ---------- weather codes ----------
const conditions = {
    clear: [0, 1],
    partly: [2],
    overcast: [3],
    fog: [45, 48],
    rain: [51, 55, 61, 65, 66, 67, 80, 82],
    snow: [71, 75, 77, 85, 86],
    storm: [95, 96, 99],
    neutral: [4, 100, -1, null, undefined, NaN, '0']
};
Object.keys(conditions).forEach(condition =>
    conditions[condition].forEach(code =>
        assert.strictEqual(Wallpaper.conditionOf(code), condition, 'code ' + code + ' is ' + condition)
    )
);

// ---------- daylight at the weather location ----------
// A place nine hours ahead of UTC, so the TV's own time zone never matters: every time below is
// built in UTC.
const OFFSET = 9 * 3600;
const at = (date, time) => Date.parse(date + 'T' + time + ':00Z') - OFFSET * 1000; // place-local → ms
const forecast = (extra, current) =>
    Object.assign(
        {
            utcOffset: OFFSET,
            current: Object.assign({ code: 0, isDay: true }, current),
            daily: [
                { date: '2026-11-28', sunrise: '2026-11-28T06:30', sunset: '2026-11-28T16:30' },
                { date: '2026-11-29', sunrise: '2026-11-29T06:31', sunset: '2026-11-29T16:29' }
            ]
        },
        extra
    );
const light = time => Wallpaper.daylight(at('2026-11-28', time), forecast(), true);
assert.deepStrictEqual(light('03:00'), { level: 0, phase: 'night', arc: -0.05 });
assert.strictEqual(light('06:00').phase, 'night', 'dawn starts half an hour before sunrise');
assert.strictEqual(light('06:15').phase, 'dawn');
assert.strictEqual(light('06:15').level, 0.25);
assert.strictEqual(light('06:30').level, 0.5, 'sunrise is the middle of dawn');
assert.strictEqual(light('07:00').phase, 'day');
assert.strictEqual(light('11:30').arc, 0.5, 'the sun is highest halfway through the day');
assert.strictEqual(light('16:30').phase, 'dusk');
assert.strictEqual(light('16:45').level, 0.25);
assert.strictEqual(light('17:00').phase, 'night');
assert.strictEqual(
    Wallpaper.daylight(at('2026-11-29', '06:31'), forecast(), true).level,
    0.5,
    "after midnight the place's new date is used"
);
const sun = Wallpaper.sunTimes(forecast(), at('2026-11-28', '12:00'));
assert.strictEqual(new Date(sun.sunrise).toISOString(), '2026-11-27T21:30:00.000Z', 'place time minus its offset');

// Without sun times for today (polar day or night, an old forecast): a fresh day/night flag,
// then a neutral twilight rather than invented daylight.
const polar = forecast({ daily: [{ date: '2026-11-28', sunrise: null, sunset: null }] }, { isDay: false });
assert.strictEqual(Wallpaper.sunTimes(polar, at('2026-11-28', '12:00')), null);
assert.strictEqual(Wallpaper.daylight(at('2026-11-28', '12:00'), polar, true).phase, 'night');
assert.strictEqual(Wallpaper.daylight(at('2026-11-28', '12:00'), polar, false).phase, 'twilight');
assert.strictEqual(
    Wallpaper.daylight(at('2026-11-28', '12:00'), forecast({ utcOffset: undefined }, { isDay: undefined }), true).phase,
    'twilight',
    'no offset and no flag: twilight'
);
assert.strictEqual(
    Wallpaper.sunTimes(
        forecast({ daily: [{ date: '2026-11-28', sunrise: '2026-11-28T18:00', sunset: '2026-11-28T06:00' }] }),
        at('2026-11-28', '12:00')
    ),
    null,
    'a sunset before sunrise is not used'
);

// ---------- the scene ----------
const now = at('2026-11-28', '12:00');
const settings = { location: 'Vilnius' };
const weather = (extra, current) =>
    Object.assign({ location: 'Vilnius', fetchedAt: now - 60000, forecast: forecast({}, current) }, extra);
assert.deepStrictEqual(Wallpaper.sceneOf(settings, weather({}, { code: 63 }), now), {
    landscape: 'forest',
    condition: 'rain',
    light: { level: 1, phase: 'day', arc: 0.55 } // noon is 5.5 of the day's 10 hours of light
});
assert.strictEqual(
    Wallpaper.sceneOf(settings, weather({ fetchedAt: now - Wallpaper.MAX_AGE_MS }, { code: 63 }), now).condition,
    'rain',
    'conditions two hours old still count'
);
const stale = Wallpaper.sceneOf(settings, weather({ fetchedAt: now - Wallpaper.MAX_AGE_MS - 1 }, { code: 63 }), now);
assert.strictEqual(stale.condition, 'neutral', 'older conditions give a neutral sky');
assert.strictEqual(stale.light.phase, 'day', 'sunrise and sunset do not go stale');
assert.strictEqual(
    Wallpaper.sceneOf({ location: 'Riga' }, weather({}, { code: 63 }), now).condition,
    'neutral',
    "a changed location stops using the previous location's weather at once"
);
assert.deepStrictEqual(Wallpaper.sceneOf({ location: '' }, weather({}, { code: 63 }), now), {
    landscape: 'forest',
    condition: 'neutral',
    light: { level: 0.5, phase: 'twilight', arc: 0.5 }
});
assert.strictEqual(Wallpaper.sceneOf(settings, null, now).condition, 'neutral');
assert.strictEqual(Wallpaper.sceneOf(settings, weather({ forecast: null }), now).condition, 'neutral', 'still loading');

// The landscape: Forest unless the city is chosen; unknown values are the forest.
assert.strictEqual(Wallpaper.sceneOf({ ...settings, wallpaperScene: 'city' }, weather(), now).landscape, 'city');
['', 'beach', null, 7].forEach(value => assert.strictEqual(Wallpaper.normalizeLandscape(value), 'forest'));
assert.strictEqual(Wallpaper.describe({ wallpaperMode: 'animated', wallpaperScene: 'city' }), 'Cityscape · Animated');
assert.strictEqual(Wallpaper.describe({ wallpaperMode: 'static' }), 'Forest · Static');
assert.strictEqual(Wallpaper.describe({ wallpaperMode: 'off', wallpaperScene: 'city' }), 'Off');
assert.deepStrictEqual(
    Wallpaper.CHOICES.map(choice => choice.mode + ' ' + choice.landscape),
    ['off null', 'static forest', 'animated forest', 'static city', 'animated city'],
    'Settings offers Off, then each landscape still and moving'
);

// The browser preview's fixed scenes.
assert.deepStrictEqual(Wallpaper.parseOverride('?scene=snow,dusk'), { condition: 'snow', phase: 'dusk' });
assert.deepStrictEqual(Wallpaper.parseOverride('?a=1&scene=storm'), { condition: 'storm', phase: 'day' });
assert.strictEqual(Wallpaper.parseOverride('?scene=lightning,night'), null);
assert.deepStrictEqual(Wallpaper.parseOverride('?scene=rain,night,city'), {
    condition: 'rain',
    phase: 'night',
    landscape: 'city'
});
assert.strictEqual(
    Wallpaper.sceneOf({ wallpaperScene: 'forest' }, null, now, { condition: 'clear', phase: 'day', landscape: 'city' })
        .landscape,
    'city',
    'a preview scene can pick the landscape'
);
assert.strictEqual(Wallpaper.parseOverride(''), null);
assert.deepStrictEqual(Wallpaper.sceneOf({}, null, now, { condition: 'fog', phase: 'night' }).condition, 'fog');

// ---------- drawing ----------
const draw = (condition, phase, landscape) =>
    Wallpaper.render(Wallpaper.sceneOf({}, null, now, { condition, phase, landscape }), Themes.get('midnight').colors);
assert.strictEqual(draw('clear', 'day').precip, null);
assert.deepStrictEqual(draw('rain', 'day').precip, { kind: 'rain', opacity: 0.12 });
assert.deepStrictEqual(draw('snow', 'night').precip, { kind: 'snow', opacity: 0.18 });
assert.strictEqual(draw('storm', 'dusk').precip.kind, 'rain', 'storms rain, without flashes');
assert.strictEqual(draw('neutral', 'day').precip, null, 'unknown weather has no precipitation');
assert.strictEqual(draw('clear', 'night').sun.opacity, 0);
assert(draw('clear', 'night').moon.opacity > 0.9);
assert(draw('clear', 'day').sun.opacity > 0.9);
assert.strictEqual(draw('rain', 'day').sun.opacity, 0, 'no sun through rain');
assert(
    draw('overcast', 'day').clouds.every((cover, index) => cover > draw('clear', 'day').clouds[index]),
    'overcast strengthens the sparse clouds without filling the dashboard'
);
assert.strictEqual(draw('fog', 'day').fog, undefined, 'fog is a quieter sky, not a separate layer');
assert(draw('fog', 'day').clouds[0] < draw('overcast', 'day').clouds[0], 'with fewer clouds than overcast');
assert.strictEqual(draw('clear', 'dawn').sun.x, 10, 'the sun rises on the left');
assert.strictEqual(draw('clear', 'dusk').sun.x, 90, 'and sets on the right');
assert.strictEqual(draw('clear', 'night').windows, 0, 'the forest has no windows');
assert.strictEqual(draw('clear', 'night', 'city').windows, 0.85, 'city windows are lit at night');
assert.strictEqual(draw('clear', 'day', 'city').windows, 0, 'and dark by day');
assert(draw('clear', 'dusk', 'city').windows > 0, 'and come on at dusk');
assert.notStrictEqual(draw('clear', 'day', 'city').colors.front, draw('clear', 'day').colors.front, 'city colours');

const brightness = rgb =>
    rgb.slice(0, 3).reduce((sum, value, index) => {
        const channel = value / 255;
        const linear = channel <= 0.04045 ? channel / 12.92 : Math.pow((channel + 0.055) / 1.055, 2.4);
        return sum + linear * [0.2126, 0.7152, 0.0722][index];
    }, 0);

// Every scene colour, for every theme, landscape, phase and condition, keeps the dashboard as
// readable as the theme's own page (text 7:1, secondary and accent 4.5:1, focus 3:1, tiles and
// cards).
let checked = 0;
Themes.themes.forEach(theme => {
    const parsed = Wallpaper.themeColors(theme.colors);
    Wallpaper.LANDSCAPES.forEach(landscape =>
        ['night', 'dawn', 'day', 'dusk', 'twilight'].forEach(phase =>
            Object.keys(conditions).forEach(condition => {
                const scene = Wallpaper.sceneOf({}, null, now, { condition, phase, landscape });
                const drawn = Wallpaper.render(scene, theme.colors);
                const sky = Wallpaper.parse(drawn.colors.sky);
                const cloud = Wallpaper.parse(drawn.colors.cloud);
                const where = [theme.id, landscape, condition, phase].join(' ');
                assert(brightness(cloud) >= brightness(sky), where + ': clouds must not paint dirty shadows');
                if (!parsed.light && sky[2] - sky[0] > 30)
                    assert(cloud[2] - cloud[0] >= (sky[2] - sky[0]) * 0.6, where + ': clouds keep the blue sky tint');
                assert(
                    drawn.clouds.every(opacity => opacity <= 0.3),
                    where + ': clouds stay a quiet accent'
                );
                Object.keys(drawn.colors).forEach(name => {
                    checked++;
                    const where = [theme.id, landscape, condition, phase].join(' ');
                    assert(
                        Wallpaper.readable(Wallpaper.parse(drawn.colors[name]), parsed),
                        where + ': ' + name + ' ' + drawn.colors[name] + ' is not readable'
                    );
                });
            })
        )
    );
});

// And the scene stays visible: clouds and the front layer apart on every theme and landscape by
// day and night, including light themes, whose dark text leaves little room below their page.
Themes.themes.forEach(theme =>
    Wallpaper.LANDSCAPES.forEach(landscape =>
        ['day', 'night'].forEach(phase => {
            const scene = Wallpaper.sceneOf({}, null, now, { condition: 'clear', phase, landscape });
            const c = Wallpaper.render(scene, theme.colors).colors;
            const where = [theme.id, landscape, phase].join(' ');
            const apart = Wallpaper.contrast(Wallpaper.parse(c.cloud), Wallpaper.parse(c.front));
            assert(apart >= 1.04, where + ': clouds and front are almost the same (' + apart.toFixed(3) + ')');
            if (theme.light)
                assert(c.sky !== theme.colors.base && c.front !== c.sky, where + ': the landscape is drawn');
        })
    )
);

console.log('Wallpaper tests passed (' + checked + ' scene colours checked)');

// Component lifecycle: refreshing weather while hidden must not restart background work.
async function checkBitmaps(window) {
    const { createBitmapCache, sceneSvg, ART } = window.wallpaperRendering;
    let cloudCount = 0;
    ART.clouds.forEach(band => {
        const source = decodeURIComponent(band.image.slice(band.image.indexOf(',') + 1, -2));
        const mask = new window.DOMParser().parseFromString(source, 'image/svg+xml');
        assert.strictEqual(mask.querySelector('parsererror'), null, 'cloud masks remain valid SVG');
        assert.strictEqual(
            mask.querySelectorAll('filter, circle, ellipse').length,
            0,
            'wisps use smooth paths without blur'
        );
        cloudCount += mask.querySelectorAll('path').length / 3; // seamless copies either side
        assert(band.height < 10, 'each moving cloud texture remains narrow');
    });
    assert(cloudCount <= 3, 'only three wisps across both bands');
    const control = require('./wallpaper-canvas.js')(window, true);
    const cache = createBitmapCache(window);
    const scene = draw('clear', 'day');
    const city = draw('rain', 'night', 'city');
    const svg = sceneSvg(city, 1920, 1080);
    const xml = new window.DOMParser().parseFromString(svg, 'image/svg+xml');
    assert.strictEqual(xml.querySelector('parsererror'), null, 'composed scenery is valid SVG');
    const scenery = xml.querySelector('[data-scenery]');
    assert(scenery, 'minimal scenery has its own group');
    assert(+scenery.getAttribute('y') >= 1080 * 0.8, 'the upper 80% stays free of scenery');
    assert.strictEqual(
        +scenery.getAttribute('y') + +scenery.getAttribute('height'),
        1080,
        'scenery ends at the bottom'
    );
    assert.strictEqual(scenery.getAttribute('overflow'), 'hidden', 'scenery cannot escape the bottom strip');
    assert(scenery.querySelectorAll('rect').length > 0, 'city lights stay within the bottom strip');
    assert.strictEqual(xml.querySelector('#fog'), null, 'no extra fog band across the dashboard');
    assert.strictEqual(xml.querySelectorAll('mask, filter, image').length, 0, 'no nested masks or image decoding');
    const first = cache.load(scene, 1920, 1080);
    const obsolete = control.images[0];
    const second = cache.load(city, 1920, 1080);
    assert.strictEqual(await first.promise, null, 'superseded rasterization is cancelled');
    assert.strictEqual(obsolete.src, '', 'cancelled image releases its decoded source');
    control.images[1].onload();
    const canvas = await second.promise;
    assert.strictEqual(canvas.width, 1920);
    assert.strictEqual(control.images[1].src, '', 'successful decode releases its SVG image');
    assert.strictEqual(await cache.load(city, 1920, 1080).promise, canvas, 'cache hit returns the same bitmap');
    assert.strictEqual(control.images.length, 2, 'cache hit does not decode an image');
    window.document.body.appendChild(canvas);
    const next = cache.load(scene, 1280, 720);
    control.images[2].onload();
    const replacement = await next.promise;
    assert.strictEqual(canvas.width, 1920, 'a visible outgoing bitmap survives until its presenter releases it');
    canvas.remove();
    cache.release(canvas);
    assert.strictEqual(canvas.width, 0, 'retired bitmap backing store is released');
    cache.release(replacement);
    assert.strictEqual(replacement.width, 1280, 'the current cached bitmap survives a Home unmount');
    const cancelled = cache.load(city, 1280, 720);
    cancelled.cancel();
    assert.strictEqual(await cancelled.promise, null);
    const bad = cache.load(city, 1280, 720);
    control.images[4].onerror();
    assert((await bad.promise).error, 'decode errors reach the component fallback');
    const retry = cache.load(city, 1280, 720);
    const getContext = window.HTMLCanvasElement.prototype.getContext;
    window.HTMLCanvasElement.prototype.getContext = () => null;
    control.images[5].onload();
    assert((await retry.promise).error, 'missing canvas support reaches the fallback');
    window.HTMLCanvasElement.prototype.getContext = getContext;
    // Wallpaper set Off: the kept bitmap and any decode in progress are dropped.
    const offPending = cache.load(scene, 640, 360);
    cache.clear();
    assert.strictEqual(replacement.width, 0, 'Off frees the kept bitmap');
    assert.strictEqual(await offPending.promise, null, 'and cancels a decode in progress');
    const shown = cache.load(city, 640, 360);
    control.images[control.images.length - 1].onload();
    const onScreen = await shown.promise;
    window.document.body.appendChild(onScreen);
    cache.clear();
    assert.strictEqual(onScreen.width, 640, 'a bitmap still on screen is left to its presenter');
    onScreen.remove();
    cache.release(onScreen);
    assert.strictEqual(onScreen.width, 0, 'which frees it when it goes');
    console.log('Wallpaper bitmap cache tests passed');
}

function checkPresenter(window) {
    const container = window.document.createElement('div');
    window.document.body.appendChild(container);
    const timers = new Map();
    let id = 0;
    const host = {
        setTimeout(callback) {
            timers.set(++id, callback);
            return id;
        },
        clearTimeout(key) {
            timers.delete(key);
        }
    };
    const released = [];
    const view = window.wallpaperRendering.createScenePresenter(
        container,
        {
            release(canvas) {
                released.push(canvas);
                canvas.width = canvas.height = 0;
            }
        },
        host
    );
    const canvases = Array.from({ length: 4 }, () => window.document.createElement('canvas'));
    view.show(canvases[0], true);
    assert.strictEqual(timers.size, 0, 'first draw has no fade');
    view.show(canvases[1], true);
    assert.strictEqual(container.children.length, 2);
    assert.strictEqual(timers.size, 1);
    Array.from(timers.values())[0]();
    assert.strictEqual(container.children.length, 1, 'fade expiry removes outgoing surface');
    assert.strictEqual(canvases[0].width, 0, 'fade expiry releases its backing store');
    assert.strictEqual(canvases[1].style.willChange, '', 'fade expiry releases the compositing hint');
    view.show(canvases[2], true);
    view.show(canvases[3], true);
    assert.strictEqual(container.children.length, 2, 'rapid updates retain at most two scene surfaces');
    assert(released.includes(canvases[1]), 'rapid update releases the oldest surface');
    assert.strictEqual(timers.size, 1, 'rapid update has only one fade timer');
    view.dispose();
    assert.strictEqual(container.children.length, 0, 'unmount detaches all scene surfaces');
    assert.strictEqual(timers.size, 0, 'unmount cancels fade completion');
    container.remove();
    console.log('Wallpaper fade cleanup tests passed');
}

async function checkDelayedRendering(window, props, rain, settle) {
    const control = require('./wallpaper-canvas.js')(window, true);
    window.drawWallpaper(props);
    await settle();
    assert.strictEqual(control.images.length, 1, 'a changed scene starts one decode');
    const obsolete = control.images[0];
    window.drawWallpaper(rain);
    await settle();
    assert.strictEqual(obsolete.src, '', 'a prop change cancels the old decode');
    assert.strictEqual(obsolete.onload, null, 'a late hub/weather scene cannot paint');
    assert.strictEqual(control.images.length, 2);
    control.images[1].onload();
    await settle();
    assert.strictEqual(window.document.querySelectorAll('canvas').length, 1, 'only the latest decode is presented');
    window.drawWallpaper({ ...props, mode: 'static' });
    await settle();
    control.images[2].onload();
    await settle();
    assert.strictEqual(window.document.querySelectorAll('canvas').length, 1, 'Static switches without a fade');
    window.drawWallpaper(rain);
    await settle();
    const pending = control.images[3];
    window.drawWallpaper(null);
    assert.strictEqual(pending.src, '', 'unmount cancels pending decoding');
    assert.strictEqual(pending.onload, null);
    const errors = [];
    window.drawWallpaper({ ...rain, onError: message => errors.push(message) });
    await settle();
    control.images[4].onerror();
    await settle();
    assert.strictEqual(
        window.document.querySelector('.wallpaper'),
        null,
        'decode failure restores the theme background'
    );
    assert.strictEqual(errors.length, 1, 'decode failure is reported once');
    window.drawWallpaper(null);
    console.log('Wallpaper delayed rendering tests passed');
}

async function checkLifecycle() {
    const path = require('path');
    const esbuild = require('esbuild');
    const { JSDOM } = require('jsdom');
    const { bundleOptions } = require('../scripts/build.js');
    const options = bundleOptions({
        stdin: {
            contents: `import { h, render } from 'preact';
                import { Wallpaper } from './components/Wallpaper.jsx';
                import { createBitmapCache, sceneSvg } from './components/wallpaper-bitmap.js';
                import { createScenePresenter } from './components/wallpaper-presenter.js';
                import { ART } from './components/wallpaper-art.js';
                window.wallpaperRendering = { createBitmapCache, sceneSvg, createScenePresenter, ART };
                window.drawWallpaper = props => render(props ? h(Wallpaper, props) : null, document.body);`,
            resolveDir: path.join(__dirname, '../js'),
            loader: 'jsx'
        },
        write: false
    });
    delete options.entryPoints;
    const output = await esbuild.build(options);
    const dom = new JSDOM('<!doctype html><body></body>', { runScripts: 'outside-only', pretendToBeVisual: true });
    const window = dom.window;
    const rendering = require('./wallpaper-canvas.js')(window);
    let hidden = true;
    Object.defineProperty(window.document, 'hidden', { get: () => hidden });
    let timerId = 0;
    const timers = new Map();
    window.setInterval = callback => {
        timers.set(++timerId, callback);
        return timerId;
    };
    window.clearInterval = id => timers.delete(id);
    // Ten-second fades: held here and run on demand (Preact's own short timers run normally).
    const fadeTimers = new Map();
    let fadeId = 0; // its own ids: never the same as an interval's
    const realTimeout = window.setTimeout.bind(window);
    const realClearTimeout = window.clearTimeout.bind(window);
    window.setTimeout = (callback, delay, ...args) => {
        if (!(delay >= 10000)) return realTimeout(callback, delay, ...args);
        fadeTimers.set('fade-' + ++fadeId, callback);
        return 'fade-' + fadeId;
    };
    window.clearTimeout = id => (fadeTimers.has(id) ? fadeTimers.delete(id) : realClearTimeout(id));
    const finishFades = () => {
        const pending = Array.from(fadeTimers.values());
        fadeTimers.clear();
        pending.forEach(callback => callback());
    };
    window.eval(output.outputFiles[0].text);
    const settle = () => new Promise(resolve => setTimeout(resolve, 120));
    const props = {
        mode: 'animated',
        settings: { location: 'Test city', theme: 'midnight' },
        weather: {
            location: 'Test city',
            fetchedAt: Date.now(),
            forecast: { utcOffset: 0, current: { code: 0, isDay: true }, daily: [] }
        }
    };
    try {
        window.drawWallpaper(props);
        await settle();
        const root = () => window.document.querySelector('.wallpaper');
        assert.strictEqual(timers.size, 0, 'mounting while hidden starts no timer');
        assert(root().hasAttribute('data-paused'), 'mounting while hidden pauses CSS motion');
        assert.strictEqual(root().getAttribute('data-scene'), null, 'mounting while hidden does not render');
        const rain = {
            ...props,
            weather: {
                ...props.weather,
                fetchedAt: props.weather.fetchedAt + 1,
                forecast: { ...props.weather.forecast, current: { code: 63, isDay: true } }
            }
        };
        window.drawWallpaper(rain);
        await settle();
        assert.strictEqual(timers.size, 0, 'a hidden weather update starts no timer');
        assert.strictEqual(root().getAttribute('data-scene'), null);
        const show = value => {
            hidden = !value;
            window.document.dispatchEvent(new window.Event('visibilitychange'));
        };
        show(true);
        assert.strictEqual(timers.size, 1, 'resume starts exactly one timer');
        assert.strictEqual(root().getAttribute('data-scene'), 'rain day', 'resume draws the newest conditions');
        assert(!root().hasAttribute('data-paused'));
        await settle();
        assert.strictEqual(root().querySelectorAll('canvas').length, 1, 'one flattened scenery surface');
        assert.strictEqual(root().querySelectorAll('.wp-far, .wp-near, .wp-front, .wp-windows, .wp-orb').length, 0);
        const firstBitmap = root().querySelector('canvas');
        const before = rendering.draws.length;
        Array.from(timers.values())[0]();
        await settle();
        assert.strictEqual(rendering.draws.length, before, 'unchanged scene reuses its bitmap');
        assert.strictEqual(root().querySelector('canvas'), firstBitmap);
        assert(!root().querySelector('.wp-precip').hidden, 'rain remains visible when active');
        window.drawWallpaper(props);
        await settle();
        const precip = root().querySelector('.wp-precip');
        assert(!precip.hidden && precip.style.opacity === '0', 'clear weather first fades the rain out');
        assert.strictEqual(precip.getAttribute('data-kind'), 'rain', 'still falling while it fades');
        assert(root().classList.contains('animated'), 'the fade is a ten-second CSS transition');
        assert.strictEqual(root().querySelectorAll('canvas').length, 2, 'a scene update briefly keeps two bitmaps');
        assert(root().querySelector('.wp-scene').hasAttribute('data-blending'));
        assert.strictEqual(root().querySelectorAll('.wp-cloud').length, 2, 'only two cloud surfaces');
        root()
            .querySelectorAll('.wp-cloud')
            .forEach(cloud => {
                assert(parseFloat(cloud.style.height) < 20, 'cloud textures are cropped to a narrow band');
                assert(parseFloat(cloud.style.top) + parseFloat(cloud.style.height) < 22, 'clouds clear the skyline');
            });
        assert.strictEqual(root().querySelector('.wp-cloud-0').style.opacity, '0', 'a cloud band going out fades');
        assert(!root().querySelector('.wp-cloud-0').hidden);
        finishFades();
        assert(precip.hidden && precip.getAttribute('data-kind') === 'none', 'then precipitation stops rendering');
        assert(root().querySelector('.wp-cloud-0').hidden, 'and invisible clouds are removed from rendering');
        window.drawWallpaper(rain);
        await settle();
        assert.strictEqual(
            root().querySelectorAll('canvas').length,
            2,
            'an interrupted fade never accumulates surfaces'
        );
        assert.strictEqual(firstBitmap.width, 0, 'interrupted fade releases its oldest bitmap');
        const queued = Array.from(timers.values())[0];
        show(false);
        assert.strictEqual(root().querySelectorAll('canvas').length, 1, 'hiding finishes an active fade');
        assert(!root().querySelector('.wp-scene').hasAttribute('data-blending'));
        assert.strictEqual(timers.size, 0, 'hiding stops the timer');
        const snow = {
            ...rain,
            settings: { ...rain.settings, theme: 'forest' },
            weather: {
                ...rain.weather,
                fetchedAt: rain.weather.fetchedAt + 1,
                forecast: { ...rain.weather.forecast, current: { code: 73, isDay: true } }
            }
        };
        window.drawWallpaper(snow);
        await settle();
        queued();
        assert.strictEqual(timers.size, 0, 'hidden weather/theme updates do not restart timers');
        assert.strictEqual(
            root().getAttribute('data-scene'),
            'rain day',
            'hidden updates and queued callbacks do not draw'
        );
        show(true);
        assert.strictEqual(root().getAttribute('data-scene'), 'snow day');
        assert.strictEqual(timers.size, 1, 'resume after an update still starts only one timer');
        await settle();
        assert.strictEqual(root().querySelectorAll('canvas').length, 1, 'resume shows one bitmap without fading');
        const lastBitmap = root().querySelector('canvas');
        const beforeRemount = rendering.draws.length;
        window.drawWallpaper(null);
        assert.strictEqual(timers.size, 0, 'unmount clears the remaining timer');
        window.drawWallpaper(snow);
        await settle();
        assert.strictEqual(rendering.draws.length, beforeRemount, 'returning to Home reuses the last bitmap');
        assert.strictEqual(root().querySelector('canvas'), lastBitmap);
        Object.defineProperty(window, 'innerWidth', { value: 1280, configurable: true });
        window.dispatchEvent(new window.Event('resize'));
        await settle();
        assert.strictEqual(root().querySelector('canvas').width, 1280, 'resize rasterizes for the actual viewport');
        assert.strictEqual(lastBitmap.width, 0, 'replaced bitmap storage is released');
        window.drawWallpaper(null);
        await checkBitmaps(window);
        checkPresenter(window);
        await checkDelayedRendering(window, props, rain, settle);
    } finally {
        window.close();
    }
    console.log('Wallpaper lifecycle tests passed');
}
checkLifecycle().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
