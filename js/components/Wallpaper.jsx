import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import WallpaperScene from '../wallpaper.js';
import Themes from '../themes.js';
import { WallpaperDetails } from './WallpaperDetails.jsx';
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

// Sets a wallpaper layer to a colour and opacity. Animated: CSS blends both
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

function paintPrecipitation(precip, kind, color, opacity, animate, fades) {
    if (!precip) return;
    if (kind && precip.getAttribute('data-kind') !== kind) {
        // A new kind (or rain after none): its tile, fading in from transparent.
        precip.setAttribute('data-kind', kind);
        precip.style.webkitMaskImage = ART[kind];
        precip.style.maskImage = ART[kind];
        precip.hidden = true;
    }
    if (kind) fadeTo(precip, color, opacity, animate, fades);
    // Going out: keep its tile (and its motion) while it fades, then drop it.
    else
        fadeTo(precip, precip.style.backgroundColor || 'transparent', 0, animate, fades, () =>
            precip.setAttribute('data-kind', 'none')
        );
}

function paint(layers, drawn, intensity, animate, fades) {
    const colors = drawn.colors;
    const wind = drawn.wind;
    CLOUD_LAYERS.forEach(index => {
        const cloud = layers['cloud' + index];
        const drift = WallpaperScene.EFFECTS[intensity].drift[index];
        cloud.style.animationDuration = Math.round(drift / (0.55 + wind.speed * 0.15)) + 's';
        cloud.style.animationDirection = wind.across > 0 ? 'reverse' : 'normal';
        fadeTo(cloud, colors.cloud, drawn.clouds[index], animate, fades);
    });
    const p = drawn.precip;
    if (p) {
        // Skew the repeating tile and its fall together so the loop joins even in a crosswind.
        [layers.precip, layers.far].forEach(tile => {
            const angle = wind.across * (p.kind === 'rain' ? 1.25 : 0.95);
            tile.style.setProperty('--tilt', angle + 'deg');
            tile.style.setProperty(
                '--margin',
                Math.ceil((Math.abs(Math.tan((angle * Math.PI) / 180)) * (window.innerHeight + 960)) / 2) + 'px'
            );
            tile.style.setProperty('--rate', String(drawn.strength));
        });
    }
    let kind = p && p.kind;
    if (kind && intensity === 'subtle') kind = kind === 'rain' ? 'subtleRain' : 'subtleSnow';
    paintPrecipitation(layers.precip, kind, p && p.color, p && p.opacity, animate, fades);
    paintPrecipitation(
        layers.far,
        p && p.farOpacity ? 'snowFar' : null,
        p && p.color,
        p && p.farOpacity,
        animate,
        fades
    );
}

// The Home wallpaper sits behind the dashboard and never takes focus.
// mode: 'static' or 'animated'. override: a fixed scene for the browser preview.
// onError(message): called once if the scene cannot be drawn; the theme background shows instead.
export function Wallpaper({ mode, settings, weather, override, onError }) {
    const root = useRef(null);
    const layers = useRef({});
    const latest = useRef(null);
    const presenter = useRef(null);
    const [details, setDetails] = useState(null);
    const [failed, setFailed] = useState(false);
    const animated = mode === 'animated' && !reducedMotion();
    latest.current = { settings, weather, override, onError };

    const forecast = weather && weather.forecast;
    const code = forecast && forecast.current ? forecast.current.code : null;
    const theme = settings.theme;
    const intensity = WallpaperScene.normalizeIntensity(settings.wallpaperIntensity);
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
                const drawn = WallpaperScene.render(scene, Themes.get(now.theme).colors, intensity);
                paint(layers.current, drawn, intensity, animated && !instant, fades);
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
                        setDetails(animated ? drawn : null);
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
            draw(!root.current.hasAttribute('data-scene'));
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
    }, [failed, theme, landscape, location, weatherLocation, fetchedAt, code, overrideKey, animated, intensity]);

    // Clock and device updates should leave the motion layers alone.
    const motion = useMemo(() => animated && details && <WallpaperDetails drawn={details} />, [animated, details]);
    if (failed) return null;
    const keep = name => element => {
        layers.current[name] = element;
    };
    return (
        <div
            ref={root}
            class={'wallpaper ' + (animated ? 'animated' : 'static')}
            data-intensity={intensity}
            aria-hidden="true"
        >
            <div ref={keep('scene')} class="wp-scene" />
            {motion}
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
            <div ref={keep('far')} class="wp-precip wp-snow-far" data-kind="none" />
        </div>
    );
}
