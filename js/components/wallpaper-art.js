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
    let upper = H;
    let lower = 0;
    for (let i = 0; i < count; i++) {
        const cx = (W / count) * (i + 0.15 + next() * 0.7);
        const cy = top + next() * (bottom - top);
        const width = size * (0.7 + next() * 0.6);
        upper = Math.min(upper, round(cy) - round(width * 0.09));
        lower = Math.max(lower, round(cy) + round(width * 0.09));
        const parts = [
            '<ellipse cx="X" cy="' + round(cy) + '" rx="' + round(width / 2) + '" ry="' + round(width * 0.09) + '"/>'
        ];
        const puffs = 5 + Math.floor(next() * 3);
        for (let p = 0; p < puffs; p++) {
            const t = p / (puffs - 1);
            const middle = 1 - Math.abs(t - 0.5) * 2; // bigger puffs towards the middle
            const r = width * (0.1 + 0.11 * middle + next() * 0.03);
            const dx = (t - 0.5) * width * 0.76;
            upper = Math.min(upper, round(cy - r * 0.55) - round(r));
            lower = Math.max(lower, round(cy - r * 0.55) + round(r));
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
    // Two pixels of padding keep antialiased edges inside the texture. Only this band
    // occupies a moving surface; transparent sky above and below costs no cloud texture.
    upper -= 2;
    lower += 2;
    return {
        image: svg(W, lower - upper, '<g transform="translate(0,' + -upper + ')">' + shapes.join('') + '</g>', true),
        top: (upper / H) * 100,
        height: ((lower - upper) / H) * 100
    };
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

// A city skyline standing on `base` (y): buildings `low`–`high` tall and `narrow`–`wide` across,
// some with a stepped top, a spire or an antenna, filled down to the bottom. Returns the path and
// the buildings (for windows).
function skyline(seed, base, low, high, narrow, wide, gap) {
    const next = random(seed);
    const parts = [];
    const buildings = [];
    for (let x = -30; x < W + 30;) {
        const width = narrow + next() * (wide - narrow);
        const height = low + next() * (high - low);
        const top = base - height;
        const left = round(x);
        const right = round(x + width);
        parts.push(
            'M' +
                left +
                ',' +
                H +
                ' L' +
                left +
                ',' +
                round(top) +
                ' L' +
                right +
                ',' +
                round(top) +
                ' L' +
                right +
                ',' +
                H +
                ' Z'
        );
        const roof = next();
        if (roof < 0.25) {
            // a stepped top
            const inset = width * 0.2;
            parts.push(
                'M' +
                    round(x + inset) +
                    ',' +
                    round(top + 1) +
                    ' L' +
                    round(x + inset) +
                    ',' +
                    round(top - height * 0.08) +
                    ' L' +
                    round(x + width - inset) +
                    ',' +
                    round(top - height * 0.08) +
                    ' L' +
                    round(x + width - inset) +
                    ',' +
                    round(top + 1) +
                    ' Z'
            );
        } else if (roof < 0.37) {
            // a spire
            parts.push(
                'M' +
                    round(x + width * 0.35) +
                    ',' +
                    round(top + 1) +
                    ' L' +
                    round(x + width / 2) +
                    ',' +
                    round(top - height * 0.22) +
                    ' L' +
                    round(x + width * 0.65) +
                    ',' +
                    round(top + 1) +
                    ' Z'
            );
        } else if (roof < 0.5) {
            // an antenna
            const mast = x + width * (0.3 + next() * 0.4);
            parts.push(
                'M' +
                    round(mast - 1.5) +
                    ',' +
                    round(top + 1) +
                    ' L' +
                    round(mast - 1.5) +
                    ',' +
                    round(top - 28 - next() * 30) +
                    ' L' +
                    round(mast + 1.5) +
                    ',' +
                    round(top - 28) +
                    ' L' +
                    round(mast + 1.5) +
                    ',' +
                    round(top + 1) +
                    ' Z'
            );
        }
        buildings.push({ left: x, width, top });
        x += width + next() * gap;
    }
    return { path: '<path d="' + parts.join(' ') + '"/>', buildings };
}

// Lit windows on buildings: small panes on a grid, about `share` of them lit.
function windows(seed, buildings, base, share) {
    const next = random(seed);
    const panes = [];
    buildings.forEach(building => {
        for (let y = building.top + 14; y < base - 16; y += 22) {
            for (let x = building.left + 10; x < building.left + building.width - 14; x += 18) {
                if (next() < share)
                    panes.push('<rect x="' + round(x) + '" y="' + round(y) + '" width="7" height="10"/>');
            }
        }
    });
    return panes.join('');
}

// Low buildings in front, on `base` (y), with the street below.
function streetFront(seed, base) {
    return (
        skyline(seed, base, 40, 110, 60, 160, 30).path +
        '<rect x="0" y="' +
        round(base) +
        '" width="' +
        W +
        '" height="' +
        H +
        '"/>'
    );
}

const towers = skyline(71, 760, 160, 430, 50, 130, 12);
const midrise = skyline(83, 830, 110, 280, 80, 190, 20);

export const ART = {
    // Each landscape: its far, near and front layers, and (the city) lit windows on the near one.
    landscapes: {
        forest: {
            far: svg(W, H, ridge(11, 600, 250, 10), true),
            near: svg(W, H, ridge(27, 770, 150, 12), true),
            front: svg(W, H, forest(43, 860, 120), true),
            windows: null
        },
        city: {
            far: svg(W, H, towers.path, true),
            near: svg(W, H, midrise.path, true),
            front: svg(W, H, streetFront(97, 900), true),
            windows: svg(W, H, windows(89, midrise.buildings, 900, 0.32), true)
        }
    },
    // Keep both bands above the highest skyline so the cached landscape can sit behind them.
    clouds: [clouds(202, 70, 110, 7, 250), clouds(303, 120, 165, 5, 300)],
    rain: rain(505),
    snow: snow(606),
    TILE
};
