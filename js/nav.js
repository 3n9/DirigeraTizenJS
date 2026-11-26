/* Remote-control navigation as a pure function of the view state (no DOM). */
'use strict';

const KEY = {
    LEFT: 37, UP: 38, RIGHT: 39, DOWN: 40, ENTER: 13, BACK: 10009, ESC: 27, IME_DONE: 65376, IME_CANCEL: 65385,
    CHANNEL_UP: 427, CHANNEL_DOWN: 428, PAGE_UP: 33, PAGE_DOWN: 34
};
// TV keys that must be registered with tizen.tvinputdevice before the app receives them.
const TV_KEYS = ['ChannelUp', 'ChannelDown'];
const ROWS_PER_PAGE = 5;
const isPageUp = code => code === KEY.CHANNEL_UP || code === KEY.PAGE_UP;
const isPageDown = code => code === KEY.CHANNEL_DOWN || code === KEY.PAGE_DOWN;
const TABS = ['home', 'settings', 'dirigera'];

function initialView() {
    // positions: the last focused row of each page, restored when the page is shown again
    // panelIndex/expanded: focused node and open groups of a tree in the details panel
    return {
        page: 'home', region: 'tabs', tabIndex: 0, rowIndex: 0, positions: {}, panelIndex: 0, expanded: {},
        editing: null, forgetArmedUntil: 0
    };
}

function withPage(view, page, region) {
    const positions = { ...view.positions, [view.page]: view.rowIndex };
    return { ...view, positions, page, region, rowIndex: positions[page] || 0,
        panelIndex: page === view.page ? view.panelIndex : 0 };
}

const wrap = (index, direction, count) => (count ? (index + direction + count) % count : 0);

function selectTab(view, index) {
    return { ...withPage(view, TABS[index], 'tabs'), tabIndex: index };
}

function showPage(view, page) {
    return withPage(view, page, 'content');
}

function focusRow(view, index) {
    return { ...view, region: 'content', rowIndex: index };
}

function focusPanel(view) {
    return { ...view, region: 'panel' };
}

// Focus regions: 'tabs', Home 'weather' / 'content' / 'forecast', and list 'content' / 'panel'.
// Returns null when the key is not handled (the browser keeps its default),
// otherwise { view, effect } where effect is null, 'activate', 'quit', 'scrollUp', 'scrollDown',
// 'pageUp', 'pageDown', 'adjustUp' or 'adjustDown'. Channel Up/Down (Page Up/Down in a browser) move a page at a time.
// Opens or closes a tree group and focuses it.
function toggleGroup(view, groupId, index) {
    const expanded = { ...view.expanded };
    if (expanded[groupId]) delete expanded[groupId];
    else expanded[groupId] = true;
    return { ...view, region: 'panel', expanded, panelIndex: index };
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
    if (code === KEY.ENTER) return node.kind === 'group' ? result(toggleGroup(view, node.groupId, index))
        : result({ ...view, panelIndex: index }, node.themeId || node.clockOption ? 'activateNode' : null);
    if (code === KEY.RIGHT) {
        if (node.kind !== 'group') return result();
        if (!node.expanded) return result(toggleGroup(view, node.groupId, index));
        return node.childCount ? move(index + 1) : result();
    }
    if (code === KEY.LEFT) {
        if (node.kind === 'group' && node.expanded) return result(toggleGroup(view, node.groupId, index));
        if (node.kind !== 'group') return parent() < 0 ? result({ ...view, region: 'content' }) : move(parent());
        return result({ ...view, region: 'content' });
    }
    return null;
}

// A grid of tiles (Home): arrows move in two directions, Channel Up/Down adjust the focused tile.
function handleGridKey(view, code, count, columns, result) {
    const index = view.rowIndex;
    const move = to => result({ ...view, rowIndex: to });
    if (code === KEY.UP) return index >= columns ? move(index - columns) : result({ ...view, region: 'tabs' });
    if (code === KEY.DOWN) {
        const lastRow = Math.floor((count - 1) / columns);
        return Math.floor(index / columns) < lastRow ? move(Math.min(index + columns, count - 1)) : result();
    }
    if (code === KEY.LEFT) return index % columns > 0 ? move(index - 1) : result({ ...view, region: 'weather' });
    if (code === KEY.RIGHT) return index % columns < columns - 1 && index + 1 < count ? move(index + 1) : result();
    if (isPageUp(code)) return result(null, 'adjustUp');
    if (isPageDown(code)) return result(null, 'adjustDown');
    if (code === KEY.ENTER) return result(null, 'activate');
    return null;
}

// columns > 1 lays the content out as a grid (Home tiles); otherwise it is a vertical list.
// panelNodes: tree nodes shown in the details panel (or none: the panel just scrolls).
function handleKey(view, code, rowCount, columns, panelNodes) {
    if (view.editing) return null; // the text entry handles its own keys
    const result = (next, effect) => ({ view: next || view, effect: effect || null });
    const back = code === KEY.BACK || code === KEY.ESC;

    if (view.page === 'home' && view.region === 'forecast') {
        if (back || code === KEY.ENTER) return result({ ...view, region: 'weather' });
        if (code === KEY.UP) return result(null, 'scrollUp');
        if (code === KEY.DOWN) return result(null, 'scrollDown');
        if (isPageUp(code)) return result(null, 'pageUp');
        if (isPageDown(code)) return result(null, 'pageDown');
        return null;
    }
    if (view.page === 'home' && view.region === 'weather') {
        if (back || code === KEY.UP) return result({ ...view, region: 'tabs' });
        if (code === KEY.RIGHT && rowCount) return result(focusRow(view, Math.min(view.rowIndex, rowCount - 1)));
        if (code === KEY.ENTER) return result({ ...view, region: 'forecast' });
        if (code === KEY.LEFT || code === KEY.DOWN) return result();
        return null;
    }

    if (view.region === 'panel') {
        if (back) return result({ ...view, region: 'content' });
        if (panelNodes && panelNodes.length) return handleTreeKey(view, code, panelNodes, result);
        if (code === KEY.LEFT) return result({ ...view, region: 'content' });
        if (code === KEY.UP) return result(null, 'scrollUp');
        if (code === KEY.DOWN) return result(null, 'scrollDown');
        if (isPageUp(code)) return result(null, 'pageUp');
        if (isPageDown(code)) return result(null, 'pageDown');
        if (code === KEY.RIGHT || code === KEY.ENTER) return result();
        return null;
    }
    if (back) {
        if (view.page === 'diagnostics') return result(showPage(view, 'dirigera'));
        if (view.region === 'content') return result({ ...view, region: 'tabs' });
        return result(null, 'quit');
    }
    if (view.region === 'tabs') {
        if (code === KEY.LEFT) return result(selectTab(view, wrap(view.tabIndex, -1, TABS.length)));
        if (code === KEY.RIGHT) return result(selectTab(view, wrap(view.tabIndex, 1, TABS.length)));
        if (code === KEY.DOWN && view.page === 'home') return result({ ...view, region: 'weather' });
        if (code === KEY.DOWN && rowCount) {
            return result(focusRow(view, Math.min(view.rowIndex, rowCount - 1)));
        }
        if (code === KEY.DOWN || code === KEY.UP || code === KEY.ENTER) return result();
        return null;
    }
    if (columns > 1) return handleGridKey(view, code, rowCount, columns, result);
    if (code === KEY.UP) return result(view.rowIndex > 0 ? { ...view, rowIndex: view.rowIndex - 1 } : { ...view, region: 'tabs' });
    if (code === KEY.DOWN) return result({ ...view, rowIndex: Math.min(view.rowIndex + 1, Math.max(rowCount - 1, 0)) });
    if (isPageUp(code)) return result({ ...view, rowIndex: Math.max(view.rowIndex - ROWS_PER_PAGE, 0) });
    if (isPageDown(code)) return result({ ...view, rowIndex: Math.min(view.rowIndex + ROWS_PER_PAGE, Math.max(rowCount - 1, 0)) });
    if (code === KEY.LEFT) return result({ ...view, region: 'tabs' });
    if (code === KEY.RIGHT) return result(focusPanel(view));
    if (code === KEY.ENTER) return result(null, 'activate');
    return null;
}

module.exports = { KEY, TV_KEYS, TABS, initialView, selectTab, showPage, focusRow, focusPanel, toggleGroup, handleKey };
