/* Built-in TV themes. Each theme is a palette plus a style (shape, focus and surface
   treatment, see the style-* rules in css/style.css). The palettes are tuned for viewing from
   across a room on an always-on screen; tests/themes.js checks the rules below for every theme:
   - no pure white on pure black: body text stays a little softer than white, backgrounds are
     never #000 (smearing on VA panels, harsh halation for astigmatic eyes);
   - body text reaches 7:1 against every surface it sits on, smaller muted/accent/status text
     4.5:1, focus outlines 3:1 (WCAG AAA / AA / non-text contrast);
   - large surfaces are dark and low in saturation; strong colour is kept for small accents and
     the "on" state of tiles, whose text also says On/Off so colour is never the only cue;
   - light themes use a dimmed paper tone rather than white, for daytime use only.
   Editor palettes (Kanagawa, Nightfox, Rosé Pine, Catppuccin) keep their hues but get wider
   steps between surfaces and brighter secondary text, which editors do not need but a TV does.
   Tizen 5 (Chromium 63) has no backdrop-filter, so the Glass style is translucency over a
   soft, already blurry background rather than a live blur. */
'use strict';

const STYLES = ['classic', 'metro', 'material', 'glass', 'soft'];

// colors: base (page), glowA/glowB (background light sources), surface/raised (cards, selected
// rows), border (card outlines, may be transparent), text, muted, accent (small text and
// marks), success, danger, tileOn/tileOnText (a device that is on), focus (focus outline).
const define = (id, label, style, colors, light) => ({ id, label, style, light: !!light, colors });

const classic = (base, glowA, glowB, surface, raised, extra) =>
    Object.assign(
        {
            base,
            glowA,
            glowB,
            surface,
            raised,
            border: 'transparent',
            text: '#e7ebf0',
            muted: '#adb9c6',
            accent: '#e9ab55',
            success: '#b4d9bc',
            danger: '#ff9a8d',
            tileOnText: '#fbe9cc',
            focus: '#e9ab55'
        },
        extra
    );

// Metro: flat, square, typographic. Near-black page, solid accent fill for "on" tiles and a
// light focus frame, as on the Xbox dashboard.
const metro = (accent, tileOn) => ({
    base: '#121212',
    glowA: '#121212',
    glowB: '#121212',
    surface: '#222222',
    raised: '#333333',
    border: 'transparent',
    text: '#ececec',
    muted: '#b8b8b8',
    accent,
    success: '#7fd18b',
    danger: '#ff8a80',
    tileOn,
    tileOnText: '#f7f7f7',
    focus: '#e6e6e6'
});

// Material 3 dark (tonal spot) schemes generated with @material/material-color-utilities from
// a seed colour: surface/surfaceContainer/surfaceContainerHighest, onSurface(Variant), primary
// and primaryContainer.
const material = scheme => Object.assign({ border: 'transparent', success: '#a9d291', danger: '#ffb4ab' }, scheme);

// Glass (tvOS-like): translucent light panes over a dark page lit by two soft colour glows.
// An "on" tile is tinted glass: the accent at 30% (not an opaque light pane, which glares on a
// dark screen that is always on).
const tint = hex => 'rgba(' + [1, 3, 5].map(i => parseInt(hex.substr(i, 2), 16)).join(', ') + ', 0.3)';
const glass = (base, glowA, glowB, accent, extra) =>
    Object.assign(
        {
            base,
            glowA,
            glowB,
            surface: 'rgba(255, 255, 255, 0.08)',
            raised: 'rgba(255, 255, 255, 0.14)',
            border: 'rgba(255, 255, 255, 0.14)',
            text: '#f0f0f5',
            muted: '#c4c7d4',
            accent,
            success: '#a6e3b8',
            danger: '#ffaaa2',
            tileOn: tint(accent),
            tileOnText: '#f4f6fb',
            focus: 'rgba(255, 255, 255, 0.8)'
        },
        extra
    );

const themes = [
    define(
        'midnight',
        'Midnight',
        'classic',
        classic('#0b0e13', '#121b2a', '#191827', '#161e2b', '#263142', { tileOn: '#4a3920' })
    ),
    define(
        'ocean',
        'Deep blue',
        'classic',
        classic('#0c1827', '#103047', '#081218', '#12273b', '#21425b', { tileOn: '#4a4026' })
    ),
    define(
        'forest',
        'Forest',
        'classic',
        classic('#101f1c', '#17382d', '#101418', '#173029', '#2b4f3e', { tileOn: '#4b4224' })
    ),

    define('metro-cobalt', 'Cobalt', 'metro', metro('#5aaef0', '#0b5aa0')),
    define('metro-teal', 'Teal', 'metro', metro('#3cc4b4', '#00695f')),
    define('metro-emerald', 'Emerald', 'metro', metro('#6ccf73', '#1d6e2f')),

    define(
        'material-violet',
        'Violet',
        'material',
        material({
            base: '#141218',
            glowA: '#141218',
            glowB: '#141218',
            surface: '#211f24',
            raised: '#36343a',
            text: '#e6e0e9',
            muted: '#cac4cf',
            accent: '#cfbdfe',
            tileOn: '#4d3d75',
            tileOnText: '#e9ddff',
            focus: '#cfbdfe'
        })
    ),
    define(
        'material-green',
        'Green',
        'material',
        material({
            base: '#11140f',
            glowA: '#11140f',
            glowB: '#11140f',
            surface: '#1d211a',
            raised: '#32362f',
            text: '#e1e4d9',
            muted: '#c3c8bb',
            accent: '#a9d291',
            tileOn: '#2d4f1c',
            tileOnText: '#c5efab',
            focus: '#a9d291'
        })
    ),
    define(
        'material-blue',
        'Blue',
        'material',
        material({
            base: '#111418',
            glowA: '#111418',
            glowB: '#111418',
            surface: '#1d2024',
            raised: '#32353a',
            text: '#e1e2e8',
            muted: '#c3c6cf',
            accent: '#a0cafd',
            tileOn: '#1a4975',
            tileOnText: '#d1e4ff',
            focus: '#a0cafd'
        })
    ),

    define('glass-dusk', 'Dusk', 'glass', glass('#0f1120', '#2b2450', '#153550', '#a9c8ff')),
    define('glass-graphite', 'Graphite', 'glass', glass('#131416', '#2a2b31', '#1c222c', '#9cc6ff')),
    define('glass-aurora', 'Aurora', 'glass', glass('#0a1515', '#0d3730', '#222150', '#8fe3cf')),

    define('kanagawa-wave', 'Wave', 'soft', {
        base: '#1f1f28',
        glowA: '#1f1f28',
        glowB: '#16161d',
        surface: '#2a2a37',
        raised: '#3a3a4d',
        border: 'transparent',
        text: '#dcd7ba',
        muted: '#b7b39e',
        accent: '#7fb4ca',
        success: '#98bb6c',
        danger: '#ff8a8a',
        tileOn: '#2d4f67',
        tileOnText: '#e8e3c6',
        focus: '#e6c384'
    }),
    define('kanagawa-dragon', 'Dragon', 'soft', {
        base: '#181616',
        glowA: '#181616',
        glowB: '#12120f',
        surface: '#282727',
        raised: '#393836',
        border: 'transparent',
        text: '#c8ccc8',
        muted: '#aeaea4',
        accent: '#8fb0bd',
        success: '#8fb38f',
        danger: '#e0877f',
        tileOn: '#3c4e57',
        tileOnText: '#dde2dd',
        focus: '#c4b28a'
    }),

    define('fox-nightfox', 'Nightfox', 'soft', {
        base: '#192330',
        glowA: '#192330',
        glowB: '#131a24',
        surface: '#223044',
        raised: '#2e4058',
        border: 'transparent',
        text: '#d9dadb',
        muted: '#b4b9c0',
        accent: '#8db3e4',
        success: '#8ebaa4',
        danger: '#e2849b',
        tileOn: '#2f4c74',
        tileOnText: '#e4ecf8',
        focus: '#8db3e4'
    }),
    define('fox-nordfox', 'Nordfox', 'soft', {
        base: '#2e3440',
        glowA: '#2e3440',
        glowB: '#272c36',
        surface: '#3b4252',
        raised: '#465062',
        border: 'transparent',
        text: '#eceff4',
        muted: '#c6ccd6',
        accent: '#8fc7d6',
        success: '#b0cc98',
        danger: '#f0a2a8',
        tileOn: '#466178',
        tileOnText: '#eef3f8',
        focus: '#8fc7d6'
    }),
    define('fox-carbonfox', 'Carbonfox', 'soft', {
        base: '#161616',
        glowA: '#161616',
        glowB: '#101010',
        surface: '#252525',
        raised: '#383838',
        border: 'transparent',
        text: '#e2e4e8',
        muted: '#b5bac3',
        accent: '#82b0ff',
        success: '#42c97c',
        danger: '#f27aa9',
        tileOn: '#21406f',
        tileOnText: '#e4edff',
        focus: '#82b0ff'
    }),

    define('rose-pine-main', 'Main', 'soft', {
        base: '#191724',
        glowA: '#191724',
        glowB: '#13121c',
        surface: '#221f32',
        raised: '#332f4a',
        border: 'transparent',
        text: '#e0def4',
        muted: '#aeaac8',
        accent: '#ebbcba',
        success: '#9ccfd8',
        danger: '#f08bab',
        tileOn: '#4a3c60',
        tileOnText: '#f2ecff',
        focus: '#ebbcba'
    }),
    define('rose-pine-moon', 'Moon', 'soft', {
        base: '#232136',
        glowA: '#232136',
        glowB: '#1c1a2c',
        surface: '#2c2942',
        raised: '#3d3958',
        border: 'transparent',
        text: '#e0def4',
        muted: '#b4b0cf',
        accent: '#eaa7a4',
        success: '#9ccfd8',
        danger: '#f28fab',
        tileOn: '#523f6c',
        tileOnText: '#f3edff',
        focus: '#eaa7a4'
    }),

    define('catppuccin-frappe', 'Frappé', 'soft', {
        base: '#303446',
        glowA: '#303446',
        glowB: '#292c3c',
        surface: '#3b3f55',
        raised: '#42465c',
        border: 'transparent',
        text: '#dfe5fb',
        muted: '#c5cbe5',
        accent: '#d2abeb',
        success: '#a6d189',
        danger: '#ea999c',
        tileOn: '#64528a',
        tileOnText: '#f3e9ff',
        focus: '#d2abeb'
    }),
    define('catppuccin-macchiato', 'Macchiato', 'soft', {
        base: '#24273a',
        glowA: '#24273a',
        glowB: '#1e2030',
        surface: '#30344b',
        raised: '#3c4057',
        border: 'transparent',
        text: '#d3dbf7',
        muted: '#bac1df',
        accent: '#c6a0f6',
        success: '#a6da95',
        danger: '#ee99a0',
        tileOn: '#4f4573',
        tileOnText: '#f1e8ff',
        focus: '#c6a0f6'
    }),
    define('catppuccin-mocha', 'Mocha', 'soft', {
        base: '#1e1e2e',
        glowA: '#1e1e2e',
        glowB: '#181825',
        surface: '#2b2b3d',
        raised: '#3c3d52',
        border: 'transparent',
        text: '#cdd6f4',
        muted: '#b0b6d2',
        accent: '#cba6f7',
        success: '#a6e3a1',
        danger: '#f38ba8',
        tileOn: '#4d4172',
        tileOnText: '#f2e9ff',
        focus: '#cba6f7'
    }),

    // Daylight: dimmed paper tones (never white) for bright rooms.
    define(
        'rose-pine-dawn',
        'Rosé Pine Dawn',
        'soft',
        {
            base: '#e6ddd2',
            glowA: '#ebe3d9',
            glowB: '#ded4c8',
            surface: '#f1eae1',
            raised: '#d9cdbf',
            border: 'transparent',
            text: '#332f48',
            muted: '#5a5571',
            accent: '#235f77',
            success: '#2f6b4d',
            danger: '#9c3d57',
            tileOn: '#a6c9d2',
            tileOnText: '#173b4b',
            focus: '#9c4d68'
        },
        true
    ),
    define(
        'catppuccin-latte',
        'Catppuccin Latte',
        'soft',
        {
            base: '#dbdfe7',
            glowA: '#e1e5ec',
            glowB: '#d3d8e2',
            surface: '#eaedf2',
            raised: '#cdd3df',
            border: 'transparent',
            text: '#363a52',
            muted: '#565a72',
            accent: '#1d55c9',
            success: '#2c6e1f',
            danger: '#b3112d',
            tileOn: '#b7c9f2',
            tileOnText: '#16367a',
            focus: '#7a2fd9'
        },
        true
    )
];

const groups = [
    { id: 'default', label: 'Default', note: 'The original colours', ids: ['midnight', 'ocean', 'forest'] },
    {
        id: 'metro',
        label: 'Metro',
        note: 'Flat and square, solid colour',
        ids: ['metro-cobalt', 'metro-teal', 'metro-emerald']
    },
    {
        id: 'material',
        label: 'Material',
        note: 'Tonal and rounded',
        ids: ['material-violet', 'material-green', 'material-blue']
    },
    {
        id: 'glass',
        label: 'Glass',
        note: 'Translucent panes, lifts on focus',
        ids: ['glass-dusk', 'glass-graphite', 'glass-aurora']
    },
    { id: 'kanagawa', label: 'Kanagawa', note: 'Editor palette', ids: ['kanagawa-wave', 'kanagawa-dragon'] },
    { id: 'fox', label: 'Fox', note: 'Editor palette', ids: ['fox-nightfox', 'fox-nordfox', 'fox-carbonfox'] },
    { id: 'rose-pine', label: 'Rosé Pine', note: 'Editor palette', ids: ['rose-pine-main', 'rose-pine-moon'] },
    {
        id: 'catppuccin',
        label: 'Catppuccin',
        note: 'Editor palette',
        ids: ['catppuccin-frappe', 'catppuccin-macchiato', 'catppuccin-mocha']
    },
    { id: 'daylight', label: 'Daylight', note: 'Light, for bright rooms', ids: ['rose-pine-dawn', 'catppuccin-latte'] }
];
const CARDS_PER_LINE = 3; // the widest group; must match .theme-cards in css/style.css

// Themes removed in this version and the closest remaining choice, so a saved selection
// survives the update.
const RENAMED = {
    'fox-dayfox': 'rose-pine-dawn',
    'fox-dawnfox': 'rose-pine-dawn',
    'kanagawa-lotus': 'rose-pine-dawn',
    'fox-duskfox': 'rose-pine-moon',
    'fox-terafox': 'glass-aurora'
};

const byId = {};
themes.forEach(theme => {
    byId[theme.id] = theme;
});
const groupOf = {};
groups.forEach(group =>
    group.ids.forEach(id => {
        groupOf[id] = group;
    })
);
const ids = themes.map(theme => theme.id);
const get = id => byId[id] || byId.midnight;
const has = id => !!byId[id];
const migrate = id => (has(id) ? id : RENAMED[id] || null);

// "Kanagawa Wave": the group name plus the variant, for places without the tree around it.
function fullLabel(id) {
    const theme = get(id);
    const group = groupOf[theme.id];
    if (!group || group.id === 'default' || group.id === 'daylight') return theme.label;
    return group.label + ' ' + theme.label;
}

// The theme gallery: one line of preview cards per group, all visible at once, with the
// spatial position used by remote navigation ({ line, x }).
function buildCards(selected) {
    const cards = [];
    groups.forEach((group, line) =>
        group.ids.forEach((id, index) => {
            const theme = get(id);
            cards.push({
                key: 'theme-' + id,
                kind: 'theme',
                themeId: id,
                title: theme.label,
                group,
                selected: id === selected,
                style: theme.style,
                colors: theme.colors,
                line,
                x: (index + 0.5) / CARDS_PER_LINE
            });
        })
    );
    return cards;
}

// Index of the selected theme's card, so the gallery opens on the current choice.
const cardIndex = selected =>
    Math.max(
        0,
        buildCards(selected)
            .map(card => card.themeId)
            .indexOf(selected)
    );

const cssName = name => '--theme-' + name.replace(/[A-Z]/g, letter => '-' + letter.toLowerCase());

function apply(element, id) {
    const theme = get(id);
    element.className = 'theme-' + theme.id + ' style-' + theme.style + (theme.light ? ' light' : '');
    Object.keys(theme.colors).forEach(name => element.style.setProperty(cssName(name), theme.colors[name]));
}

module.exports = {
    STYLES,
    CARDS_PER_LINE,
    groups,
    themes,
    ids,
    get,
    has,
    migrate,
    fullLabel,
    buildCards,
    cardIndex,
    apply,
    cssName
};
