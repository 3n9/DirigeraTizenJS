import { useEffect, useRef, useState } from 'preact/hooks';
import WallpaperScene from '../wallpaper.js';
import Themes from '../themes.js';
import { ART } from './wallpaper-art.js';
import { bitmapCache } from './wallpaper-bitmap.js';
import { createScenePresenter, FADE_MS } from './wallpaper-presenter.js';

const UPDATE_EVERY_MS = 60 * 1000; // daylight moves slowly: recompute the scene once a minute

// prefers-reduced-motion where the engine knows it (Chrome 74+); Tizen 5 does not, so false.
function reducedMotion() {
    try {
        return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (error) {
        return false;
    }
}

const mask = image => ({ WebkitMaskImage: image, maskImage: image });
const CLOUD_LAYERS = [0, 1];

// Sets a cloud band or the precipitation layer to a colour and opacity. Animated: CSS blends both
// over FADE_MS (see .wallpaper.animated in css/style.css); a layer coming in starts transparent,
// and one going out fades first and is then hidden, so it stops rendering. Otherwise (Static,
// returning to Home, resuming, resizing): at once. fades: the pending hide timers, by element.
function fadeTo(element, color, opacity, animate, fades, done) {
    if (!element) return;
    clearTimeout(fades.get(element));
    fades.delete(element);
    if (!animate) {
        element.style.transition = 'none';
        element.hidden = opacity === 0;
        element.style.backgroundColor = color;
        element.style.opacity = String(opacity);
        void element.offsetWidth; // apply before transitions come back
        element.style.transition = '';
        if (opacity === 0 && done) done();
        return;
    }
    if (opacity > 0 && element.hidden) {
        element.style.transition = 'none';
        element.style.opacity = '0';
        element.style.backgroundColor = color;
        element.hidden = false;
        void element.offsetWidth; // start the fade-in from transparent, in the new colour
        element.style.transition = '';
    }
    element.style.backgroundColor = color;
    element.style.opacity = String(opacity);
    if (opacity === 0 && !element.hidden)
        fades.set(
            element,
            setTimeout(() => {
                fades.delete(element);
                element.hidden = true;
                if (done) done();
            }, FADE_MS + 100)
        );
}

// Clouds and precipitation are the only layers apart from the cached scenery.
function paint(layers, drawn, animate, fades) {
    const colors = drawn.colors;
    CLOUD_LAYERS.forEach(index => fadeTo(layers['cloud' + index], colors.cloud, drawn.clouds[index], animate, fades));
    const precip = layers.precip;
    if (!precip) return;
    const kind = drawn.precip ? drawn.precip.kind : null;
    if (kind && precip.getAttribute('data-kind') !== kind) {
        // A new kind (or rain after none): its tile, fading in from transparent.
        precip.setAttribute('data-kind', kind);
        precip.style.webkitMaskImage = ART[kind];
        precip.style.maskImage = ART[kind];
        precip.hidden = true;
    }
    if (kind) fadeTo(precip, colors[kind], drawn.precip.opacity, animate, fades);
    // Going out: keep its tile (and its motion) while it fades, then drop it.
    else
        fadeTo(precip, precip.style.backgroundColor || 'transparent', 0, animate, fades, () =>
            precip.setAttribute('data-kind', 'none')
        );
}

// The illustrated Home background: sky, sun or moon, two cropped cloud layers, then a forest (mountain
// ridges and fir trees) or a cityscape (towers, lit mid-rise buildings and a street), with
// rain or snow. Drawn behind the dashboard; never focused, never handles keys.
// mode: 'static' or 'animated'. override: a fixed scene for the browser preview.
// onError(message): called once if the scene cannot be drawn; the theme background shows instead.
export function Wallpaper({ mode, settings, weather, override, onError }) {
    const root = useRef(null);
    const layers = useRef({});
    const latest = useRef(null);
    const presenter = useRef(null);
    const [failed, setFailed] = useState(false);
    const animated = mode === 'animated' && !reducedMotion();
    latest.current = { settings, weather, override, onError };

    const forecast = weather && weather.forecast;
    const code = forecast && forecast.current ? forecast.current.code : null;
    const theme = settings.theme;
    const landscape = override && override.landscape ? override.landscape : settings.wallpaperScene;
    const location = settings.location;
    const weatherLocation = weather ? weather.location : null;
    const fetchedAt = weather ? weather.fetchedAt : 0;
    const overrideKey = override ? [override.condition, override.phase, override.landscape].join(',') : '';
    useEffect(() => {
        if (failed) return undefined;
        const view = createScenePresenter(layers.current.scene, bitmapCache(), window);
        presenter.current = view;
        return () => {
            view.dispose();
            presenter.current = null;
        };
    }, [failed]);
    useEffect(() => {
        if (failed) return undefined;
        let timer = null;
        let request = null;
        let generation = 0;
        let active = true;
        const fades = new Map(); // cloud and precipitation layers waiting to be hidden after fading
        const cache = bitmapCache();
        const cancel = () => {
            generation++;
            if (request) request.cancel();
            request = null;
        };
        const fail = error => {
            if (!active) return;
            setFailed(true);
            if (latest.current.onError) latest.current.onError(error.message);
        };
        const draw = instant => {
            const element = root.current;
            if (!active || !element || document.hidden) return;
            try {
                const { settings: now, weather: conditions, override: fixed } = latest.current;
                const scene = WallpaperScene.sceneOf(now, conditions, Date.now(), fixed);
                const drawn = WallpaperScene.render(scene, Themes.get(now.theme).colors);
                paint(layers.current, drawn, animated && !instant, fades);
                element.setAttribute('data-scene', drawn.condition + ' ' + drawn.phase);
                element.setAttribute('data-landscape', drawn.landscape);
                cancel();
                const version = generation;
                const width = Math.max(1, Math.round(window.innerWidth));
                const height = Math.max(1, Math.round(window.innerHeight));
                request = cache.load(drawn, width, height);
                request.promise
                    .then(bitmap => {
                        if (!active || version !== generation || document.hidden || !bitmap) return;
                        if (bitmap.error) {
                            fail(bitmap.error);
                            return;
                        }
                        presenter.current.show(bitmap, animated && !instant);
                    })
                    .catch(fail);
            } catch (error) {
                fail(error);
            }
        };
        const start = () => {
            clearInterval(timer);
            timer = document.hidden ? null : setInterval(() => draw(false), UPDATE_EVERY_MS);
        };
        const visibility = () => {
            if (document.hidden) {
                cancel();
                presenter.current.finish();
                clearInterval(timer);
                timer = null;
                if (root.current) root.current.setAttribute('data-paused', '');
                return;
            }
            if (root.current) root.current.removeAttribute('data-paused');
            draw(true); // the current scene, without replaying what was missed
            start();
        };
        // Rasterization is asynchronous; the previous scene stays visible until the new one is ready.
        if (document.hidden) visibility();
        else {
            draw(false);
            start();
        }
        const resize = () => {
            presenter.current.finish();
            draw(true);
        };
        document.addEventListener('visibilitychange', visibility);
        window.addEventListener('resize', resize);
        return () => {
            active = false;
            cancel();
            fades.forEach(timer => clearTimeout(timer));
            fades.clear();
            if (presenter.current) presenter.current.finish();
            clearInterval(timer);
            document.removeEventListener('visibilitychange', visibility);
            window.removeEventListener('resize', resize);
        };
        // Redraws when what the scene depends on changes (the values themselves are read through
        // `latest`); device and clock updates do not.
    }, [failed, theme, landscape, location, weatherLocation, fetchedAt, code, overrideKey, animated]);

    if (failed) return null;
    const keep = name => element => {
        layers.current[name] = element;
    };
    return (
        <div ref={root} class={'wallpaper ' + (animated ? 'animated' : 'static')} aria-hidden="true">
            <div ref={keep('scene')} class="wp-scene" />
            {CLOUD_LAYERS.map(index => (
                <div
                    key={index}
                    ref={keep('cloud' + index)}
                    class={'wp-layer wp-cloud wp-cloud-' + index}
                    style={{
                        ...mask(ART.clouds[index].image),
                        top: ART.clouds[index].top + '%',
                        height: ART.clouds[index].height + '%'
                    }}
                />
            ))}
            <div ref={keep('precip')} class="wp-precip" data-kind="none" />
        </div>
    );
}
