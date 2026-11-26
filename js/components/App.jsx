import { useState, useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import * as Nav from '../nav.js';
import { buildRows } from '../rows.js';
import { TILE_COLUMNS } from '../tiles.js';
import { buildTree } from '../tree.js';
import Themes from '../themes.js';
import { useStore } from './useStore.js';
import { TabBar } from './TabBar.jsx';
import { RowList } from './RowList.jsx';
import { Panel } from './Panel.jsx';
import { Home } from './Home.jsx';

const HEADINGS = {
    settings: ['Home settings', 'Preferences for the future home screen'],
    dirigera: ['DIRIGERA hub', 'Connect, pair, and browse hub inventory'],
    diagnostics: ['Diagnostics', 'Connectivity details and test results']
};
const FORGET_CONFIRM_MS = 5000;

function modeText(platform, state) {
    if (platform.preview) return 'SAMPLE DATA · BROWSER PREVIEW';
    if (state.pairing.phase !== 'idle') return 'PAIRING';
    return state.settings.token ? 'PAIRED' : 'NOT PAIRED';
}

function hintText(view, hasTree, settingsSection) {
    if (view.editing) return 'OK: save · Back: cancel';
    if (view.page === 'home' && view.region === 'forecast') return 'Up/Down: scroll · CH▲/▼: page · Back/OK: weather card';
    if (view.page === 'home' && view.region === 'weather') return 'OK: 14-day forecast · Right: devices · Up/Back: menu';
    if (view.page === 'home' && view.region === 'content') return 'Arrows: move · OK: on/off or run scene · CH▲/▼: brightness · Back: menu';
    if (view.region === 'panel' && hasTree) return view.page === 'settings'
        ? settingsSection === 'clock' ? 'Up/Down: move · OK: switch · Left/Back: choices'
            : 'Up/Down: move · OK: open/select · Right: open · Left: close · Back: choices'
        : 'Up/Down: move · OK/Right: open · Left: close · Back: choices';
    if (view.region === 'panel') return 'Up/Down: scroll · CH▲/▼: page · Left/Back: choices';
    if (view.region === 'content') {
        const details = view.page === 'diagnostics' ? 'Right: log' : view.page === 'settings'
            ? settingsSection ? 'Right: options' : '' : 'Right: details';
        return 'Up/Down: move · CH▲/▼: page · OK: select' + (details ? ' · ' + details : '') +
            ' · Back: ' + (view.page === 'diagnostics' ? 'Dirigera' : 'menu');
    }
    if (view.page === 'home') return 'Left/Right: menu · Down: weather · Back: exit';
    return 'Left/Right: menu · Down: choices · OK: select · Back: exit';
}

// Arrows scroll a few lines; Channel Up/Down scroll most of the visible height, with a little
// overlap so the reader keeps their place.
const SCROLL_FRACTION = { scrollUp: -0.3, scrollDown: 0.3, pageUp: -0.85, pageDown: 0.85 };

function scrollPanel(element, effect) {
    if (!element) return;
    const step = Math.round(Math.max(200, element.clientHeight) * SCROLL_FRACTION[effect]);
    element.scrollTop = Math.max(0, element.scrollTop + step);
}

export function App({ store, platform }) {
    const state = useStore(store);
    const settings = state.settings;
    const [view, setView] = useState(Nav.initialView);
    const [, setTick] = useState(0); // redraw for timed text (forget confirmation, pairing countdown)

    const rows = buildRows(view.page, state, view, Date.now());
    const rowIndex = Math.min(view.rowIndex, Math.max(rows.length - 1, 0));
    const settingsSection = current => {
        const item = buildRows('settings', state, current, Date.now())[current.rowIndex];
        return item && (item.id === 'clock' || item.id === 'theme') ? item.id : null;
    };
    const treeFor = current => {
        if (current.page === 'dirigera') return buildTree(state.inventory, current.expanded);
        if (current.page !== 'settings' || current.region !== 'panel' || !settingsSection(current)) return [];
        if (settingsSection(current) !== 'clock') return Themes.buildTree(settings.theme, current.expanded);
        return [
            { key: 'clock-timeFormat', kind: 'option', clockOption: 'timeFormat', title: 'Time format',
                detail: settings.timeFormat === '24' ? '24-hour · OK: switch' : '12-hour · OK: switch' },
            { key: 'clock-showSeconds', kind: 'option', clockOption: 'showSeconds', title: 'Show seconds',
                detail: (settings.showSeconds ? 'On' : 'Off') + ' · OK: switch' }
        ];
    };
    // Entering a Settings section starts on its first option, or on the current theme.
    const openSection = current => {
        const next = { ...Nav.focusPanel(current), panelIndex: 0 };
        if (settingsSection(current) !== 'theme') return next;
        const shown = Themes.reveal(settings.theme, current.expanded);
        return { ...next, expanded: shown.expanded, panelIndex: shown.index };
    };
    const tree = treeFor(view);
    const panelIndex = Math.min(view.panelIndex, Math.max(tree.length - 1, 0));

    // Count down the pairing window once a second.
    const pairingWaiting = state.pairing.phase === 'waiting';
    useEffect(() => {
        if (!pairingWaiting) return undefined;
        const timer = setInterval(() => setTick(tick => tick + 1), 1000);
        return () => clearInterval(timer);
    }, [pairingWaiting]);

    useLayoutEffect(() => { Themes.apply(document.body, settings.theme); }, [settings.theme]);

    function confirmForget() {
        if (Date.now() >= view.forgetArmedUntil) {
            setView(current => ({ ...current, forgetArmedUntil: Date.now() + FORGET_CONFIRM_MS }));
            setTimeout(() => setTick(tick => tick + 1), FORGET_CONFIRM_MS + 100);
            return;
        }
        setView(current => ({ ...current, forgetArmedUntil: 0 }));
        store.forgetPairing();
    }

    const startEdit = field => setView(current => ({ ...current, editing: field }));

    function finishEdit(field, commit, value) {
        setView(current => ({ ...current, editing: null }));
        if (!commit) return;
        if (field === 'address') store.setAddress(value);
        else store.setLocation(value);
    }

    const actions = {
        location: () => startEdit('location'),
        address: () => startEdit('address'),
        theme: () => setView(openSection),
        clock: () => setView(openSection),
        scan: store.scan,
        pick: row => store.pickHub(row.hub),
        status: store.checkStatus,
        trust: store.trustProposed,
        pairBegin: store.startPairing,
        pairCancel: store.cancelPairing,
        inventory: store.refreshInventory,
        forget: confirmForget,
        device: row => store.toggleDevice(row.deviceId),
        scene: row => store.triggerScene(row.sceneId),
        diagnostics: () => setView(current => Nav.showPage(current, 'diagnostics')),
        return: () => setView(current => Nav.showPage(current, 'dirigera')),
        service: store.loadServiceInfo,
        direct: store.directHttpsTest
    };

    function activate(row) {
        const action = row && !row.disabled && actions[row.id];
        if (action) action(row);
    }

    // The document listener is registered once, right after the first render, and always calls the latest handler.
    const panel = useRef(null);
    // Keys pressed faster than the TV redraws must see the view the previous key produced,
    // not the one from the last render.
    const latestView = useRef(view);
    latestView.current = view;
    const onKey = useRef(null);
    onKey.current = event => {
        const current = latestView.current;
        if (current.page === 'settings' && current.region === 'content' && event.keyCode === Nav.KEY.RIGHT &&
            !settingsSection(current)) {
            event.preventDefault();
            return;
        }
        const columns = current.page === 'home' ? TILE_COLUMNS : 1;
        const result = Nav.handleKey({ ...current, rowIndex: Math.min(current.rowIndex, Math.max(rows.length - 1, 0)) },
            event.keyCode, rows.length, columns, treeFor(current));
        if (!result) return;
        event.preventDefault();
        if (result.effect === 'activate') activate(rows[result.view.rowIndex]);
        else if (result.effect === 'activateNode') {
            const node = treeFor(current)[result.view.panelIndex];
            if (node && node.themeId) store.setTheme(node.themeId);
            if (node && node.clockOption === 'timeFormat') store.setTimeFormat(settings.timeFormat === '24' ? '12' : '24');
            if (node && node.clockOption === 'showSeconds') store.setShowSeconds(!settings.showSeconds);
        }
        else if (result.effect === 'quit') store.quit();
        else if (result.effect === 'adjustUp' || result.effect === 'adjustDown') {
            const tile = rows[result.view.rowIndex];
            if (tile && tile.canDim) store.dimDevice(tile.deviceId, result.effect === 'adjustUp' ? 1 : -1);
        }
        else if (SCROLL_FRACTION[result.effect]) scrollPanel(panel.current, result.effect);
        else {
            const next = current.page === 'settings' && current.region === 'content' && result.view.region === 'panel'
                ? openSection(current) : result.view;
            latestView.current = next;
            setView(next);
        }
    };
    useLayoutEffect(() => {
        const listener = event => onKey.current(event);
        document.addEventListener('keydown', listener);
        return () => document.removeEventListener('keydown', listener);
    }, []);

    const heading = HEADINGS[view.page];
    return [
        <header key="top" class="topbar">
            <div class="brand">DIRIGERA</div>
            <TabBar tabs={Nav.TABS} selected={view.tabIndex} focused={view.region === 'tabs'}
                onSelect={index => setView(current => Nav.selectTab(current, index))} />
            <div id="mode" class="mode">{modeText(platform, state)}</div>
        </header>,
        <main key="main" id="main" aria-live="polite">
            <div id="page-heading">
                {heading ? [<h1 key="title">{heading[0]}</h1>, <p key="subtitle">{heading[1]}</p>] : null}
            </div>
            <div id="content">
                {view.page === 'home' ? <Home state={state} tiles={rows} focusedIndex={view.region === 'content' ? rowIndex : -1}
                    weatherFocused={view.region === 'weather'} expanded={view.region === 'forecast'} forecastRef={panel}
                    onClickWeather={() => setView(current => ({ ...current, region: 'forecast' }))}
                    onClickTile={(tile, index) => { setView(current => Nav.focusRow(current, index)); activate(tile); }} /> : (
                    <div class={'layout' + (view.page === 'settings' && view.region !== 'panel' ? ' settings-idle' : '')}>
                        <RowList rows={rows} focusedIndex={view.region === 'content' ? rowIndex : -1} editing={view.editing}
                            settings={settings} onFinishEdit={finishEdit}
                            onClickRow={(row, index) => { setView(current => Nav.focusRow(current, index)); activate(row); }} />
                        {view.page !== 'settings' || view.region === 'panel' ? <Panel page={view.page} state={state}
                            settingsSection={settingsSection(view)} panelRef={panel} focused={view.region === 'panel'}
                            onClick={() => setView(current => Nav.focusPanel(current))}
                            tree={tree} focusedNode={panelIndex}
                            onClickNode={(node, index) => {
                                setView(current => (node.kind === 'group'
                                    ? Nav.toggleGroup(current, node.groupId, index) : { ...current, region: 'panel', panelIndex: index }));
                                if (node.themeId) store.setTheme(node.themeId);
                                if (node.clockOption === 'timeFormat') store.setTimeFormat(settings.timeFormat === '24' ? '12' : '24');
                                if (node.clockOption === 'showSeconds') store.setShowSeconds(!settings.showSeconds);
                            }} /> : null}
                    </div>
                )}
            </div>
        </main>,
        <footer key="footer">
            <span id="hint">{hintText(view, tree.length > 0, settingsSection(view))}</span>
            <span id="toast" role="status">{state.lastNotice}</span>
        </footer>
    ];
}
