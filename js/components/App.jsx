import { useState, useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import * as Nav from '../nav.js';
import { buildRows, settingsSection as sectionAt, panelTree, sectionStart } from '../rows.js';
import { lightRows } from '../tiles.js';
import Themes from '../themes.js';
import ClockText from '../clock.js';
import Weather from '../weather.js';
import Climate from '../climate.js';
import Hints from '../hints.js';
import View from '../view.js';

const { PAGE, REGION } = View;
import { useStore } from './useStore.js';
import { useHomeMenu } from './useHomeMenu.js';
import { useForecastIdle } from './useForecastIdle.js';
import { useLongPress } from './useLongPress.js';
import { useLatestView, useRemoteKeys } from './useRemoteKeys.js';
import { useNavigationSound } from './useNavigationSound.js';
import { TabBar } from './TabBar.jsx';
import { RowList } from './RowList.jsx';
import { Panel } from './Panel.jsx';
import { Home } from './Home.jsx';
import { LightSettings } from './LightSettings.jsx';
import { Wallpaper } from './Wallpaper.jsx';
import { releaseBitmapCache } from './wallpaper-bitmap.js';
import WallpaperScene from '../wallpaper.js';

// Tab pages are named by the menu; only Diagnostics (opened from Dirigera) gets a heading.
const HEADINGS = {
    diagnostics: ['Diagnostics', 'Service details and test results · Back returns to Dirigera']
};
const FORGET_CONFIRM_MS = 5000;
const TOAST_DURATION_MS = 6000;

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
    const { view, latestView, commitView, setView } = useLatestView(Nav.initialView);
    const forecastIdle = useForecastIdle(view, latestView, commitView);
    const homeMenu = useHomeMenu(view);
    const [hiddenToastId, setHiddenToastId] = useState(0);
    const latestNoticeId = state.logs.length ? state.logs[0].id : 0;
    const sound = useNavigationSound(settings, message => store.notice('Navigation audio: ' + message, 'error'));
    const feedback = (kind, repeat) => sound.play(kind || 'move', repeat);
    const [, setTick] = useState(0); // redraw for timed text (forget confirmation, pairing countdown)
    // A wallpaper that could not be drawn stays off for this session, with one log entry.
    const [wallpaperFailed, setWallpaperFailed] = useState(false);
    const reportWallpaperError = message => {
        setWallpaperFailed(true);
        store.notice('Wallpaper could not be drawn, so the theme background is shown: ' + message, 'error');
    };
    // ?scene=rain,dusk in the browser preview: a fixed wallpaper scene, for checking each look.
    const [sceneOverride] = useState(() =>
        platform.preview && typeof location !== 'undefined' ? WallpaperScene.parseOverride(location.search) : null
    );

    const rows = buildRows(view.page, state, view, Date.now());
    const rowIndex = Math.min(view.rowIndex, Math.max(rows.length - 1, 0));
    const settingsSection = current => (current.page === PAGE.SETTINGS ? sectionAt(state, current.rowIndex) : null);
    const section = settingsSection(view);
    const treeFor = current => panelTree(state, current);
    const openSection = current => ({ ...Nav.focusPanel(current), panelIndex: sectionStart(state, current) });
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

    useLayoutEffect(() => {
        Themes.apply(document.body, settings.theme);
    }, [settings.theme]);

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
        wallpaper: () => setView(openSection),
        clock: () => setView(openSection),
        movement: () => store.setScreenMovement(!settings.screenMovement),
        temperatureUnit: () => store.setTemperatureUnit(settings.temperatureUnit === 'F' ? 'C' : 'F'),
        navigationSounds: () => {
            const enabled = !settings.navigationSounds;
            sound.configure(enabled, settings.navigationSoundLevel);
            store.setNavigationSounds(enabled);
            if (enabled) feedback('action');
        },
        soundLevel: () => {
            const levels = ['low', 'medium', 'high'];
            const level = levels[(levels.indexOf(settings.navigationSoundLevel || 'medium') + 1) % levels.length];
            sound.configure(settings.navigationSounds, level);
            store.setNavigationSoundLevel(level);
            sound.test();
        },
        testSound: () => sound.test(),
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
        diagnostics: () => setView(current => Nav.showPage(current, PAGE.DIAGNOSTICS)),
        return: () => setView(current => Nav.showPage(current, PAGE.DIRIGERA)),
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

    // A choice in the Settings panel (a theme card, wallpaper mode or clock option), chosen by OK
    // or a click.
    function applyNode(node) {
        if (!node) return;
        if (node.themeId) store.setTheme(node.themeId);
        if (node.wallpaperMode) store.setWallpaper(node.wallpaperMode, node.wallpaperScene || undefined);
        if (node.wallpaperIntensity) store.setWallpaperIntensity(node.wallpaperIntensity);
        if (node.clockOption === 'timeFormat') store.setTimeFormat(settings.timeFormat === '24' ? '12' : '24');
        if (node.clockOption === 'showSeconds') store.setShowSeconds(!settings.showSeconds);
    }

    // What the expanded forecast's keys move between: the days shown and the indoor strip.
    const forecastNodes = () => {
        const forecast = state.weather && state.weather.forecast;
        const days = forecast ? Math.min(Weather.daysFrom(forecast, Date.now()).length, Weather.FORECAST_DAYS) : 0;
        const indoor = !!settings.token && Climate.sensorsOf(state.inventory).length > 0;
        return { days, indoor };
    };

    const findDevice = id =>
        state.inventory ? state.inventory.devices.filter(device => device.id === id)[0] || null : null;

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
        commitView(Nav.openLight(latestView.current, device.id, rowsOfLight));
    }

    // The document listener is registered once, right after the first render, and always calls the latest handler.
    const panel = useRef(null);
    // OK held on a device tile: a long press opens its settings, a short one switches it.
    const longPress = useLongPress({
        onLong: tile => openLightSettings(tile, true),
        onShort: tile => activate(tile, true)
    });

    // Left/Right in a light's settings step the focused row's value.
    const lightSteps = {
        brightness: store.dimDevice,
        warmth: store.shiftWarmth,
        colour: store.colourPreset,
        hue: store.shiftHue,
        saturation: store.shiftSaturation
    };
    const adjustLight = (current, direction) => {
        const step = lightSteps[lightRows(findDevice(current.lightId))[current.lightRow]];
        if (step) step(current.lightId, direction);
    };
    // Channel Up/Down on a Home tile dim the light.
    const adjustTile = (tile, direction) => {
        if (tile && tile.canDim) store.dimDevice(tile.deviceId, direction);
    };
    const scroll = result => scrollPanel(panel.current, result.effect);
    // What each Nav.handleKey effect does: (result, view before the key) => void.
    const effects = {
        activate: result => activate(rows[result.view.rowIndex]),
        activateNode: (result, current) => applyNode(treeFor(current)[result.view.panelIndex]),
        quit: () => store.quit(),
        settings: result => {
            const tile = rows[result.view.rowIndex];
            if (tile && tile.id === 'device') openLightSettings(tile, false);
        },
        lightToggle: (result, current) => store.toggleDevice(current.lightId),
        lightUp: (result, current) => adjustLight(current, 1),
        lightDown: (result, current) => adjustLight(current, -1),
        adjustUp: result => adjustTile(rows[result.view.rowIndex], 1),
        adjustDown: result => adjustTile(rows[result.view.rowIndex], -1),
        scrollUp: scroll,
        scrollDown: scroll,
        pageUp: scroll,
        pageDown: scroll
    };

    // OK on a device tile starts a hold: a long press opens the light's settings, a short one
    // switches the device on release. While a hold is under way every OK press belongs to it (key
    // repeats, or press/release pairs), including after the settings have opened.
    function handleHold(event, current) {
        if (event.keyCode !== Nav.KEY.ENTER) return false;
        if (longPress.active()) {
            longPress.repeat();
            return true;
        }
        const tile = View.inHomeContent(current) ? rows[Math.min(current.rowIndex, rows.length - 1)] : null;
        if (!tile || tile.id !== 'device') return false;
        // Acknowledge the press immediately; the device action still waits to distinguish a hold.
        if (!tile.disabled) feedback('action');
        longPress.start(tile);
        return true;
    }

    // Keys stopped before navigation: true when handled.
    function handleGuards(event, current) {
        if (View.inLight(current) && !findDevice(current.lightId)) {
            // the light left the inventory
            commitView({ ...current, region: REGION.CONTENT });
            return true;
        }
        // A Settings row without a section has no panel to move into.
        return (
            current.page === PAGE.SETTINGS &&
            View.inContent(current) &&
            event.keyCode === Nav.KEY.RIGHT &&
            !settingsSection(current)
        );
    }

    // Nav.handleKey with this page's rows and panel, then the sound and the effect or move.
    function navigate(event, current) {
        const layout = View.onHome(current) ? rows : null; // tiles carry their { line, x }
        const panelNodes = View.inLight(current)
            ? lightRows(findDevice(current.lightId))
            : View.inForecast(current)
              ? forecastNodes()
              : treeFor(current);
        const result = Nav.handleKey(
            { ...current, rowIndex: Math.min(current.rowIndex, Math.max(rows.length - 1, 0)) },
            event.keyCode,
            rows.length,
            layout,
            panelNodes
        );
        if (!result) return;
        event.preventDefault();
        const nextFocus =
            current.page === PAGE.SETTINGS && View.inContent(current) && View.inPanel(result.view)
                ? openSection(current)
                : result.view;
        // Activations and light-settings shortcuts play in their shared action handlers.
        const ownSound = result.effect === 'activate' || result.effect === 'settings';
        if (!ownSound && (result.effect || Nav.focusChanged(current, nextFocus))) {
            const back = event.keyCode === Nav.KEY.BACK || event.keyCode === Nav.KEY.ESC;
            feedback(back ? 'back' : event.keyCode === Nav.KEY.ENTER ? 'action' : 'move', event.repeat);
        }
        if (result.effect) effects[result.effect](result, current);
        else commitView(nextFocus);
    }

    useRemoteKeys(
        event => {
            if (homeMenu.onKeyDown(event, latestView.current)) return;
            const current = latestView.current;
            forecastIdle.touch(); // any key keeps the forecast open
            if (handleHold(event, current) || handleGuards(event, current)) {
                event.preventDefault();
                return;
            }
            navigate(event, current);
        },
        event => {
            if (homeMenu.onKeyUp(event, latestView.current)) return;
            // OK released: a short press switches the device once the release is confirmed.
            if (event.keyCode === Nav.KEY.ENTER && longPress.release()) event.preventDefault();
        }
    );
    const lightDevice = View.inLight(view) ? findDevice(view.lightId) : null;

    // Mouse and pointer handlers (the remote goes through the key pipeline above).
    const clicks = {
        tab: index => {
            feedback('move');
            setView(current => Nav.selectTab(current, index));
        },
        weather: () => {
            feedback('action');
            setView(current => ({ ...current, region: REGION.FORECAST, forecastIndex: 0 }));
        },
        day: index => {
            feedback('move');
            setView(current => ({ ...current, forecastIndex: index }));
        },
        row: (row, index) => {
            setView(current => Nav.focusRow(current, index));
            activate(row);
        },
        panel: () => setView(current => Nav.focusPanel(current)),
        node: (node, index) => {
            feedback('action');
            setView(current =>
                node.kind === 'group'
                    ? Nav.toggleGroup(current, node.groupId, index)
                    : { ...current, region: REGION.PANEL, panelIndex: index }
            );
            applyNode(node);
        },
        closeLight: () => {
            feedback('back');
            setView(current => ({ ...current, region: REGION.CONTENT }));
        },
        toggleLight: () => {
            feedback('action');
            store.toggleDevice(lightDevice.id);
        }
    };

    const heading = HEADINGS[view.page];
    const mode = Hints.modeText(platform, state);
    const showPanel = view.page !== PAGE.SETTINGS || View.inPanel(view);
    const page = View.onHome(view) ? (
        <Home
            state={state}
            idle={homeMenu.hidden}
            tiles={rows}
            focusedIndex={View.inContent(view) || View.inLight(view) ? rowIndex : -1}
            weatherFocused={View.inWeather(view)}
            expanded={View.inForecast(view)}
            forecastRef={panel}
            forecastIndex={view.forecastIndex}
            onClickWeather={clicks.weather}
            onSelectDay={clicks.day}
            onClickTile={clicks.row}
        />
    ) : (
        <div class={'layout' + (view.page === PAGE.SETTINGS && !View.inPanel(view) ? ' settings-idle' : '')}>
            <RowList
                rows={rows}
                focusedIndex={View.inContent(view) ? rowIndex : -1}
                editing={view.editing}
                settings={settings}
                onFinishEdit={finishEdit}
                onClickRow={clicks.row}
            />
            {showPanel ? (
                <Panel
                    page={view.page}
                    state={state}
                    settingsSection={section}
                    panelRef={panel}
                    focused={View.inPanel(view)}
                    onClick={clicks.panel}
                    tree={tree}
                    focusedNode={panelIndex}
                    onClickNode={clicks.node}
                />
            ) : null}
        </div>
    );
    // The wallpaper shows only behind the Home dashboard itself: not on other pages, the expanded
    // forecast or a light's settings.
    const wallpaperMode = WallpaperScene.normalizeMode(settings.wallpaperMode);
    const showWallpaper =
        wallpaperMode !== 'off' && View.onHome(view) && !View.inForecast(view) && !lightDevice && !wallpaperFailed;
    // Wallpaper Off (or failed): free the cached scenery bitmap, about 8 MB on a 1080p screen. It is
    // kept only while the wallpaper may come back, so returning to Home is instant.
    const wallpaperUnused = wallpaperMode === 'off' || wallpaperFailed;
    useEffect(() => {
        if (wallpaperUnused) releaseBitmapCache();
    }, [wallpaperUnused]);
    return [
        showWallpaper ? (
            <Wallpaper
                key="wallpaper"
                mode={wallpaperMode}
                settings={settings}
                weather={state.weather}
                override={sceneOverride}
                onError={reportWallpaperError}
            />
        ) : null,
        <header
            key="top"
            class={'topbar home-controls' + (homeMenu.hidden ? ' is-hidden' : '')}
            aria-hidden={homeMenu.hidden ? 'true' : undefined}
        >
            <div class="brand">{settings.title.toUpperCase()}</div>
            <TabBar tabs={Nav.TABS} selected={view.tabIndex} focused={View.inTabs(view)} onSelect={clicks.tab} />
            {view.page !== PAGE.HOME ? <TopClock settings={settings} /> : null}
            <div id="mode" class={'mode ' + mode[1]}>
                <span class="dot" />
                {mode[0]}
            </div>
        </header>,
        <main key="main" id="main" class={View.onHome(view) ? 'home-page' : ''} aria-live="polite">
            {heading ? (
                <div id="page-heading">
                    <h1>{heading[0]}</h1>
                    <p>{heading[1]}</p>
                </div>
            ) : null}
            <div id="content">{page}</div>
            {lightDevice ? (
                <LightSettings
                    device={lightDevice}
                    rows={lightRows(lightDevice)}
                    focusedRow={view.lightRow}
                    onClose={clicks.closeLight}
                    onToggle={clicks.toggleLight}
                />
            ) : null}
        </main>,
        <footer
            key="footer"
            class={'home-controls' + (homeMenu.hidden ? ' is-hidden' : '')}
            aria-hidden={homeMenu.hidden ? 'true' : undefined}
        >
            <span id="hint">{Hints.hintText(view, tree.length > 0, section)}</span>
            <span id="toast" role="status">
                {latestNoticeId !== hiddenToastId ? state.lastNotice : ''}
            </span>
        </footer>
    ];
}
