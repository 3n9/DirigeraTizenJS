'use strict';
// Readability rules for every built-in theme (see the comment at the top of js/themes.js).
// Contrast is the WCAG 2 ratio; translucent colours are blended over each background they
// can appear on (the page colour and both background glows).
const assert = require('assert');
const Themes = require('../js/themes.js');

function parse(color) {
    if (color === 'transparent') return [0, 0, 0, 0];
    let match = /^#([0-9a-f]{6})$/i.exec(color);
    if (match) {
        const value = parseInt(match[1], 16);
        return [(value >> 16) & 255, (value >> 8) & 255, value & 255, 1];
    }
    match = /^rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)$/.exec(color);
    if (match) return [+match[1], +match[2], +match[3], +match[4]];
    throw new Error('Unsupported colour ' + color);
}

const over = (top, bottom) => {
    const a = top[3];
    return [0, 1, 2].map(i => top[i] * a + bottom[i] * (1 - a)).concat(1);
};

function luminance(rgb) {
    const channel = value => {
        const c = value / 255;
        return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * channel(rgb[0]) + 0.7152 * channel(rgb[1]) + 0.0722 * channel(rgb[2]);
}

function contrast(a, b) {
    const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (high + 0.05) / (low + 0.05);
}

const failures = [];
const report = [];

// The family files themselves (themes/*.json): the fields the schema describes, with messages
// that say which file and field is wrong. Kept in step with themes/theme.schema.json.
const fs = require('fs');
const path = require('path');
const ThemeFiles = require('../js/theme-files.js');
const schema = JSON.parse(fs.readFileSync(path.join(ThemeFiles.DIR, 'theme.schema.json'), 'utf8'));
const themeSchema = schema.properties.themes.items;
if (schema.definitions.style.enum.join() !== Themes.STYLES.join())
    failures.push(
        'themes/theme.schema.json: definitions.style.enum must list the styles in themes/styles/, sorted: ' +
            JSON.stringify(Themes.STYLES)
    );
assert.deepStrictEqual(
    Object.keys(themeSchema.properties.colors.properties),
    Themes.COLOR_NAMES,
    'the schema lists the colour names in js/themes.js'
);
assert.strictEqual(schema.properties.themes.maxItems, Themes.CARDS_PER_LINE, 'a family fills at most one gallery line');
const ID = new RegExp(schema.definitions.id.pattern);
const COLOR = new RegExp(schema.definitions.color.pattern);
// The styles (themes/styles/): a .json file of default colours and a .css file of rules that
// apply only under the style's own body class.
const styleSchema = JSON.parse(fs.readFileSync(path.join(ThemeFiles.STYLES_DIR, 'style.schema.json'), 'utf8'));
assert.deepStrictEqual(
    styleSchema.properties.colors.propertyNames.enum,
    Themes.COLOR_NAMES,
    'the style schema lists the colour names in js/themes.js'
);
const styleFiles = fs.readdirSync(ThemeFiles.STYLES_DIR);
Themes.STYLES.forEach(style => {
    const where = 'themes/styles/' + style;
    const problem = text => failures.push(where + text);
    if (!ID.test(style)) problem('.json: the file name must be lowercase words joined by hyphens');
    const file = JSON.parse(fs.readFileSync(path.join(ThemeFiles.STYLES_DIR, style + '.json'), 'utf8'));
    Object.keys(file).forEach(key => {
        if (!styleSchema.properties[key]) problem('.json: unknown field "' + key + '"');
    });
    if (typeof file.description !== 'string' || !file.description) problem('.json: "description" must be text');
    const colors = file.colors && typeof file.colors === 'object' ? file.colors : {};
    if (colors !== file.colors) problem('.json: "colors" must be an object');
    Object.keys(colors).forEach(color => {
        if (Themes.COLOR_NAMES.indexOf(color) < 0) problem('.json: colors: unknown field "' + color + '"');
        else if (!COLOR.test(colors[color]))
            problem('.json: ' + color + ' "' + colors[color] + '" is not a valid colour');
    });
    if (styleFiles.indexOf(style + '.css') < 0) {
        problem('.css is missing (a style needs both files)');
        return;
    }
    const css = fs
        .readFileSync(path.join(ThemeFiles.STYLES_DIR, style + '.css'), 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, '');
    const own = new RegExp('^\\.style-' + style + '(?![\\w-])');
    (css.match(/[^{}]+(?=\{)/g) || []).forEach(selectors => {
        if (/^\s*@/.test(selectors)) return;
        selectors.split(',').forEach(selector => {
            if (!own.test(selector.trim()))
                problem(
                    '.css: "' +
                        selector.trim() +
                        '" must start with .style-' +
                        style +
                        ', so it only affects this style'
                );
        });
    });
});
styleFiles
    .filter(name => /\.css$/.test(name) && Themes.STYLES.indexOf(name.replace(/\.css$/, '')) < 0)
    .forEach(name => failures.push('themes/styles/' + name + ': has no .json file beside it'));

const seen = {};
ThemeFiles.names().forEach(name => {
    const where = 'themes/' + name;
    let family;
    try {
        family = JSON.parse(fs.readFileSync(path.join(ThemeFiles.DIR, name), 'utf8'));
    } catch (error) {
        failures.push(where + ': not valid JSON (' + error.message + ')');
        return;
    }
    const problem = text => failures.push(where + ': ' + text);
    const unknown = (object, allowed, label) =>
        Object.keys(object).forEach(key => {
            if (allowed.indexOf(key) < 0) problem(label + 'unknown field "' + key + '"');
        });
    unknown(family, Object.keys(schema.properties), '');
    schema.required.forEach(key => {
        if (family[key] === undefined) problem('missing "' + key + '"');
    });
    if (family.id + '.json' !== name) problem('"id" must match the file name');
    if (typeof family.label !== 'string' || !family.label) problem('"label" must be a name');
    if (typeof family.note !== 'string') problem('"note" must be text');
    if (typeof family.order !== 'number') problem('"order" must be a number');
    if (Themes.STYLES.indexOf(family.style) < 0) problem('"style" must be one of ' + Themes.STYLES.join(', '));
    if (family.light !== undefined && typeof family.light !== 'boolean') problem('"light" must be true or false');
    const list = Array.isArray(family.themes) ? family.themes : [];
    if (!list.length || list.length > Themes.CARDS_PER_LINE)
        problem('"themes" must hold 1 to ' + Themes.CARDS_PER_LINE + ' themes');
    list.forEach((theme, index) => {
        const label = 'themes[' + index + '] ';
        unknown(theme, Object.keys(themeSchema.properties), label);
        if (!ID.test(theme.id || '')) problem(label + '"id" must be lowercase words joined by hyphens');
        else if (seen[theme.id]) problem(label + '"' + theme.id + '" is already used in themes/' + seen[theme.id]);
        else seen[theme.id] = name;
        if (typeof theme.label !== 'string' || !theme.label) problem(label + '"label" must be a name');
        if (theme.style !== undefined && Themes.STYLES.indexOf(theme.style) < 0) problem(label + 'unknown "style"');
        const colors = theme.colors && typeof theme.colors === 'object' ? theme.colors : {};
        if (colors !== theme.colors) problem(label + '"colors" must be an object');
        unknown(colors, Themes.COLOR_NAMES, label + 'colors: ');
        Object.keys(colors).forEach(color => {
            if (!COLOR.test(colors[color]))
                problem(label + color + ' "' + colors[color] + '" is not #rrggbb, rgba(r, g, b, a) or transparent');
        });
        const style = Themes.STYLE_COLORS[theme.style || family.style] || {};
        const missing = Themes.COLOR_NAMES.filter(color => !colors[color] && !style[color]);
        if (missing.length) problem(label + 'colors: missing ' + missing.join(', ') + ' (the style does not set them)');
    });
});
if (failures.length) {
    console.error(failures.join('\n'));
    process.exit(1);
}

Themes.themes.forEach(theme => {
    const c = {};
    Object.keys(theme.colors).forEach(name => {
        c[name] = parse(theme.colors[name]);
    });
    const pages = [c.base, c.glowA, c.glowB];
    let lowest = Infinity;
    const need = (label, ratio, minimum) => {
        lowest = Math.min(lowest, ratio / minimum);
        if (ratio < minimum) failures.push(theme.id + ': ' + label + ' ' + ratio.toFixed(2) + ' < ' + minimum);
    };

    pages.forEach((page, index) => {
        const where = ['page', 'glow A', 'glow B'][index];
        const surface = over(c.surface, page);
        const raised = over(c.raised, page);
        const tileOn = over(c.tileOn, page);
        need('text on ' + where, contrast(c.text, page), 7);
        need('muted on ' + where, contrast(c.muted, page), 4.5);
        need('accent on ' + where, contrast(c.accent, page), 4.5);
        need('text on surface/' + where, contrast(c.text, surface), 7);
        need('muted on surface/' + where, contrast(c.muted, surface), 4.5);
        need('accent on surface/' + where, contrast(c.accent, surface), 4.5);
        need('success on surface/' + where, contrast(c.success, surface), 4.5);
        need('danger on surface/' + where, contrast(c.danger, surface), 4.5);
        need('text on raised/' + where, contrast(c.text, raised), 7);
        need('muted on raised/' + where, contrast(c.muted, raised), 4.5);
        need('weekend card vs weekday card/' + where, contrast(raised, surface), 1.05);
        need('tile-on text/' + where, contrast(c.tileOnText, tileOn), 4.5);
        need('focus on surface/' + where, contrast(over(c.focus, surface), surface), 3);
        need('focus on ' + where, contrast(over(c.focus, page), page), 3);
        need('on tile vs off tile/' + where, contrast(tileOn, surface), 1.4);
    });

    const harshness = contrast(c.text, c.base);
    if (harshness > 17) failures.push(theme.id + ': text on page ' + harshness.toFixed(1) + ' is harsher than 17:1');
    const pageLight = luminance(c.base);
    if (theme.light && pageLight > 0.8) failures.push(theme.id + ': light page is close to white');
    if (!theme.light && pageLight < 0.004) failures.push(theme.id + ': page is pure black');
    if (!theme.light && pageLight > 0.05) failures.push(theme.id + ': dark page is too bright for an always-on screen');
    if (Themes.STYLES.indexOf(theme.style) < 0) failures.push(theme.id + ': unknown style ' + theme.style);
    report.push(theme.id + ' worst margin ×' + lowest.toFixed(2) + ', text/page ' + harshness.toFixed(1) + ':1');
});

// Every theme is reachable from the tree exactly once.
const grouped = [].concat(...Themes.groups.map(group => group.ids));
assert.deepStrictEqual(grouped.slice().sort(), Themes.ids.slice().sort(), 'each theme is in exactly one group');

if (process.argv.indexOf('--report') >= 0) console.log(report.join('\n'));
if (failures.length) {
    console.error(failures.join('\n'));
    process.exit(1);
}
console.log('Theme readability tests passed (' + Themes.ids.length + ' themes)');
