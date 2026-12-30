// Scenery in the bottom fifth of the 1920 × 1080 artwork. Seeded details stay put
// when the bitmap changes at sunrise or a new forecast arrives.
import { random, pine } from './wallpaper-art.js';

const path = (d, fill, opacity = 1) => `<path d="${d}" fill="${fill}" opacity="${opacity}"/>`;
const group = (body, opacity, transform = '') => `<g opacity="${opacity}" transform="${transform}">${body}</g>`;

function starField() {
    const next = random(511);
    let dots = '';
    for (let i = 0; i < 96; i++) {
        const x = Math.round(next() * 1920);
        const y = Math.round(next() * 760);
        if (Math.abs(x - 1498) < 40 && Math.abs(y - 184) < 40) continue;
        dots += `<circle cx="${x}" cy="${y}" r="${i % 6 ? 1 : 1.8}" opacity="${(0.35 + next() * 0.65).toFixed(2)}"/>`;
    }
    return dots;
}
const stars = starField();
export function nightSky(d) {
    return d.stars ? `<g fill="${d.highlight}" opacity="${0.52 * d.stars}">${stars}</g>` : '';
}

// Relative to the chimney top, also used as the smoke origin.
export const chimneys = { forest: [1410, 978], lake: [1330, 920] };
function cottage(d) {
    const [x, y] = chimneys[d.landscape];
    const c = d.colors;
    const siding = path('M-51 27L-30 7H10L31 27V50H-51Z', c.front);
    const roof = path('M-54 28L-31 6H11L34 28H28L9 11H-29L-48 28ZM-4 14V0H4V18Z', c.near);
    const snow = d.condition === 'snow' ? path('M-55 27L-31 4H12L35 27H30L10 9H-30L-50 27Z', d.highlight, 0.55) : '';
    const gable = path('M-29 10L-12 28H26L9 10Z M-2 49V33H9V49Z', c.near, 0.8);
    const panes = 'M-43 32h6v10h-6zM-35 32h6v10h-6zM-22 32h7v10h-7zM14 32h9v10h-9z';
    return group(siding + roof + gable + snow + path(panes, d.warm, 0.12 + 0.87 * d.cabin), 1, `translate(${x} ${y})`);
}

function mist(d, y) {
    return d.mist
        ? group(path('M0 10Q240 -12 567 8T1180 0T1920 8V28H0Z', d.highlight, 0.18), 1, `translate(0 ${y})`)
        : '';
}

export function woodland(d, layer) {
    const snow = d.condition === 'snow' ? layer('snow', 0.66, d.highlight) : '';
    return (
        layer('far', 0.35) +
        mist(d, 976) +
        layer('near', 0.46) +
        path('M1170 1060Q1380 988 1550 1044L1600 1080H1160Z', d.colors.near, 0.7) +
        cottage(d) +
        layer('front', 0.94) +
        snow
    );
}

function island(seed, start, end, height, d) {
    const next = random(seed);
    const c = d.colors;
    const snowy = d.condition === 'snow';
    let pines = '';
    let caps = '';
    for (let x = start + 22; x < end - 16; x += Math.round(9 + next() * 13)) {
        if (x > 1266 && x < 1375) continue;
        const h = Math.round((0.25 + next() * 0.75) * height * Math.sin((Math.PI * (x - start)) / (end - start)));
        const fir = pine(x, 974, h);
        pines += fir.tree;
        if (snowy) caps += fir.snow;
    }
    const land = `M${start} 980 Q${(start + end) / 2} 951 ${end} 980Z`;
    return (
        path(pines, c.front) +
        (caps ? path(caps, d.highlight, 0.46) : '') +
        (snowy ? group(path(land, d.highlight, 0.6), 1, 'translate(0 -4)') : '') +
        path(land, c.front)
    );
}

function glitter(d) {
    const next = random(839);
    const night = d.phase === 'night';
    const x = night ? 1498 : d.sun.x * 19.2;
    const glow = night ? d.moon.opacity * (d.moon.fraction || 0) : d.sun.opacity;
    let waves = '',
        light = '',
        windows = '';
    for (let i = 0; i < 110; i++) {
        const y = Math.round(983 + next() * 96);
        waves += `M${Math.round(next() * 1920)} ${y}h${Math.round(6 + next() * 79)}v${i % 4 ? 1 : 2}h-${Math.round(6 + next() * 32)}Z`;
        if (i < 30)
            light += `M${Math.round(x + (next() - 0.63) * (y - 930) * 1.5)} ${y}h${Math.round(8 + next() * 50)}v2h-18Z`;
        if (i < 18) windows += `M${Math.round(1284 + next() * 62)} ${y}h${Math.round(4 + next() * 14)}v2h-9Z`;
    }
    return (
        path(waves, d.highlight, 0.15 * d.detail) +
        path(light, night ? d.highlight : d.warm, 0.55 * glow * d.detail) +
        path(windows, d.warm, 0.55 * d.cabin)
    );
}

export function lakeside(d) {
    const c = d.colors;
    const ridge =
        'M0 920L105 945L272 897L320 912L452 870L536 902L577 895L827 964L970 937L1032 948L1170 911L1329 939L1519 885L1570 898L1624 878L1825 936L1920 910V980H0Z';
    const faces =
        'M452 870L423 910L408 901L354 941L320 912Z M1519 885L1479 928L1470 912L1329 939Z M1624 878L1592 913L1570 898Z';
    const snow =
        'M387 891L452 870L536 902L481 892L464 896L451 885L431 899L424 890Z M1570 898L1624 878L1712 903L1644 893L1626 899L1612 891Z';
    const hills = 'M0 901Q260 927 380 955T696 962L817 980H0ZM905 980Q1060 946 1224 956T1630 944L1920 889V980Z';
    const mountains =
        path(ridge, c.far, 0.74) +
        path(faces, c.near, 0.38) +
        path(snow, d.highlight, d.condition === 'snow' ? 0.58 : 0.19) +
        path(hills, c.near, 0.76);
    const shore =
        island(71, -100, 533, 102, d) +
        island(16, 609, 807, 35, d) +
        island(22, 1096, 1524, 86, d) +
        island(89, 1603, 2040, 109, d) +
        cottage(d);
    const tint = d.phase === 'dusk' || d.phase === 'dawn' ? d.warm : c.sky;
    const lake = `<linearGradient id="lake" x2="0" y2="1"><stop stop-color="${tint}" stop-opacity=".42"/><stop offset="1" stop-color="${c.near}" stop-opacity=".95"/></linearGradient><rect y="980" width="1920" height="100" fill="url(#lake)"/>`;
    return (
        mountains +
        mist(d, 952) +
        shore +
        lake +
        group(mountains + shore, 0.42, 'translate(0 1715) scale(1 -.75)') +
        glitter(d)
    );
}
