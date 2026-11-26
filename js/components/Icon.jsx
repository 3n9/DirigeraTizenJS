// A few Material Icons (Google, Apache License 2.0) as inline SVG paths: no icon font to load,
// and they take the text colour (fill: currentColor), so every theme colours them.
const PATHS = {
    light: 'M9 21c0 .55.45 1 1 1h4c.55 0 1-.45 1-1v-1H9v1zm3-19C8.14 2 5 5.14 5 9c0 2.38 1.19 4.47 3 5.74V17c0 .55.45 1 1 1h6c.55 0 1-.45 1-1v-2.26c1.81-1.27 3-3.36 3-5.74 0-3.86-3.14-7-7-7z',
    outlet: 'M16.01 7L16 3h-2v4h-4V3H8v4h-.01C7 6.99 6 7.99 6 8.99v5.49L9.5 18v3h5v-3l3.5-3.51v-5.5c0-1-1-2-1.99-1.99z',
    sensor: 'M15 13V5c0-1.66-1.34-3-3-3S9 3.34 9 5v8c-1.21.91-2 2.37-2 4 0 2.76 2.24 5 5 5s5-2.24 5-5c0-1.63-.79-3.09-2-4zm-4-8c0-.55.45-1 1-1s1 .45 1 1h-1v1h1v2h-1v1h1v2h-2V5z',
    device: 'M13 3h-2v10h2V3zm4.83 2.17l-1.42 1.42C17.99 7.86 19 9.81 19 12c0 3.87-3.13 7-7 7s-7-3.13-7-7c0-2.19 1.01-4.14 2.58-5.42L6.17 5.17C4.23 6.82 3 9.26 3 12c0 4.97 4.03 9 9 9s9-4.03 9-9c0-2.74-1.23-5.18-3.17-6.83z',
    scene: 'M19 9l1.25-2.75L23 5l-2.75-1.25L19 1l-1.25 2.75L15 5l2.75 1.25L19 9zm-7.5.5L9 4 6.5 9.5 1 12l5.5 2.5L9 20l2.5-5.5L17 12l-5.5-2.5zM19 15l-1.25 2.75L15 19l2.75 1.25L19 23l1.25-2.75L23 19l-2.75-1.25L19 15z',
    room: 'M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z',
    check: 'M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z',
    battery: 'M15.67 4H14V2h-4v2H8.33C7.6 4 7 4.6 7 5.33v15.33C7 21.4 7.6 22 8.33 22h7.33c.74 0 1.34-.6 1.34-1.33V5.33C17 4.6 16.4 4 15.67 4z',
    batteryLow: 'M15.67 4H14V2h-4v2H8.33C7.6 4 7 4.6 7 5.33v15.33C7 21.4 7.6 22 8.33 22h7.33c.74 0 1.34-.6 1.34-1.33V5.33C17 4.6 16.4 4 15.67 4zM13 18h-2v-2h2v2zm0-4h-2V9h2v5z',
    weatherSun: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zm-1-3h2v2h-2zm0 20h2v2h-2zM1 11h2v2H1zm20 0h2v2h-2zM4.2 2.8l1.4-1.4L7 2.8 5.6 4.2zm14.2 17 1.4-1.4 1.4 1.4-1.4 1.4zM2.8 18.4l1.4 1.4-1.4 1.4-1.4-1.4zM19.8 2.8l1.4 1.4-1.4 1.4-1.4-1.4z',
    weatherMoon: 'M20.8 15.2A8.5 8.5 0 0 1 8.8 3.2 8.5 8.5 0 1 0 20.8 15.2z',
    weatherCloud: 'M19 18H6a4 4 0 0 1-.2-8A6.5 6.5 0 0 1 18 8a5 5 0 0 1 1 10z',
    weatherPartly: 'M12 3a5 5 0 0 0-5 5 5 5 0 0 0-4 5h3a6 6 0 0 1 11-4 6 6 0 0 0-5-6zm7 16H8a4 4 0 0 1-.2-8A5 5 0 0 1 17 9a5 5 0 0 1 2 10z',
    weatherRain: 'M19 15H6a4 4 0 0 1-.2-8A6.5 6.5 0 0 1 18 5a5 5 0 0 1 1 10zM7 17h2l-1 4H6zm5 0h2l-1 4h-2zm5 0h2l-1 4h-2z',
    weatherSnow: 'M19 15H6a4 4 0 0 1-.2-8A6.5 6.5 0 0 1 18 5a5 5 0 0 1 1 10zM7 18h2v2H7zm5 0h2v2h-2zm5 0h2v2h-2z',
    weatherStorm: 'M19 15H6a4 4 0 0 1-.2-8A6.5 6.5 0 0 1 18 5a5 5 0 0 1 1 10zM12 15h4l-3 4h2l-5 5 1-5H9z'
};

export function Icon({ name, className }) {
    return (
        <svg class={'icon' + (className ? ' ' + className : '')} viewBox="0 0 24 24" aria-hidden="true">
            <path d={PATHS[name] || PATHS.device} />
        </svg>
    );
}
