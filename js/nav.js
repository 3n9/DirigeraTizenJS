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
    return { page: 'home', region: 'tabs', tabIndex: 0, rowIndex: 0, positions: {}, editing: null, forgetArmedUntil: 0 };
}

function withPage(view, page, region) {
    const positions = { ...view.positions, [view.page]: view.rowIndex };
    return { ...view, positions, page, region, rowIndex: positions[page] || 0 };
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

// Focus regions: 'tabs' (top menu) -> 'content' (choices on the left) -> 'panel' (details on the right).
// Returns null when the key is not handled (the browser keeps its default),
// otherwise { view, effect } where effect is null, 'activate', 'quit', 'scrollUp', 'scrollDown',
// 'pageUp', 'pageDown', 'adjustUp' or 'adjustDown'. Channel Up/Down (Page Up/Down in a browser) move a page at a time.
// A grid of tiles (Home): arrows move in two directions, Channel Up/Down adjust the focused tile.
function handleGridKey(view, code, count, columns, result) {
    const index = view.rowIndex;
    const move = to => result({ ...view, rowIndex: to });
    if (code === KEY.UP) return index >= columns ? move(index - columns) : result({ ...view, region: 'tabs' });
    if (code === KEY.DOWN) {
        const lastRow = Math.floor((count - 1) / columns);
        return Math.floor(index / columns) < lastRow ? move(Math.min(index + columns, count - 1)) : result();
    }
    if (code === KEY.LEFT) return index % columns > 0 ? move(index - 1) : result();
    if (code === KEY.RIGHT) return index % columns < columns - 1 && index + 1 < count ? move(index + 1) : result();
    if (isPageUp(code)) return result(null, 'adjustUp');
    if (isPageDown(code)) return result(null, 'adjustDown');
    if (code === KEY.ENTER) return result(null, 'activate');
    return null;
}

// columns > 1 lays the content out as a grid (Home tiles); otherwise it is a vertical list.
function handleKey(view, code, rowCount, columns) {
    if (view.editing) return null; // the text entry handles its own keys
    const result = (next, effect) => ({ view: next || view, effect: effect || null });
    const back = code === KEY.BACK || code === KEY.ESC;

    if (view.region === 'panel') {
        if (back || code === KEY.LEFT) return result({ ...view, region: 'content' });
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

module.exports = { KEY, TV_KEYS, TABS, initialView, selectTab, showPage, focusRow, focusPanel, handleKey };
