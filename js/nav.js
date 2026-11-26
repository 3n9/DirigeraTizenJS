/* Remote-control navigation as a pure function of the view state (no DOM). */
'use strict';

const KEY = { LEFT: 37, UP: 38, RIGHT: 39, DOWN: 40, ENTER: 13, BACK: 10009, ESC: 27, IME_DONE: 65376, IME_CANCEL: 65385 };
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
// otherwise { view, effect } where effect is null, 'activate', 'quit', 'scrollUp' or 'scrollDown'.
function handleKey(view, code, rowCount) {
    if (view.editing) return null; // the text entry handles its own keys
    const result = (next, effect) => ({ view: next || view, effect: effect || null });
    const back = code === KEY.BACK || code === KEY.ESC;

    if (view.region === 'panel') {
        if (back || code === KEY.LEFT) return result({ ...view, region: 'content' });
        if (code === KEY.UP) return result(null, 'scrollUp');
        if (code === KEY.DOWN) return result(null, 'scrollDown');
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
        if (code === KEY.DOWN && view.page !== 'home' && rowCount) {
            return result(focusRow(view, Math.min(view.rowIndex, rowCount - 1)));
        }
        if (code === KEY.DOWN || code === KEY.UP || code === KEY.ENTER) return result();
        return null;
    }
    if (code === KEY.UP) return result(view.rowIndex > 0 ? { ...view, rowIndex: view.rowIndex - 1 } : { ...view, region: 'tabs' });
    if (code === KEY.DOWN) return result({ ...view, rowIndex: Math.min(view.rowIndex + 1, Math.max(rowCount - 1, 0)) });
    if (code === KEY.LEFT) return result({ ...view, region: 'tabs' });
    if (code === KEY.RIGHT) return result(focusPanel(view));
    if (code === KEY.ENTER) return result(null, 'activate');
    return null;
}

module.exports = { KEY, TABS, initialView, selectTab, showPage, focusRow, focusPanel, handleKey };
