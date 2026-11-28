/* TV themes, loaded from the family files in themes/ (see themes/README.md). Each theme is a
   palette plus a style (shape, focus and surface treatment, see the style-* rules in
   css/style.css). The palettes are tuned for viewing from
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

const ThemeFiles = require('./theme-files.js');

const STYLES = ['classic', 'metro', 'material', 'glass', 'soft'];

// colors: base (page), glowA/glowB (background light sources), surface/raised (cards, selected
// rows), border (card outlines, may be transparent), text, muted, accent (small text and
// marks), success, danger, tileOn/tileOnText (a device that is on), focus (focus outline).
const COLOR_NAMES = [
    'base',
    'glowA',
    'glowB',
    'surface',
    'raised',
    'border',
    'text',
    'muted',
    'accent',
    'success',
    'danger',
    'tileOn',
    'tileOnText',
    'focus'
];

// The colours each style fills in, so a theme file lists only what it changes.
const STYLE_COLORS = {
    // Classic: the original look; the theme gives the page, glows, surfaces and the on tile.
    classic: {
        border: 'transparent',
        text: '#e7ebf0',
        muted: '#adb9c6',
        accent: '#e9ab55',
        success: '#b4d9bc',
        danger: '#ff9a8d',
        tileOnText: '#fbe9cc',
        focus: '#e9ab55'
    },
    // Metro: flat, square, typographic. Near-black page, solid accent fill for "on" tiles and a
    // light focus frame, as on the Xbox dashboard. The theme gives the accent and the on tile.
    metro: {
        base: '#121212',
        glowA: '#121212',
        glowB: '#121212',
        surface: '#222222',
        raised: '#333333',
        border: 'transparent',
        text: '#ececec',
        muted: '#b8b8b8',
        success: '#7fd18b',
        danger: '#ff8a80',
        tileOnText: '#f7f7f7',
        focus: '#e6e6e6'
    },
    // Material 3 dark (tonal spot) schemes generated with @material/material-color-utilities
    // from a seed colour: surface/surfaceContainer/surfaceContainerHighest, onSurface(Variant),
    // primary and primaryContainer.
    material: { border: 'transparent', success: '#a9d291', danger: '#ffb4ab' },
    // Glass (tvOS-like): translucent light panes over a dark page lit by two soft colour glows.
    // An "on" tile is tinted glass, the accent at 30% (not an opaque light pane, which glares on
    // a dark screen that is always on).
    glass: {
        surface: 'rgba(255, 255, 255, 0.08)',
        raised: 'rgba(255, 255, 255, 0.14)',
        border: 'rgba(255, 255, 255, 0.14)',
        text: '#f0f0f5',
        muted: '#c4c7d4',
        success: '#a6e3b8',
        danger: '#ffaaa2',
        tileOnText: '#f4f6fb',
        focus: 'rgba(255, 255, 255, 0.8)'
    },
    // Soft: editor palettes; the theme gives every colour.
    soft: { border: 'transparent' }
};

// A theme from its family file: style and light come from the family unless the theme sets
// them, and the style fills in the colours the theme leaves out.
function themeOf(family, entry) {
    const style = entry.style || family.style;
    const colors = {};
    COLOR_NAMES.forEach(name => {
        const value = entry.colors[name] || (STYLE_COLORS[style] || {})[name];
        if (value) colors[name] = value;
    });
    const light = entry.light === undefined ? !!family.light : !!entry.light;
    return { id: entry.id, label: entry.label, style, light, colors };
}

// Families in gallery order: by `order`, then by id.
const families = ThemeFiles.load().sort((a, b) => a.order - b.order || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
const themes = [];
const groups = families.map(family => {
    family.themes.forEach(entry => themes.push(themeOf(family, entry)));
    return { id: family.id, label: family.label, note: family.note, ids: family.themes.map(entry => entry.id) };
});
const CARDS_PER_LINE = 3; // the most themes in one family; must match .theme-cards in css/style.css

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
    COLOR_NAMES,
    STYLE_COLORS,
    CARDS_PER_LINE,
    groups,
    themes,
    ids,
    get,
    has,
    fullLabel,
    buildCards,
    cardIndex,
    apply,
    cssName
};
