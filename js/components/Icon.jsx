// Selected Material Icons by Google (Apache-2.0), adapted as inline SVG paths and combined
// with weather-specific shapes and moon geometry for this app. Original component code is MIT.
// See THIRD_PARTY_NOTICES.md and licenses/material-icons-apache-2.0.txt. No icon font is bundled.
import Moon from '../moon.js';

const PATHS = {
    light: 'M9 21c0 .55.45 1 1 1h4c.55 0 1-.45 1-1v-1H9v1zm3-19C8.14 2 5 5.14 5 9c0 2.38 1.19 4.47 3 5.74V17c0 .55.45 1 1 1h6c.55 0 1-.45 1-1v-2.26c1.81-1.27 3-3.36 3-5.74 0-3.86-3.14-7-7-7z',
    outlet: 'M16.01 7L16 3h-2v4h-4V3H8v4h-.01C7 6.99 6 7.99 6 8.99v5.49L9.5 18v3h5v-3l3.5-3.51v-5.5c0-1-1-2-1.99-1.99z',
    sensor: 'M15 13V5c0-1.66-1.34-3-3-3S9 3.34 9 5v8c-1.21.91-2 2.37-2 4 0 2.76 2.24 5 5 5s5-2.24 5-5c0-1.63-.79-3.09-2-4zm-4-8c0-.55.45-1 1-1s1 .45 1 1h-1v1h1v2h-1v1h1v2h-2V5z',
    device: 'M13 3h-2v10h2V3zm4.83 2.17l-1.42 1.42C17.99 7.86 19 9.81 19 12c0 3.87-3.13 7-7 7s-7-3.13-7-7c0-2.19 1.01-4.14 2.58-5.42L6.17 5.17C4.23 6.82 3 9.26 3 12c0 4.97 4.03 9 9 9s9-4.03 9-9c0-2.74-1.23-5.18-3.17-6.83z',
    scene: 'M19 9l1.25-2.75L23 5l-2.75-1.25L19 1l-1.25 2.75L15 5l2.75 1.25L19 9zm-7.5.5L9 4 6.5 9.5 1 12l5.5 2.5L9 20l2.5-5.5L17 12l-5.5-2.5zM19 15l-1.25 2.75L15 19l2.75 1.25L19 23l1.25-2.75L23 19l-2.75-1.25L19 15z',
    room: 'M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z',
    check: 'M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z',
    battery:
        'M15.67 4H14V2h-4v2H8.33C7.6 4 7 4.6 7 5.33v15.33C7 21.4 7.6 22 8.33 22h7.33c.74 0 1.34-.6 1.34-1.33V5.33C17 4.6 16.4 4 15.67 4z',
    batteryLow:
        'M15.67 4H14V2h-4v2H8.33C7.6 4 7 4.6 7 5.33v15.33C7 21.4 7.6 22 8.33 22h7.33c.74 0 1.34-.6 1.34-1.33V5.33C17 4.6 16.4 4 15.67 4zM13 18h-2v-2h2v2zm0-4h-2V9h2v5z',
    weatherSun:
        'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zm-1-3h2v2h-2zm0 20h2v2h-2zM1 11h2v2H1zm20 0h2v2h-2zM4.2 2.8l1.4-1.4L7 2.8 5.6 4.2zm14.2 17 1.4-1.4 1.4 1.4-1.4 1.4zM2.8 18.4l1.4 1.4-1.4 1.4-1.4-1.4zM19.8 2.8l1.4 1.4-1.4 1.4-1.4-1.4z',
    weatherMoon: Moon.litPath(0.25), // fuller generic crescent when no timestamp is available
    weatherCloud: 'M19 18H6a4 4 0 0 1-.2-8A6.5 6.5 0 0 1 18 8a5 5 0 0 1 1 10z',
    weatherPartly:
        'M12 3a5 5 0 0 0-5 5 5 5 0 0 0-4 5h3a6 6 0 0 1 11-4 6 6 0 0 0-5-6zm7 16H8a4 4 0 0 1-.2-8A5 5 0 0 1 17 9a5 5 0 0 1 2 10z',
    weatherRain:
        'M19 15H6a4 4 0 0 1-.2-8A6.5 6.5 0 0 1 18 5a5 5 0 0 1 1 10zM7 17h2l-1 4H6zm5 0h2l-1 4h-2zm5 0h2l-1 4h-2z',
    weatherSnow: 'M19 15H6a4 4 0 0 1-.2-8A6.5 6.5 0 0 1 18 5a5 5 0 0 1 1 10zM7 18h2v2H7zm5 0h2v2h-2zm5 0h2v2h-2z',
    weatherStorm: 'M19 15H6a4 4 0 0 1-.2-8A6.5 6.5 0 0 1 18 5a5 5 0 0 1 1 10zM12 15h4l-3 4h2l-5 5 1-5H9z',
    weatherFog: 'M19 12H6a4 4 0 0 1-.2-8A6.5 6.5 0 0 1 18 2a5 5 0 0 1 1 10zM3 15h18v2H3zm2 4h14v2H5z',
    drop: 'M12 2c-5.33 4.55-8 8.48-8 11.8 0 4.98 3.8 8.2 8 8.2s8-3.22 8-8.2c0-3.32-2.67-7.25-8-11.8z',
    wind: 'M14.5 17c0 1.65-1.35 3-3 3s-3-1.35-3-3h2c0 .55.45 1 1 1s1-.45 1-1-.45-1-1-1H2v-2h9.5c1.65 0 3 1.35 3 3zM19 6.5C19 4.57 17.43 3 15.5 3S12 4.57 12 6.5h2c0-.83.67-1.5 1.5-1.5s1.5.67 1.5 1.5S16.33 8 15.5 8H2v2h13.5c1.93 0 3.5-1.57 3.5-3.5zm-.5 4.5H2v2h16.5c.83 0 1.5.67 1.5 1.5s-.67 1.5-1.5 1.5v2c1.93 0 3.5-1.57 3.5-3.5S20.43 11 18.5 11z',
    arrow: 'M12 2l7 18-7-4-7 4z', // points up; rotated to show where the wind blows
    sunrise: 'M2 19h20v2H2zM6 17a6 6 0 0 1 12 0zM11 5h2v5h-2zM12 1l4 4H8z',
    sunset: 'M2 19h20v2H2zM6 17a6 6 0 0 1 12 0zM11 1h2v5h-2zM12 10L8 6h8z',
    leaf: 'M6.05 8.05a7 7 0 0 0-.02 9.88c1.47-3.4 4.09-6.24 7.36-7.93A15.95 15.95 0 0 0 8.1 15.45c2.6 1.23 5.8.78 7.95-1.37C19.53 10.6 20 3 20 3s-7.6.47-11.95 5.05z',
    warning: 'M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z',
    window: 'M4 4v16h16V4H4zm7 14H6v-5h5v5zm0-7H6V6h5v5zm7 7h-5v-5h5v5zm0-7h-5V6h5v5z'
};

// A weather condition (WMO code) as an icon in its condition colour (css: .wx-*).
function MoonDisc({ moon }) {
    const phase = moon || { fraction: 0.25, mirror: false };
    return (
        <g transform={phase.mirror ? 'translate(24 0) scale(-1 1)' : undefined}>
            <circle class="moon-disc" cx="12" cy="12" r="9" />
            <path class="moon-lit" d={Moon.litPath(phase.fraction)} />
        </g>
    );
}

export function WeatherIcon({ name, className, moon }) {
    const style = 'icon wx wx-' + name + (className ? ' ' + className : '');
    if (name === 'weatherMoon' || name === 'weatherPartlyNight') {
        return (
            <svg class={style} viewBox="0 0 24 24" aria-hidden="true" data-moon-phase={moon ? moon.phase : undefined}>
                {name === 'weatherPartlyNight' ? (
                    <>
                        <g transform="translate(-1 -1) scale(.75)">
                            <MoonDisc moon={moon} />
                        </g>
                        <path class="moon-cloud" d={PATHS.weatherCloud} transform="translate(2 6) scale(.9)" />
                    </>
                ) : (
                    <MoonDisc moon={moon} />
                )}
            </svg>
        );
    }
    return <Icon name={name} className={'wx wx-' + name + (className ? ' ' + className : '')} />;
}

export function Icon({ name, className }) {
    return (
        <svg class={'icon' + (className ? ' ' + className : '')} viewBox="0 0 24 24" aria-hidden="true">
            <path d={PATHS[name] || PATHS.device} />
        </svg>
    );
}
