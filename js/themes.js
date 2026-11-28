/* TV themes, loaded from themes/: each theme is a palette from a family file (<family>.json)
   plus a style (<style>.css). The rules every palette meets, and why, are in themes/README.md;
   tests/themes.js checks them. */
'use strict';

const ThemeFiles = require('./theme-files.js');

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

// The styles: one .css file each in themes/, named after the style. A style is only a look; the
// colours all come from the family files.
const STYLES = ThemeFiles.styleNames();

// A theme from its family file: its own colours over the colours its family shares, and style
// and light from the family unless the theme sets them.
function themeOf(family, entry) {
    const shared = family.colors || {};
    const colors = {};
    COLOR_NAMES.forEach(name => {
        const value = entry.colors[name] || shared[name];
        if (value) colors[name] = value;
    });
    const light = entry.light === undefined ? !!family.light : !!entry.light;
    return { id: entry.id, label: entry.label, style: entry.style || family.style, light, colors };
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
