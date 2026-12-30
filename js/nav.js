/* Remote-control navigation as a pure function of the view state (no DOM). */
'use strict';

const View = require('./view.js');
const { PAGE, REGION } = View;

const KEY = {
    LEFT: 37,
    UP: 38,
    RIGHT: 39,
    DOWN: 40,
    ENTER: 13,
    BACK: 10009,
    ESC: 27,
    IME_DONE: 65376,
    IME_CANCEL: 65385,
    CHANNEL_UP: 427,
    CHANNEL_DOWN: 428,
    PAGE_UP: 33,
    PAGE_DOWN: 34,
    PLAY_PAUSE: 10252,
    PLAY: 415,
    P: 80 // P stands in for Play/Pause in the browser preview
};
// TV keys that must be registered with tizen.tvinputdevice before the app receives them.
const TV_KEYS = ['ChannelUp', 'ChannelDown'];
// Registered when the remote has them; a remote without them is fine (no error shown).
const OPTIONAL_TV_KEYS = ['MediaPlayPause', 'MediaPlay'];
// Play/Pause on a light opens its settings: a way that does not depend on holding OK.
const isSettingsKey = code => code === KEY.PLAY_PAUSE || code === KEY.PLAY || code === KEY.P;
const ROWS_PER_PAGE = 5;
const isPageUp = code => code === KEY.CHANNEL_UP || code === KEY.PAGE_UP;
const isPageDown = code => code === KEY.CHANNEL_DOWN || code === KEY.PAGE_DOWN;
const TABS = [PAGE.HOME, PAGE.SETTINGS, PAGE.DIRIGERA];
const FORECAST_COLUMN = 7; // days per column of the expanded forecast (Forecast.jsx)

function initialView() {
    // positions: the last focused row of each page, restored when the page is shown again
    // panelIndex/expanded: focused node and open groups of a tree in the details panel
    return {
        page: PAGE.HOME,
        region: REGION.TABS,
        tabIndex: 0,
        rowIndex: 0,
        positions: {},
        panelIndex: 0,
        expanded: {},
        editing: null,
        forgetArmedUntil: 0,
        forecastIndex: 0
    };
}

function withPage(view, page, region) {
    const positions = { ...view.positions, [view.page]: view.rowIndex };
    return {
        ...view,
        positions,
        page,
        region,
        rowIndex: positions[page] || 0,
        panelIndex: page === view.page ? view.panelIndex : 0
    };
}

const wrap = (index, direction, count) => (count ? (index + direction + count) % count : 0);

function selectTab(view, index) {
    return { ...withPage(view, TABS[index], REGION.TABS), tabIndex: index };
}

function showPage(view, page) {
    return withPage(view, page, REGION.CONTENT);
}

function focusRow(view, index) {
    return { ...view, region: REGION.CONTENT, rowIndex: index };
}

function focusPanel(view) {
    return { ...view, region: REGION.PANEL };
}

// The settings of one light (Home, opened by holding OK on its tile). rows: the row names it
// has, from 'power', 'brightness', 'warmth'; it opens on brightness when there is one.
function openLight(view, deviceId, rows) {
    return { ...view, region: REGION.LIGHT, lightId: deviceId, lightRow: Math.max(0, rows.indexOf('brightness')) };
}

// Focus regions: 'tabs', Home 'weather' / 'content' / 'forecast', and list 'content' / 'panel'.
// Returns null when the key is not handled (the browser keeps its default),
// otherwise { view, effect } where effect is null, 'activate', 'activateNode', 'quit', 'scrollUp',
// 'scrollDown', 'pageUp', 'pageDown', 'adjustUp', 'adjustDown', 'lightUp', 'lightDown' or
// 'lightToggle' or 'settings'. Channel Up/Down (Page Up/Down in a browser) move a page at a time.

// Opens or closes a tree group and focuses it.
function toggleGroup(view, groupId, index) {
    const expanded = { ...view.expanded };
    if (expanded[groupId]) delete expanded[groupId];
    else expanded[groupId] = true;
    return { ...view, region: REGION.PANEL, expanded, panelIndex: index };
}

// A tree in the details panel: Up/Down move, OK opens or closes a group or selects a theme,
// Right opens a group (or enters an open one), Left closes it or goes to the parent group,
// and Left on a closed group returns to the choices.
function handleTreeKey(view, code, nodes, result) {
    const index = Math.min(view.panelIndex || 0, nodes.length - 1);
    const node = nodes[index];
    const move = to => result({ ...view, panelIndex: Math.max(0, Math.min(to, nodes.length - 1)) });
    const parent = () => {
        for (let i = index; i >= 0; i--) if (nodes[i].kind === 'group') return i;
        return -1;
    };
    if (code === KEY.UP) return move(index - 1);
    if (code === KEY.DOWN) return move(index + 1);
    if (isPageUp(code)) return move(index - ROWS_PER_PAGE);
    if (isPageDown(code)) return move(index + ROWS_PER_PAGE);
    if (code === KEY.ENTER)
        return node.kind === 'group'
            ? result(toggleGroup(view, node.groupId, index))
            : result(
                  { ...view, panelIndex: index },
                  node.themeId || node.clockOption || node.wallpaperMode || node.wallpaperIntensity
                      ? 'activateNode'
                      : null
              );
    if (code === KEY.RIGHT) {
        if (node.kind !== 'group') return result();
        if (!node.expanded) return result(toggleGroup(view, node.groupId, index));
        return node.childCount ? move(index + 1) : result();
    }
    if (code === KEY.LEFT) {
        if (node.kind === 'group' && node.expanded) return result(toggleGroup(view, node.groupId, index));
        if (node.kind !== 'group') return parent() < 0 ? result({ ...view, region: REGION.CONTENT }) : move(parent());
        return result({ ...view, region: REGION.CONTENT });
    }
    return null;
}

// Spatial movement through items laid out on lines (sections may have different widths).
// layout: one { line, x } per item in reading order; x is the item's horizontal centre (0..1).
// Left/Right move along the line; Up/Down go to the nearest line above/below and pick the item
// closest in x. Returns the new index, or -1 at an edge.
function gridMove(layout, index, code) {
    const here = layout[index];
    if (!here) return -1;
    if (code === KEY.LEFT) return index > 0 && layout[index - 1].line === here.line ? index - 1 : -1;
    if (code === KEY.RIGHT) return index + 1 < layout.length && layout[index + 1].line === here.line ? index + 1 : -1;
    const step = code === KEY.UP ? -1 : 1;
    let line = null;
    layout.forEach(item => {
        const distance = (item.line - here.line) * step;
        if (distance > 0 && (line === null || distance < (line - here.line) * step)) line = item.line;
    });
    if (line === null) return -1;
    let best = -1;
    layout.forEach((item, i) => {
        if (item.line === line && (best < 0 || Math.abs(item.x - here.x) < Math.abs(layout[best].x - here.x))) best = i;
    });
    return best;
}

// Moves up to `lines` lines at once (Channel Up/Down), stopping at the edge.
function gridPage(layout, index, code, lines) {
    let current = index;
    for (let i = 0; i < lines; i++) {
        const next = gridMove(layout, current, code);
        if (next < 0) break;
        current = next;
    }
    return current;
}

// Home tiles: arrows move spatially, Up from the top line reaches the menu, Left from the first
// item of a line reaches the weather card, Channel Up/Down adjust the focused tile.
function handleGridKey(view, code, layout, result) {
    const index = view.rowIndex;
    const arrow = code === KEY.UP || code === KEY.DOWN || code === KEY.LEFT || code === KEY.RIGHT;
    if (arrow) {
        const next = gridMove(layout, index, code);
        if (next >= 0) return result({ ...view, rowIndex: next });
        if (code === KEY.UP) return result({ ...view, region: REGION.TABS });
        if (code === KEY.LEFT) return result({ ...view, region: REGION.WEATHER });
        return result();
    }
    if (isPageUp(code)) return result(null, 'adjustUp');
    if (isPageDown(code)) return result(null, 'adjustDown');
    if (code === KEY.ENTER) return result(null, 'activate');
    if (isSettingsKey(code)) return result(null, 'settings');
    return null;
}

// Cards in the details panel (the theme gallery): arrows move spatially, Channel Up/Down jump
// three lines, OK applies, Left from the first card of a line returns to the choices.
function handlePanelGridKey(view, code, nodes, result) {
    const layout = nodes;
    const index = Math.min(view.panelIndex, nodes.length - 1);
    if (code === KEY.UP || code === KEY.DOWN || code === KEY.LEFT || code === KEY.RIGHT) {
        const next = gridMove(layout, index, code);
        if (next >= 0) return result({ ...view, panelIndex: next });
        return code === KEY.LEFT ? result({ ...view, region: REGION.CONTENT }) : result();
    }
    if (isPageUp(code)) return result({ ...view, panelIndex: gridPage(layout, index, KEY.UP, ROWS_PER_PAGE - 2) });
    if (isPageDown(code)) return result({ ...view, panelIndex: gridPage(layout, index, KEY.DOWN, ROWS_PER_PAGE - 2) });
    if (code === KEY.ENTER) return result({ ...view, panelIndex: index }, 'activateNode');
    return null;
}

// Expanded forecast: the days are two columns of FORECAST_COLUMN rows; arrows move between
// them and the focused day fills the panel above. Index -1 is the indoor strip, above the days.
// panelNodes: { days, indoor } (how many days are shown, and whether there is an indoor strip).
function handleForecastKey(view, code, context) {
    const result = context.result;
    if (context.back || code === KEY.ENTER) return result({ ...view, region: REGION.WEATHER });
    const nodes = context.panelNodes;
    const info = nodes && typeof nodes.days === 'number' ? nodes : { days: 0, indoor: false };
    const index = Math.min(typeof view.forecastIndex === 'number' ? view.forecastIndex : 0, info.days - 1);
    const go = next => result({ ...view, forecastIndex: next });
    const handled = [KEY.UP, KEY.DOWN, KEY.LEFT, KEY.RIGHT].indexOf(code) >= 0 || isPageUp(code) || isPageDown(code);
    if (!handled) return null;
    if (index < 0) return code === KEY.DOWN && info.days ? go(0) : result();
    const column = Math.floor(index / FORECAST_COLUMN);
    const row = index % FORECAST_COLUMN;
    if (code === KEY.UP) return row > 0 ? go(index - 1) : info.indoor ? go(-1) : result();
    if (code === KEY.DOWN) return row < FORECAST_COLUMN - 1 && index + 1 < info.days ? go(index + 1) : result();
    if (code === KEY.LEFT || isPageUp(code)) return column > 0 ? go(index - FORECAST_COLUMN) : result();
    // Right or Page Down: to the same row of the second column (or its last day).
    return column === 0 && info.days > FORECAST_COLUMN
        ? go(Math.min(index + FORECAST_COLUMN, info.days - 1))
        : result();
}

// Light settings: Up/Down choose a row, Left/Right (or Channel Up/Down) adjust it, OK switches
// the light on or off from any row, Back closes. panelNodes: the row names.
function handleLightKey(view, code, context) {
    const result = context.result;
    const rows = context.panelNodes || [];
    const row = rows[Math.min(view.lightRow || 0, rows.length - 1)];
    if (context.back) return result({ ...view, region: REGION.CONTENT });
    if (code === KEY.UP || code === KEY.DOWN) {
        const next = Math.max(0, Math.min(rows.length - 1, (view.lightRow || 0) + (code === KEY.UP ? -1 : 1)));
        return result({ ...view, lightRow: next });
    }
    const up = code === KEY.RIGHT || isPageUp(code);
    const down = code === KEY.LEFT || isPageDown(code);
    if ((up || down) && row !== 'power') return result(null, up ? 'lightUp' : 'lightDown');
    if (up || down) return result();
    if (code === KEY.ENTER) return result(null, 'lightToggle');
    return null;
}

// The Home weather card: OK expands the forecast, Right goes to the tiles, Up/Back to the menu.
function handleWeatherKey(view, code, context) {
    const result = context.result;
    if (context.back || code === KEY.UP) return result({ ...view, region: REGION.TABS });
    if (code === KEY.RIGHT && context.rowCount)
        return result(focusRow(view, Math.min(view.rowIndex, context.rowCount - 1)));
    if (code === KEY.ENTER) return result({ ...view, region: REGION.FORECAST, forecastIndex: 0 });
    if (code === KEY.LEFT || code === KEY.DOWN) return result();
    return null;
}

// The details panel: theme cards (spatial), a tree, or text that just scrolls.
function handlePanelKey(view, code, context) {
    const result = context.result;
    const nodes = context.panelNodes;
    if (context.back) return result({ ...view, region: REGION.CONTENT });
    if (nodes && nodes.length && nodes[0].line !== undefined) return handlePanelGridKey(view, code, nodes, result);
    if (nodes && nodes.length) return handleTreeKey(view, code, nodes, result);
    if (code === KEY.LEFT) return result({ ...view, region: REGION.CONTENT });
    if (code === KEY.UP) return result(null, 'scrollUp');
    if (code === KEY.DOWN) return result(null, 'scrollDown');
    if (isPageUp(code)) return result(null, 'pageUp');
    if (isPageDown(code)) return result(null, 'pageDown');
    if (code === KEY.RIGHT || code === KEY.ENTER) return result();
    return null;
}

// Back from the choices focuses their menu. From the Settings/Dirigera menu it returns to
// Home; only the Home menu quits. Diagnostics returns to Dirigera.
function handleBack(view, result) {
    if (view.page === PAGE.DIAGNOSTICS) return result(showPage(view, PAGE.DIRIGERA));
    if (View.inContent(view)) return result({ ...view, region: REGION.TABS });
    if (view.page === PAGE.SETTINGS || view.page === PAGE.DIRIGERA) return result(selectTab(view, 0));
    return result(null, 'quit');
}

// The top menu: Left/Right switch tabs (wrapping), Down enters the page.
function handleTabsKey(view, code, context) {
    const result = context.result;
    if (context.back) return handleBack(view, result);
    if (code === KEY.LEFT) return result(selectTab(view, wrap(view.tabIndex, -1, TABS.length)));
    if (code === KEY.RIGHT) return result(selectTab(view, wrap(view.tabIndex, 1, TABS.length)));
    if (code === KEY.DOWN && View.onHome(view)) return result({ ...view, region: REGION.WEATHER });
    if (code === KEY.DOWN && context.rowCount)
        return result(focusRow(view, Math.min(view.rowIndex, context.rowCount - 1)));
    if (code === KEY.DOWN || code === KEY.UP || code === KEY.ENTER) return result();
    return null;
}

// The page's content: Home tiles (spatial), or a vertical list of choices.
function handleContentKey(view, code, context) {
    const result = context.result;
    const last = Math.max(context.rowCount - 1, 0);
    if (context.back) return handleBack(view, result);
    if (Array.isArray(context.layout)) return handleGridKey(view, code, context.layout, result);
    if (code === KEY.UP) {
        return result(view.rowIndex > 0 ? { ...view, rowIndex: view.rowIndex - 1 } : { ...view, region: REGION.TABS });
    }
    if (code === KEY.DOWN) return result({ ...view, rowIndex: Math.min(view.rowIndex + 1, last) });
    if (isPageUp(code)) return result({ ...view, rowIndex: Math.max(view.rowIndex - ROWS_PER_PAGE, 0) });
    if (isPageDown(code)) return result({ ...view, rowIndex: Math.min(view.rowIndex + ROWS_PER_PAGE, last) });
    if (code === KEY.LEFT) return result({ ...view, region: REGION.TABS });
    if (code === KEY.RIGHT) return result(focusPanel(view));
    if (code === KEY.ENTER) return result(null, 'activate');
    return null;
}

const HANDLERS = {
    [REGION.FORECAST]: handleForecastKey,
    [REGION.LIGHT]: handleLightKey,
    [REGION.WEATHER]: handleWeatherKey,
    [REGION.PANEL]: handlePanelKey,
    [REGION.TABS]: handleTabsKey,
    [REGION.CONTENT]: handleContentKey
};

// One remote key in the current view. rowCount: the page's rows (or tiles).
// layout: an array of { line, x } lays the content out spatially (Home tiles and scenes);
// anything else means a vertical list.
// panelNodes: what the focused region moves through: the details panel's tree or cards (or none:
// the panel just scrolls), a light's row names, or the forecast's { days, indoor }.
function handleKey(view, code, rowCount, layout, panelNodes) {
    if (view.editing) return null; // the text entry handles its own keys
    const context = {
        rowCount,
        layout,
        panelNodes,
        back: code === KEY.BACK || code === KEY.ESC,
        result: (next, effect) => ({ view: next || view, effect: effect || null })
    };
    return (HANDLERS[view.region] || handleContentKey)(view, code, context);
}

// The fields that say where the focus is: a change in any of them is a move (and its sound).
const FOCUS_FIELDS = ['page', 'region', 'tabIndex', 'rowIndex', 'panelIndex', 'lightRow', 'expanded', 'forecastIndex'];
const focusChanged = (before, after) => FOCUS_FIELDS.some(field => before[field] !== after[field]);

module.exports = {
    FORECAST_COLUMN,
    focusChanged,
    KEY,
    TV_KEYS,
    OPTIONAL_TV_KEYS,
    TABS,
    initialView,
    selectTab,
    showPage,
    focusRow,
    focusPanel,
    openLight,
    toggleGroup,
    gridMove,
    handleKey
};
