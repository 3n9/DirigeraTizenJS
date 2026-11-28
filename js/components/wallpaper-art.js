// The wallpaper's artwork as SVG masks (data URIs), generated once from fixed seeds so every
// TV draws the same landscape. A layer's shape is its mask; its colour is a background colour,
// so colours can change with a CSS transition. Drawn on a 1920 × 1080 canvas and stretched to
// the screen.

const W = 1920;
const H = 1080;

// A small seeded random number generator (mulberry32): the same numbers on every run.
function random(seed) {
    let state = seed >>> 0;
    return () => {
        state = (state + 0x6d2b79f5) >>> 0;
        let t = state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

const round = value => Math.round(value);
const svg = (width, height, body, stretch) =>
    'url("data:image/svg+xml;charset=utf-8,' +
    encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' +
            width +
            ' ' +
            height +
            '" width="' +
            width +
            '" height="' +
            height +
            '"' +
            (stretch ? ' preserveAspectRatio="none"' : '') +
            '>' +
            body +
            '</svg>'
    ) +
    '")';

// A mountain ridge around `base` (y), `height` tall at its peaks, filled down to the bottom.
function ridge(seed, base, height, roughness) {
    const next = random(seed);
    const waves = [0, 1, 2].map(i => ({ length: (140 + next() * 160) / (i + 1), phase: next() * Math.PI * 2 }));
    const points = [];
    for (let x = 0; x <= W; x += 24) {
        const shape = waves.reduce((sum, wave, i) => sum + Math.sin(x / wave.length + wave.phase) / (i + 1), 0);
        const peak = Math.pow(Math.max(0, Math.min(1, (shape + 1.8) / 3.6)), 1.4); // sharper peaks, wider valleys
        points.push(round(x) + ',' + round(base - peak * height + (next() - 0.5) * roughness));
    }
    return '<path d="M0,' + H + ' L' + points.join(' L') + ' L' + W + ',' + H + ' Z"/>';
}

// A line of fir trees standing on `base` (y), with the ground below them filled.
function forest(seed, base, tallest) {
    const next = random(seed);
    const trees = [];
    for (let x = -20; x < W + 40; x += 14 + next() * 22) {
        const height = tallest * (0.45 + next() * 0.55);
        const width = height * (0.34 + next() * 0.1);
        const foot = base + next() * 26;
        // Two tiers make a fir rather than a plain triangle.
        trees.push(
            'M' +
                round(x - width / 2) +
                ',' +
                round(foot) +
                ' L' +
                round(x) +
                ',' +
                round(foot - height) +
                ' L' +
                round(x + width / 2) +
                ',' +
                round(foot) +
                ' Z',
            'M' +
                round(x - width * 0.62) +
                ',' +
                round(foot + height * 0.12) +
                ' L' +
                round(x) +
                ',' +
                round(foot - height * 0.55) +
                ' L' +
                round(x + width * 0.62) +
                ',' +
                round(foot + height * 0.12) +
                ' Z'
        );
    }
    return (
        '<path d="' + trees.join(' ') + '"/><rect x="0" y="' + round(base) + '" width="' + W + '" height="' + H + '"/>'
    );
}

// A band of clouds between `top` and `bottom` (y), `count` clouds of about `size` across: puffs
// on a soft, flat base. The tile repeats sideways, so clouds near an edge continue at the other.
function clouds(seed, top, bottom, count, size) {
    const next = random(seed);
    const shapes = [];
    for (let i = 0; i < count; i++) {
        const cx = (W / count) * (i + 0.15 + next() * 0.7);
        const cy = top + next() * (bottom - top);
        const width = size * (0.7 + next() * 0.6);
        const parts = [
            '<ellipse cx="X" cy="' + round(cy) + '" rx="' + round(width / 2) + '" ry="' + round(width * 0.09) + '"/>'
        ];
        const puffs = 5 + Math.floor(next() * 3);
        for (let p = 0; p < puffs; p++) {
            const t = p / (puffs - 1);
            const middle = 1 - Math.abs(t - 0.5) * 2; // bigger puffs towards the middle
            const r = width * (0.1 + 0.11 * middle + next() * 0.03);
            const dx = (t - 0.5) * width * 0.76;
            parts.push(
                '<circle cx="X' +
                    (dx >= 0 ? '+' : '') +
                    round(dx) +
                    '" cy="' +
                    round(cy - r * 0.55) +
                    '" r="' +
                    round(r) +
                    '"/>'
            );
        }
        [-W, 0, W].forEach(shift =>
            parts.forEach(part =>
                shapes.push(
                    part.replace(/X([+-]\d+)?/, (match, offset) => String(round(cx + shift + Number(offset || 0))))
                )
            )
        );
    }
    return svg(W, H, shapes.join(''), true);
}

const TILE = 160; // the precipitation tile, in screen pixels

function rain(seed) {
    const next = random(seed);
    const lines = [];
    for (let i = 0; i < 6; i++) {
        const x = next() * TILE;
        const y = next() * TILE;
        [-TILE, 0].forEach(shift =>
            lines.push(
                '<path d="M' +
                    round(x) +
                    ',' +
                    round(y + shift) +
                    ' l-5,26" stroke="#000" stroke-width="1.5" stroke-linecap="round"/>'
            )
        );
    }
    return svg(TILE, TILE, lines.join(''), false);
}

function snow(seed) {
    const next = random(seed);
    const flakes = [];
    for (let i = 0; i < 12; i++) {
        flakes.push(
            '<circle cx="' +
                round(next() * TILE) +
                '" cy="' +
                round(next() * TILE) +
                '" r="' +
                (1.5 + next() * 2).toFixed(1) +
                '"/>'
        );
    }
    return svg(TILE, TILE, flakes.join(''), false);
}

export const ART = {
    far: svg(W, H, ridge(11, 600, 250, 10), true),
    near: svg(W, H, ridge(27, 770, 150, 12), true),
    forest: svg(W, H, forest(43, 860, 120), true),
    clouds: [
        clouds(101, 70, 170, 5, 220),
        clouds(202, 120, 280, 4, 320),
        clouds(303, 200, 380, 4, 420),
        clouds(404, 40, 220, 4, 560)
    ],
    rain: rain(505),
    snow: snow(606),
    TILE
};
