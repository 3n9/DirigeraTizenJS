import { useState, useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import * as Nav from '../nav.js';
import { buildRows, settingsSection as sectionAt } from '../rows.js';
import { buildTree } from '../tree.js';
import Themes from '../themes.js';
import ClockText from '../clock.js';
import NavigationSound from '../navigation-sound.js';
import Weather from '../weather.js';
import Climate from '../climate.js';
import { useStore } from './useStore.js';
import { useHomeMenu } from './useHomeMenu.js';
import { TabBar } from './TabBar.jsx';
import { RowList } from './RowList.jsx';
import { Panel } from './Panel.jsx';
import { Home } from './Home.jsx';
import { LightSettings } from './LightSettings.jsx';

// Tab pages are named by the menu; only Diagnostics (opened from Dirigera) gets a heading.
const HEADINGS = {
    diagnostics: ['Diagnostics', 'Service details and test results · Back returns to Dirigera']
};
const FORGET_CONFIRM_MS = 5000;
// Holding OK this long on a device tile opens its settings (like YouTube's long press);
// a shorter press switches the device when OK is released.
const LONG_PRESS_MS = 600;
// A release only counts when no new OK press follows within this time: some TVs report a held
// key as repeated press/release pairs, which must not read as many short presses.
const RELEASE_GRACE_MS = 250;
const TOAST_DURATION_MS = 6000;
// The expanded forecast closes after this long without a key press, so an always-on screen
// returns to the dashboard (and its moving clock) instead of keeping one view for hours.
const FORECAST_IDLE_MS = 10 * 60 * 1000;

// The rows of a light's settings, in order.
const lightRows = device => (device
    ? ['power'].concat(device.canDim ? ['brightness'] : [], device.canWarmth ? ['warmth'] : [],
        device.canColor ? ['colour', 'hue', 'saturation'] : []) : []);

// The connection state as a chip in the top bar: text plus a coloured dot ('ok', 'busy', 'off').
function modeText(platform, state) {
    if (platform.preview) return ['Sample data · browser preview', 'busy'];
    if (state.pairing.phase !== 'idle') return ['Pairing', 'busy'];
    if (state.settings.token && state.deviceSync.error) return ['Hub unavailable', 'off'];
    return state.settings.token ? ['Hub connected', 'ok'] : ['Not paired', 'off'];
}

// A small clock in the top bar on pages other than Home.
function TopClock({ settings }) {
    const [now, setNow] = useState(() => new Date());
    useEffect(() => {
        const timer = setInterval(() => setNow(new Date()), 15000);
        return () => clearInterval(timer);
    }, []);
    const clock = ClockText.display(now, settings.timeFormat, false);
    return <div class="top-clock">{clock.time + (clock.period ? ' ' + clock.period : '')}</div>;
}

function hintText(view, hasTree, settingsSection) {
    if (view.editing) return 'OK: save · Back: cancel';
    if (view.page === 'home' && view.region === 'forecast') return 'Arrows: choose a day · Back/OK: weather card';
    if (view.page === 'home' && view.region === 'weather') return 'OK: 14-day forecast · Right: devices · Up/Back: menu';
    if (view.page === 'home' && view.region === 'light') return 'Up/Down: choose · Left/Right: adjust · OK: on/off · Back: close';
    if (view.page === 'home' && view.region === 'content') return 'Arrows: move · OK: on/off or run scene · hold OK or ▶❚❚: light settings · CH▲/▼: brightness · Back: menu';
    if (view.region === 'panel' && hasTree) return view.page === 'settings'
        ? settingsSection === 'clock'
            ? 'Up/Down: move · OK: change · Left/Back: choices'
            : 'Arrows: move · OK: use this theme · CH▲/▼: jump · Left/Back: choices'
        : 'Up/Down: move · OK/Right: open · Left: close · Back: choices';
    if (view.region === 'panel') return 'Up/Down: scroll · CH▲/▼: page · Left/Back: choices';
    if (view.region === 'content') {
        const details = view.page === 'diagnostics' ? 'Right: log' : view.page === 'dirigera' ? 'Right: rooms and devices' : view.page === 'settings'
            ? settingsSection ? 'Right: options' : '' : 'Right: details';
        return 'Up/Down: move · CH▲/▼: page · OK: select' + (details ? ' · ' + details : '') +
            ' · Back: ' + (view.page === 'diagnostics' ? 'Dirigera' : 'menu');
    }
    if (view.page === 'home') return 'Left/Right: menu · Down: weather · OK: hide menu · Back: exit';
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
    const homeMenu = useHomeMenu(view);
    const [hiddenToastId, setHiddenToastId] = useState(0);
    const latestNoticeId = state.logs.length ? state.logs[0].id : 0;
    const navigationSound = useRef(null);
    if (!navigationSound.current) navigationSound.current = NavigationSound.create(window, message => store.notice('Navigation audio: ' + message, 'error'));
    useLayoutEffect(() => {
        navigationSound.current.configure(settings.navigationSounds, settings.navigationSoundLevel);
    }, [settings.navigationSounds, settings.navigationSoundLevel]);
    useEffect(() => {
        const audio = navigationSound.current;
        const visibility = () => audio.setVisible(!document.hidden);
        visibility();
        document.addEventListener('visibilitychange', visibility);
        return () => { document.removeEventListener('visibilitychange', visibility); audio.dispose(); };
    }, []);
    const feedback = (kind, repeat) => navigationSound.current.play(kind || 'move', repeat);
    const [, setTick] = useState(0); // redraw for timed text (forget confirmation, pairing countdown)

    const rows = buildRows(view.page, state, view, Date.now());
    const rowIndex = Math.min(view.rowIndex, Math.max(rows.length - 1, 0));
    const settingsSection = current => (current.page === 'settings' ? sectionAt(state, current.rowIndex) : null);
    const section = settingsSection(view);
    const treeFor = current => {
        if (current.page === 'dirigera') return buildTree(state.inventory, current.expanded, settings.temperatureUnit);
        const shown = current.region === 'panel' ? settingsSection(current) : null;
        if (!shown) return [];
        if (shown === 'theme') return Themes.buildCards(settings.theme);
        return [
            { key: 'clock-timeFormat', kind: 'option', clockOption: 'timeFormat', title: 'Time format',
                choices: [{ label: '12-hour', active: settings.timeFormat !== '24' }, { label: '24-hour', active: settings.timeFormat === '24' }] },
            { key: 'clock-showSeconds', kind: 'option', clockOption: 'showSeconds', title: 'Show seconds', toggle: settings.showSeconds }
        ];
    };
    // Entering a Settings section starts on its first option, or on the current theme.
    const openSection = current => {
        const next = { ...Nav.focusPanel(current), panelIndex: 0 };
        if (settingsSection(current) !== 'theme') return next;
        return { ...next, panelIndex: Themes.cardIndex(settings.theme) };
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

    useEffect(() => {
        if (!latestNoticeId) return undefined;
        const timer = setTimeout(() => setHiddenToastId(latestNoticeId), TOAST_DURATION_MS);
        return () => clearTimeout(timer);
    }, [latestNoticeId]);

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
        feedback(commit ? 'action' : 'back');
        if (!commit) return;
        if (field === 'address') store.setAddress(value);
        else if (field === 'title') store.setTitle(value);
        else store.setLocation(value);
    }

    const actions = {
        location: () => startEdit('location'),
        title: () => startEdit('title'),
        address: () => startEdit('address'),
        theme: () => setView(openSection),
        clock: () => setView(openSection),
        movement: () => store.setScreenMovement(!settings.screenMovement),
        temperatureUnit: () => store.setTemperatureUnit(settings.temperatureUnit === 'F' ? 'C' : 'F'),
        navigationSounds: () => {
            const enabled = !settings.navigationSounds;
            navigationSound.current.configure(enabled, settings.navigationSoundLevel);
            store.setNavigationSounds(enabled);
            if (enabled) feedback('action');
        },
        soundLevel: () => {
            const levels = ['low', 'medium', 'high'];
            const level = levels[(levels.indexOf(settings.navigationSoundLevel || 'medium') + 1) % levels.length];
            navigationSound.current.configure(settings.navigationSounds, level);
            store.setNavigationSoundLevel(level);
            navigationSound.current.test();
        },
        testSound: () => navigationSound.current.test(),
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

    function activate(row, silent) {
        const action = row && !row.disabled && actions[row.id];
        if (action) {
            if (!silent && ['navigationSounds', 'soundLevel', 'testSound'].indexOf(row.id) < 0) feedback('action');
            action(row);
        }
    }

    // What the expanded forecast's keys move between: the days shown and the indoor strip.
    const forecastNodes = () => {
        const forecast = state.weather && state.weather.forecast;
        const days = forecast ? Math.min(Weather.daysFrom(forecast, Date.now()).length, Weather.FORECAST_DAYS) : 0;
        const indoor = !!settings.token && Climate.sensorsOf(state.inventory).length > 0;
        return { days, indoor };
    };

    const findDevice = id => (state.inventory ? state.inventory.devices.filter(device => device.id === id)[0] || null : null);

    // Long press on a device tile: a light with brightness or warmth opens its settings; any other
    // device just switches, as with a short press.
    // fromHold: a long press, which switches a device that has no settings instead.
    function openLightSettings(tile, fromHold) {
        const device = findDevice(tile.deviceId);
        const rowsOfLight = lightRows(device);
        if (rowsOfLight.length < 2) {
            if (fromHold) activate(tile, true);
            else if (device) store.notice(device.name + ' has no brightness or warmth to set.');
            return;
        }
        if (!fromHold) feedback('action');
        const next = Nav.openLight(latestView.current, device.id, rowsOfLight);
        latestView.current = next;
        setView(next);
    }

    // The document listener is registered once, right after the first render, and always calls the latest handler.
    const panel = useRef(null);
    const hold = useRef(null); // OK held on a device tile: { tile, fired, timer }
    // Keys pressed faster than the TV redraws must see the view the previous key produced,
    // not the one from the last render.
    const latestView = useRef(view);
    latestView.current = view;
    const forecastIdle = useRef(null);
    const armForecastIdle = () => {
        clearTimeout(forecastIdle.current);
        forecastIdle.current = setTimeout(() => {
            if (latestView.current.region !== 'forecast') return;
            const next = { ...latestView.current, region: 'weather' };
            latestView.current = next;
            setView(next);
        }, FORECAST_IDLE_MS);
    };
    useEffect(() => {
        if (view.region === 'forecast') armForecastIdle();
        else clearTimeout(forecastIdle.current);
    }, [view.region]);
    useEffect(() => () => clearTimeout(forecastIdle.current), []);

    const onKey = useRef(null);
    onKey.current = event => {
        if (homeMenu.onKeyDown(event, latestView.current)) return;
        const current = latestView.current;
        if (current.region === 'forecast') armForecastIdle(); // any key keeps the forecast open
        // OK held on a device tile. While a hold is under way every OK press belongs to it (key
        // repeats, or press/release pairs), including after the settings have opened.
        if (event.keyCode === Nav.KEY.ENTER && hold.current) {
            event.preventDefault();
            clearTimeout(hold.current.releaseTimer);
            hold.current.releaseTimer = null;
            return;
        }
        if (current.page === 'home' && current.region === 'content' && event.keyCode === Nav.KEY.ENTER) {
            const tile = rows[Math.min(current.rowIndex, rows.length - 1)];
            if (tile && tile.id === 'device') {
                event.preventDefault();
                // Acknowledge the press immediately; the device action still waits to distinguish a hold.
                if (!tile.disabled) feedback('action');
                const pressed = { tile, fired: false, releaseTimer: null, longTimer: null };
                pressed.longTimer = setTimeout(() => { pressed.fired = true; openLightSettings(tile, true); }, LONG_PRESS_MS);
                hold.current = pressed;
                return;
            }
        }
        if (current.region === 'light' && !findDevice(current.lightId)) { // the light left the inventory
            const next = { ...current, region: 'content' };
            latestView.current = next;
            setView(next);
            return;
        }
        if (current.page === 'settings' && current.region === 'content' && event.keyCode === Nav.KEY.RIGHT &&
            !settingsSection(current)) {
            event.preventDefault();
            return;
        }
        const layout = current.page === 'home' ? rows : null; // tiles carry their { line, x }
        const panelNodes = current.region === 'light' ? lightRows(findDevice(current.lightId))
            : current.region === 'forecast' ? forecastNodes() : treeFor(current);
        const result = Nav.handleKey({ ...current, rowIndex: Math.min(current.rowIndex, Math.max(rows.length - 1, 0)) },
            event.keyCode, rows.length, layout, panelNodes);
        if (!result) return;
        event.preventDefault();
        const nextFocus = current.page === 'settings' && current.region === 'content' && result.view.region === 'panel'
            ? openSection(current) : result.view;
        const moved = current.page !== nextFocus.page || current.region !== nextFocus.region ||
            current.tabIndex !== nextFocus.tabIndex || current.rowIndex !== nextFocus.rowIndex ||
            current.panelIndex !== nextFocus.panelIndex || current.lightRow !== nextFocus.lightRow ||
            current.expanded !== nextFocus.expanded || current.forecastIndex !== nextFocus.forecastIndex;
        // Activations and light-settings shortcuts play in their shared action handlers.
        if (result.effect !== 'activate' && result.effect !== 'settings' && (moved || result.effect)) {
            const back = event.keyCode === Nav.KEY.BACK || event.keyCode === Nav.KEY.ESC;
            feedback(back ? 'back' : event.keyCode === Nav.KEY.ENTER ? 'action' : 'move', event.repeat);
        }
        if (result.effect === 'activate') activate(rows[result.view.rowIndex]);
        else if (result.effect === 'activateNode') {
            const node = treeFor(current)[result.view.panelIndex];
            if (node && node.themeId) store.setTheme(node.themeId);
            if (node && node.clockOption === 'timeFormat') store.setTimeFormat(settings.timeFormat === '24' ? '12' : '24');
            if (node && node.clockOption === 'showSeconds') store.setShowSeconds(!settings.showSeconds);
        }
        else if (result.effect === 'quit') store.quit();
        else if (result.effect === 'settings') {
            const tile = rows[result.view.rowIndex];
            if (tile && tile.id === 'device') openLightSettings(tile, false);
        }
        else if (result.effect === 'lightToggle') store.toggleDevice(current.lightId);
        else if (result.effect === 'lightUp' || result.effect === 'lightDown') {
            const row = lightRows(findDevice(current.lightId))[current.lightRow];
            const direction = result.effect === 'lightUp' ? 1 : -1;
            if (row === 'brightness') store.dimDevice(current.lightId, direction);
            if (row === 'warmth') store.shiftWarmth(current.lightId, direction);
            if (row === 'colour') store.colourPreset(current.lightId, direction);
            if (row === 'hue') store.shiftHue(current.lightId, direction);
            if (row === 'saturation') store.shiftSaturation(current.lightId, direction);
        }
        else if (result.effect === 'adjustUp' || result.effect === 'adjustDown') {
            const tile = rows[result.view.rowIndex];
            if (tile && tile.canDim) store.dimDevice(tile.deviceId, result.effect === 'adjustUp' ? 1 : -1);
        }
        else if (SCROLL_FRACTION[result.effect]) scrollPanel(panel.current, result.effect);
        else {
            latestView.current = nextFocus;
            setView(nextFocus);
        }
    };
    // OK released: a short press switches the device; after a long press (settings already open)
    // the release does nothing.
    const onKeyUp = useRef(null);
    onKeyUp.current = event => {
        if (homeMenu.onKeyUp(event, latestView.current)) return;
        const pressed = hold.current;
        if (event.keyCode !== Nav.KEY.ENTER || !pressed) return;
        event.preventDefault();
        clearTimeout(pressed.releaseTimer);
        pressed.releaseTimer = setTimeout(() => {
            clearTimeout(pressed.longTimer);
            if (hold.current === pressed) hold.current = null;
            if (!pressed.fired) activate(pressed.tile, true);
        }, RELEASE_GRACE_MS);
    };
    useLayoutEffect(() => {
        const listener = event => onKey.current(event);
        const upListener = event => onKeyUp.current(event);
        document.addEventListener('keydown', listener);
        document.addEventListener('keyup', upListener);
        return () => {
            document.removeEventListener('keydown', listener);
            document.removeEventListener('keyup', upListener);
        };
    }, []);
    const lightDevice = view.page === 'home' && view.region === 'light' ? findDevice(view.lightId) : null;

    const heading = HEADINGS[view.page];
    const mode = modeText(platform, state);
    return [
        <header key="top" class={'topbar' + (homeMenu.hidden ? ' is-hidden' : '')} aria-hidden={homeMenu.hidden ? 'true' : undefined}>
            <div class="brand">{settings.title.toUpperCase()}</div>
            <TabBar tabs={Nav.TABS} selected={view.tabIndex} focused={view.region === 'tabs'}
                onSelect={index => { feedback('move'); setView(current => Nav.selectTab(current, index)); }} />
            {view.page !== 'home' ? <TopClock settings={settings} /> : null}
            <div id="mode" class={'mode ' + mode[1]}><span class="dot" />{mode[0]}</div>
        </header>,
        <main key="main" id="main" class={view.page === 'home' ? 'home-page' : ''} aria-live="polite">
            {heading ? <div id="page-heading"><h1>{heading[0]}</h1><p>{heading[1]}</p></div> : null}
            <div id="content">
                {view.page === 'home' ? <Home state={state} tiles={rows}
                    focusedIndex={view.region === 'content' || view.region === 'light' ? rowIndex : -1}
                    weatherFocused={view.region === 'weather'} expanded={view.region === 'forecast'} forecastRef={panel}
                    onClickWeather={() => { feedback('action'); setView(current => ({ ...current, region: 'forecast', forecastIndex: 0 })); }}
                    forecastIndex={view.forecastIndex}
                    onSelectDay={index => { feedback('move'); setView(current => ({ ...current, forecastIndex: index })); }}
                    onClickTile={(tile, index) => { setView(current => Nav.focusRow(current, index)); activate(tile); }} /> : (
                    <div class={'layout' + (view.page === 'settings' && view.region !== 'panel' ? ' settings-idle' : '')}>
                        <RowList rows={rows} focusedIndex={view.region === 'content' ? rowIndex : -1} editing={view.editing}
                            settings={settings} onFinishEdit={finishEdit}
                            onClickRow={(row, index) => { setView(current => Nav.focusRow(current, index)); activate(row); }} />
                        {view.page !== 'settings' || view.region === 'panel' ? <Panel page={view.page} state={state}
                            settingsSection={section} panelRef={panel} focused={view.region === 'panel'}
                            onClick={() => setView(current => Nav.focusPanel(current))}
                            tree={tree} focusedNode={panelIndex}
                            onClickNode={(node, index) => {
                                feedback('action');
                                setView(current => (node.kind === 'group'
                                    ? Nav.toggleGroup(current, node.groupId, index) : { ...current, region: 'panel', panelIndex: index }));
                                if (node.themeId) store.setTheme(node.themeId);
                                if (node.clockOption === 'timeFormat') store.setTimeFormat(settings.timeFormat === '24' ? '12' : '24');
                                if (node.clockOption === 'showSeconds') store.setShowSeconds(!settings.showSeconds);
                            }} /> : null}
                    </div>
                )}
            </div>
            {lightDevice ? <LightSettings device={lightDevice} rows={lightRows(lightDevice)} focusedRow={view.lightRow}
                onClose={() => { feedback('back'); setView(current => ({ ...current, region: 'content' })); }}
                onToggle={() => { feedback('action'); store.toggleDevice(lightDevice.id); }} /> : null}
        </main>,
        <footer key="footer">
            <span id="hint">{hintText(view, tree.length > 0, section)}</span>
            <span id="toast" role="status">{latestNoticeId !== hiddenToastId ? state.lastNotice : ''}</span>
        </footer>
    ];
}
