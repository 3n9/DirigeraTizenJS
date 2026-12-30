// Deterministic SVG artwork for the cached scenery and the cropped moving masks.
// Coordinates use a 1920 × 1080 viewBox and scale with the viewport.

const W = 1920;
const H = 1080;

// A small seeded random number generator (mulberry32): the same numbers on every run.
export function random(seed) {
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

// Tiered pines and their snow caps share the same coordinates on both landscapes.
export function pine(x, foot, height) {
    const h = round(height);
    const w = round(h * 0.19);
    const centre = round(x);
    const top = round(foot) - h;
    const point = (side, down) => round(centre + side * w) + ' ' + round(top + h * down);
    const tip = 'M' + point(0, 0);
    const branches = [
        [-0.7, 0.45],
        [-0.4, 0.45],
        [-0.9, 0.72],
        [-0.58, 0.72],
        [-1.2, 1],
        [1.2, 1],
        [0.58, 0.72],
        [0.9, 0.72],
        [0.4, 0.45],
        [0.7, 0.45]
    ];
    return {
        tree: tip + branches.map(([side, down]) => 'L' + point(side, down)).join('') + 'Z',
        snow: h > 20 ? tip + 'L' + point(-0.56, 0.36) + 'L' + point(0, 0.29) + 'L' + point(0.56, 0.36) + 'Z' : ''
    };
}
function forest(seed, base, tallest) {
    const next = random(seed);
    let trees = '',
        snow = '';
    for (let x = -20; x < W + 40; x += 14 + next() * 22) {
        const height = tallest * (0.45 + next() * 0.55);
        const fir = pine(x, base + next() * 16, height);
        trees += fir.tree;
        snow += fir.snow;
    }
    return {
        front: `<path d="${trees}"/><rect y="${base}" width="${W}" height="${H - base}"/>`,
        snow: `<path d="${snow}"/>`
    };
}

// A few broad, tapered wisps. Each is one smooth path, without a row of hard circular puffs.
// The cropped mask uses a soft alpha gradient, baked into the SVG; no runtime blur/filter.
function clouds(seed, top, bottom, count, size) {
    const next = random(seed);
    const shapes = [];
    let upper = H;
    let lower = 0;
    for (let i = 0; i < count; i++) {
        const cx = (W / count) * (i + 0.25 + next() * 0.5);
        const cy = top + next() * (bottom - top);
        const width = size * (0.85 + next() * 0.3);
        const height = width * 0.12;
        upper = Math.min(upper, Math.floor(cy - height * 1.25));
        lower = Math.max(lower, Math.ceil(cy + height * 0.26));
        [-W, 0, W].forEach(shift => {
            const point = (x, y) => round(cx + shift + width * (x - 0.5)) + ',' + round(cy + height * y);
            shapes.push(
                '<path d="M' +
                    point(0, 0) +
                    ' C' +
                    point(0.12, -0.08) +
                    ' ' +
                    point(0.16, -0.7) +
                    ' ' +
                    point(0.38, -0.65) +
                    ' C' +
                    point(0.5, -1.25) +
                    ' ' +
                    point(0.74, -0.95) +
                    ' ' +
                    point(0.8, -0.4) +
                    ' C' +
                    point(0.9, -0.3) +
                    ' ' +
                    point(0.94, -0.1) +
                    ' ' +
                    point(1, 0) +
                    ' C' +
                    point(0.75, 0.22) +
                    ' ' +
                    point(0.25, 0.26) +
                    ' ' +
                    point(0, 0) +
                    ' Z"/>'
            );
        });
    }
    upper -= 2;
    lower += 2;
    const fade =
        '<defs><linearGradient id="wisp" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="' +
        upper +
        '" y2="' +
        lower +
        '"><stop stop-opacity="0"/><stop offset=".4" stop-opacity=".8"/>' +
        '<stop offset=".75" stop-opacity=".45"/><stop offset="1" stop-opacity="0"/></linearGradient></defs>';
    return {
        image: svg(
            W,
            lower - upper,
            fade + '<g transform="translate(0,' + -upper + ')" fill="url(#wisp)">' + shapes.join('') + '</g>',
            true
        ),
        top: (upper / H) * 100,
        height: ((lower - upper) / H) * 100
    };
}

// The enhanced masks travel 320px per loop. Different widths keep the two
// snow patterns from repeating together. Subtle keeps its original 160px tile.
const TILE = 320;

function rain(seed, subtle) {
    const next = random(seed);
    const lines = [];
    const width = subtle ? 160 : 768;
    const height = subtle ? 160 : TILE;
    for (let i = 0; i < (subtle ? 3 : 34); i++) {
        const x = subtle ? next() * width : 10 + next() * (width - 12);
        const y = next() * height;
        const length = subtle ? 26 : round(14 + next() * 24);
        const opacity = subtle ? 1 : (0.55 + next() * 0.45).toFixed(2);
        const stroke = subtle ? 1.5 : (1 + length / 28).toFixed(1);
        [-height, 0].forEach(shift =>
            lines.push(
                `<path d="M${round(x)},${round(y + shift)} v${length}" ` +
                    `stroke="#000" stroke-width="${stroke}" stroke-linecap="round" opacity="${opacity}"/>`
            )
        );
    }
    return svg(width, height, lines.join(''), false);
}

function snow(seed, width, height, count, minRadius) {
    const next = random(seed);
    const flakes = [];
    for (let i = 0; i < count; i++) {
        const x = round(5 + next() * (width - 10));
        const y = round(5 + next() * (height - 10));
        const radius = (minRadius + next() * 2).toFixed(1);
        flakes.push(`<circle cx="${x}" cy="${y}" r="${radius}"/>`);
    }
    return svg(width, height, flakes.join(''), false);
}

// A city skyline standing on `base` (y): buildings `low`–`high` tall and `narrow`–`wide` across,
// some with a stepped top, a spire or an antenna, filled down to the bottom. Returns the path and
// the buildings (for windows).
function skyline(seed, base, low, high, narrow, wide, gap) {
    const next = random(seed);
    const parts = [];
    const buildings = [];
    const beacons = [];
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
            const tip = round(top - 28 - next() * 30);
            beacons.push([mast, tip]);
            parts.push(
                'M' +
                    round(mast - 1.5) +
                    ',' +
                    round(top + 1) +
                    ' L' +
                    round(mast - 1.5) +
                    ',' +
                    tip +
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
    return { path: '<path d="' + parts.join(' ') + '"/>', buildings, beacons };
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

const towers = skyline(71, 1060, 60, 128, 50, 130, 28);
const midrise = skyline(83, 1070, 40, 75, 80, 190, 20);

// A few upper-storey panes above the fixed mid-rise lights. Different periods
// and starting phases keep the windows independent without timers per pane.
function towerLights(buildings) {
    const next = random(95);
    const lights = [];
    buildings.forEach(building => {
        for (let y = building.top + 10; y < 984; y += 20) {
            const x = building.left + 10 + next() * (building.width - 26);
            lights.push({
                left: (x / W) * 100 + '%',
                top: y - 900 + '%',
                period: round(21 + next() * 48),
                rank: next()
            });
        }
    });
    return lights;
}

export const ART = {
    // SVG fragments for the scenery bitmap. Only the moving masks need data URLs.
    landscapes: {
        forest: {
            far: ridge(11, 1010, 90, 4),
            near: ridge(27, 1045, 50, 4),
            ...forest(43, 1072, 81)
        },
        city: {
            far: towers.path,
            near: midrise.path,
            front: streetFront(97, 1080)
        }
    },
    // Three wisps spread across open sky; the low landscape sits well below both bands.
    clouds: [clouds(202, 70, 95, 2, 360), clouds(303, 145, 165, 1, 480)],
    windows: occupancy => windows(89, midrise.buildings, 1080, 0.18 * occupancy),
    beacons: towers.beacons.filter(([x]) => x > 0 && x < W),
    chimney: [round(towers.buildings[5].left + 12), round(towers.buildings[5].top)],
    towerLights: towerLights(towers.buildings),
    rain: rain(505, false),
    snow: snow(606, 768, TILE, 36, 2.4),
    snowFar: snow(707, 560, TILE, 28, 1),
    subtleRain: rain(505, true),
    subtleSnow: snow(606, 160, 160, 5, 1.5)
};
