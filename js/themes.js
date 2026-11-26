/* Built-in TV palettes adapted from the named upstream colour schemes. No theme code is loaded at runtime. */
'use strict';

const define = (id, label, base, surface, raised, text, muted, accent, success, danger, start, end) => ({
    id, label, colors: { base, surface, raised, text, muted, accent, success, danger,
        start: start || surface, end: end || raised }
});

const themes = [
    define('midnight', 'Midnight', '#0b0e13', '#151d2a', '#263142', '#f0f2f5', '#a8b5c3', '#e9a94e', '#b4d9bc', '#ff9386', '#121b2a', '#191827'),
    define('ocean', 'Deep blue', '#0c1827', '#103047', '#234960', '#f0f2f5', '#b4becc', '#e9a94e', '#b4d9bc', '#ff9386', '#103047', '#081218'),
    define('forest', 'Forest', '#101f1c', '#17382d', '#2b4f3e', '#f0f2f5', '#b4c9c0', '#e9a94e', '#b4d9bc', '#ff9386', '#17382d', '#101418'),

    define('fox-nightfox', 'Nightfox', '#192330', '#212e3f', '#29394f', '#cdcecf', '#aeafb0', '#719cd6', '#81b29a', '#c94f6d'),
    define('fox-dayfox', 'Dayfox', '#f6f2ee', '#e4dcd4', '#dbd1dd', '#3d2b5a', '#643f61', '#2848a9', '#396847', '#a5222f'),
    define('fox-dawnfox', 'Dawnfox', '#faf4ed', '#ebe5df', '#ebe0df', '#575279', '#625c87', '#286983', '#618774', '#b4637a'),
    define('fox-duskfox', 'Duskfox', '#232136', '#2d2a45', '#373354', '#e0def4', '#cdcbe0', '#c4a7e7', '#a3be8c', '#eb6f92'),
    define('fox-nordfox', 'Nordfox', '#2e3440', '#39404f', '#444c5e', '#cdcecf', '#abb1bb', '#81a1c1', '#a3be8c', '#bf616a'),
    define('fox-terafox', 'Terafox', '#152528', '#1d3337', '#254147', '#e6eaea', '#cbd9d8', '#7aa4a1', '#7aa4a1', '#e85c51'),
    define('fox-carbonfox', 'Carbonfox', '#161616', '#282828', '#343434', '#f2f4f8', '#b3b8c2', '#78a9ff', '#25be6a', '#ee5396'),

    define('kanagawa-wave', 'Wave', '#1f1f28', '#2a2a37', '#363646', '#dcd7ba', '#c8c093', '#7e9cd8', '#98bb6c', '#e46876'),
    define('kanagawa-dragon', 'Dragon', '#181616', '#282727', '#393836', '#c5c9c5', '#a6a69c', '#8ba4b0', '#87a987', '#c4746e'),
    define('kanagawa-lotus', 'Lotus', '#f2ecbc', '#e5ddb0', '#e7dba0', '#545464', '#716e61', '#4d699b', '#6f894e', '#c84053'),

    define('rose-pine-main', 'Main', '#191724', '#1f1d2e', '#26233a', '#e0def4', '#908caa', '#c4a7e7', '#9ccfd8', '#eb6f92'),
    define('rose-pine-moon', 'Moon', '#232136', '#2a273f', '#393552', '#e0def4', '#908caa', '#c4a7e7', '#9ccfd8', '#eb6f92'),
    define('rose-pine-dawn', 'Dawn', '#faf4ed', '#fffaf3', '#f2e9e1', '#464261', '#797593', '#907aa9', '#56949f', '#b4637a'),

    define('catppuccin-latte', 'Latte', '#eff1f5', '#e6e9ef', '#dce0e8', '#4c4f69', '#6c6f85', '#8839ef', '#40a02b', '#d20f39'),
    define('catppuccin-frappe', 'Frappé', '#303446', '#414559', '#51576d', '#c6d0f5', '#a5adce', '#ca9ee6', '#a6d189', '#e78284'),
    define('catppuccin-macchiato', 'Macchiato', '#24273a', '#363a4f', '#494d64', '#cad3f5', '#a5adcb', '#c6a0f6', '#a6da95', '#ed8796'),
    define('catppuccin-mocha', 'Mocha', '#1e1e2e', '#313244', '#45475a', '#cdd6f4', '#a6adc8', '#cba6f7', '#a6e3a1', '#f38ba8')
];

const groups = [
    { id: 'default', label: 'Default', ids: ['midnight', 'ocean', 'forest'] },
    { id: 'fox', label: 'Fox', ids: ['fox-nightfox', 'fox-dayfox', 'fox-dawnfox', 'fox-duskfox', 'fox-nordfox', 'fox-terafox', 'fox-carbonfox'] },
    { id: 'kanagawa', label: 'Kanagawa', ids: ['kanagawa-wave', 'kanagawa-dragon', 'kanagawa-lotus'] },
    { id: 'rose-pine', label: 'Rosé Pine', ids: ['rose-pine-main', 'rose-pine-moon', 'rose-pine-dawn'] },
    { id: 'catppuccin', label: 'Catppuccin', ids: ['catppuccin-latte', 'catppuccin-frappe', 'catppuccin-macchiato', 'catppuccin-mocha'] }
];

const byId = {};
themes.forEach(theme => { byId[theme.id] = theme; });
const ids = themes.map(theme => theme.id);
const get = id => byId[id] || byId.midnight;
const has = id => !!byId[id];

function buildTree(selected, expanded) {
    const open = expanded || {};
    const nodes = [];
    groups.forEach(group => {
        const groupId = 'theme-' + group.id;
        const isOpen = open[groupId] === true;
        nodes.push({ key: groupId, kind: 'group', groupId, depth: 0, title: group.label,
            detail: group.ids.length + ' themes', expanded: isOpen, childCount: group.ids.length });
        if (isOpen) group.ids.forEach(id => {
            const theme = get(id);
            nodes.push({ key: 'theme-' + id, kind: 'item', groupId, depth: 1, themeId: id,
                title: theme.label, detail: id === selected ? 'Selected' : '', selected: id === selected,
                swatch: theme.colors.base, swatchAccent: theme.colors.accent });
        });
    });
    return nodes;
}

// Opens the group that holds the selected theme and finds its row, so the Theme panel
// starts on the current choice. Returns { expanded, index }.
function reveal(selected, expanded) {
    const group = groups.filter(item => item.ids.indexOf(selected) >= 0)[0];
    const open = group ? { ...expanded, ['theme-' + group.id]: true } : { ...expanded };
    const index = buildTree(selected, open).map(node => node.themeId).indexOf(selected);
    return { expanded: open, index: Math.max(index, 0) };
}

function apply(element, id) {
    const theme = get(id);
    element.className = 'theme-' + theme.id;
    Object.keys(theme.colors).forEach(name => element.style.setProperty('--theme-' + name, theme.colors[name]));
}

module.exports = { groups, ids, get, has, buildTree, reveal, apply };
