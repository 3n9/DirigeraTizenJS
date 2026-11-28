import { useEffect, useRef, useState } from 'preact/hooks';
import WallpaperScene from '../wallpaper.js';
import Themes from '../themes.js';
import { ART } from './wallpaper-art.js';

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

// Writes a rendered scene (js/wallpaper.js render()) onto the layer elements. Colours and
// opacities are plain styles, so in Animated mode CSS transitions blend them.
function paint(layers, drawn) {
    const colors = drawn.colors;
    const set = (element, color, opacity) => {
        if (!element) return;
        element.hidden = opacity === 0;
        element.style.backgroundColor = color;
        element.style.opacity = opacity === undefined ? '' : String(opacity);
    };
    set(layers.sky, colors.sky);
    set(layers.glow, colors.horizon);
    set(layers.far, colors.far);
    set(layers.near, colors.near);
    set(layers.front, colors.front);
    set(layers.windows, colors.windows, drawn.windows);
    set(layers.fog, colors.fog, Math.round(drawn.fog * 80) / 100);
    CLOUD_LAYERS.forEach(index => set(layers['cloud' + index], colors.cloud, drawn.clouds[index]));
    if (layers.sun) {
        set(layers.sun, colors.sun, drawn.sun.opacity);
        layers.sun.style.color = colors.sun;
        layers.sun.style.transform = 'translate(' + drawn.sun.x + 'vw, ' + drawn.sun.y + 'vh)';
    }
    if (layers.moon) {
        set(layers.moon, colors.moon, drawn.moon.opacity);
        layers.moon.style.color = colors.moon;
    }
    if (layers.precip) {
        const kind = drawn.precip ? drawn.precip.kind : 'none';
        if (layers.precip.getAttribute('data-kind') !== kind) {
            layers.precip.setAttribute('data-kind', kind);
            const image = ART[kind] || 'none';
            layers.precip.style.webkitMaskImage = image;
            layers.precip.style.maskImage = image;
        }
        set(layers.precip, drawn.precip ? colors[kind] : 'transparent', drawn.precip ? drawn.precip.opacity : 0);
    }
}

// The illustrated Home background: sky, sun or moon, two cropped cloud layers, then a forest (mountain
// ridges and fir trees) or a cityscape (towers, lit mid-rise buildings and a street), with fog and
// rain or snow. Drawn behind the dashboard; never focused, never handles keys.
// mode: 'static' or 'animated'. override: a fixed scene for the browser preview.
// onError(message): called once if the scene cannot be drawn; the theme background shows instead.
export function Wallpaper({ mode, settings, weather, override, onError }) {
    const root = useRef(null);
    const layers = useRef({});
    const latest = useRef(null);
    const shown = useRef(false); // drawn once since Home showed it: later changes blend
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
        let timer = null;
        const draw = instant => {
            const element = root.current;
            if (!element || document.hidden) return;
            try {
                const { settings: now, weather: conditions, override: fixed } = latest.current;
                const scene = WallpaperScene.sceneOf(now, conditions, Date.now(), fixed);
                const drawn = WallpaperScene.render(scene, Themes.get(now.theme).colors);
                // Coming back to Home: the scene at once, without blending. The style is applied
                // (offsetWidth) before transitions come back, so only later changes blend.
                if (instant) element.setAttribute('data-settling', '');
                paint(layers.current, drawn);
                element.setAttribute('data-scene', drawn.condition + ' ' + drawn.phase);
                if (instant) {
                    void element.offsetWidth;
                    element.removeAttribute('data-settling');
                }
            } catch (error) {
                setFailed(true);
                if (latest.current.onError) latest.current.onError(error.message);
            }
        };
        const start = () => {
            clearInterval(timer);
            timer = document.hidden ? null : setInterval(() => draw(false), UPDATE_EVERY_MS);
        };
        const visibility = () => {
            if (document.hidden) {
                clearInterval(timer);
                timer = null;
                if (root.current) root.current.setAttribute('data-paused', '');
                return;
            }
            if (root.current) root.current.removeAttribute('data-paused');
            draw(true); // the current scene, without replaying what was missed
            shown.current = true;
            start();
        };
        // The first scene shows at once; a weather or location change blends (Animated mode).
        if (document.hidden) visibility();
        else {
            draw(!shown.current);
            shown.current = true;
            start();
        }
        document.addEventListener('visibilitychange', visibility);
        return () => {
            clearInterval(timer);
            document.removeEventListener('visibilitychange', visibility);
        };
        // Redraws when what the scene depends on changes (the values themselves are read through
        // `latest`); device and clock updates do not.
    }, [failed, theme, landscape, location, weatherLocation, fetchedAt, code, overrideKey]);

    if (failed) return null;
    const art = ART.landscapes[WallpaperScene.normalizeLandscape(landscape)];
    const keep = name => element => {
        layers.current[name] = element;
    };
    return (
        <div ref={root} class={'wallpaper ' + (animated ? 'animated' : 'static')} aria-hidden="true">
            <div ref={keep('sky')} class="wp-layer wp-sky" />
            <div ref={keep('glow')} class="wp-layer wp-glow" />
            <div ref={keep('sun')} class="wp-orb wp-sun" />
            <div ref={keep('moon')} class="wp-orb wp-moon" />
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
            <div ref={keep('far')} class="wp-layer wp-far" style={mask(art.far)} />
            <div ref={keep('fog')} class="wp-layer wp-fog" />
            <div ref={keep('near')} class="wp-layer wp-near" style={mask(art.near)} />
            <div
                ref={keep('windows')}
                class="wp-layer wp-windows"
                style={art.windows ? mask(art.windows) : { display: 'none' }}
            />
            <div ref={keep('front')} class="wp-layer wp-front" style={mask(art.front)} />
            <div ref={keep('precip')} class="wp-precip" data-kind="none" />
        </div>
    );
}
