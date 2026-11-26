import { useEffect, useLayoutEffect } from 'preact/hooks';
import { capitalize, groupedFingerprint } from '../rows.js';

const pad = value => (value < 10 ? '0' : '') + value;
const clock = time => pad(time.getHours()) + ':' + pad(time.getMinutes()) + ':' + pad(time.getSeconds());

// Tizen TVs report "AppleWebKit/537.36 ... TV Safari/537.36" without a Chrome version, so the
// Chromium release is estimated from the newest JavaScript features the engine has.
// Looked up by name: these are probes, not uses (the lint bans calling post-ES2017 APIs).
const has = (owner, name, type) => typeof owner[name] === (type || 'function');
const CHROMIUM_FEATURES = [
    [92, () => has(Array.prototype, 'at')],
    [85, () => has(String.prototype, 'replaceAll')],
    [76, () => has(Promise, 'allSettled')],
    [73, () => has(Object, 'fromEntries')],
    [71, () => has(window, 'globalThis', 'object')],
    [69, () => has(Array.prototype, 'flat')],
    [66, () => has(String.prototype, 'trimStart')],
    [63, () => has(Promise.prototype, 'finally')]
];

function chromiumEstimate() {
    for (let i = 0; i < CHROMIUM_FEATURES.length; i++) {
        if (CHROMIUM_FEATURES[i][1]()) {
            const next = i > 0 ? CHROMIUM_FEATURES[i - 1][0] - 1 : 0;
            const low = CHROMIUM_FEATURES[i][0];
            return 'Chromium ' + (next ? low + '–' + next : low + '+') + ' (feature check)';
        }
    }
    return 'Chromium older than 63 (feature check)';
}

function browserEngine() {
    const userAgent = typeof navigator === 'undefined' ? '' : navigator.userAgent || '';
    const chrome = /Chrome\/([\d.]+)/.exec(userAgent);
    const tizen = /Tizen ([\d.]+)/.exec(userAgent);
    return [
        chrome ? 'Chrome ' + chrome[1] : chromiumEstimate(),
        tizen ? 'Tizen ' + tizen[1] : null
    ].filter(Boolean).join(' · ');
}

function weatherStatus(state) {
    const weather = state.weather;
    if (!state.settings.location) return 'Weather: set a location (e.g. "Vilnius, Lithuania")';
    if (!weather || weather.loading) return 'Weather: loading…';
    if (weather.error && !weather.forecast) return 'Weather: ' + weather.error;
    const place = weather.place ? weather.place.name + (weather.place.country ? ', ' + weather.place.country : '') : '';
    return 'Weather: ' + place + (weather.error ? ' (last update failed)' : '');
}

function SettingsPanel({ state }) {
    const settings = state.settings;
    return (
        <>
            <h2>Home preview</h2>
            <p>Wallpaper: {capitalize(settings.wallpaper)}</p>
            <p class="muted">Location: {settings.location || 'Not set'}</p>
            <p class="muted">{weatherStatus(state)}</p>
            <p class="muted">Weather data by Open-Meteo.com</p>
        </>
    );
}

const deviceText = device => [device.name, device.type, device.roomName].filter(Boolean).join(' · ') +
    (device.reachable ? '' : ' (unreachable)');

function InventoryList({ heading, names }) {
    return (
        <div class="inventory">
            <div class="list-heading">{heading + ' (' + names.length + ')'}</div>
            {names.length ? names.map((name, index) => <p key={index} class="inventory-row">{name}</p>)
                : <p class="inventory-row muted">None found</p>}
        </div>
    );
}

function DirigeraPanel({ state }) {
    const { settings, proposed, inventory } = state;
    const connection = settings.token ? 'Paired' : settings.fingerprint ? 'Certificate trusted · pair next' : 'Not paired';
    return (
        <>
            <h2>Connection</h2>
            <p class="status">{connection}</p>
            {state.pairing.phase === 'waiting'
                ? <p class="status">Press the action button on your DIRIGERA hub. Pairing completes automatically.</p> : null}
            <p>Hub: {settings.address || 'Not selected'}</p>
            <p class="fingerprint">SHA-256: {groupedFingerprint(settings.fingerprint)}</p>
            {proposed ? <p class="fingerprint">Seen certificate: {groupedFingerprint(proposed.fingerprint)}</p> : null}
            {inventory ? [
                <h2 key="heading">Inventory</h2>,
                <p key="counts">{inventory.rooms.length} rooms · {inventory.devices.length} devices · {inventory.scenes.length} scenes</p>,
                <InventoryList key="rooms" heading="Rooms" names={inventory.rooms.map(room => room.name)} />,
                <InventoryList key="devices" heading="Devices" names={inventory.devices.map(deviceText)} />,
                <InventoryList key="scenes" heading="Scenes" names={inventory.scenes.map(scene => scene.name)} />
            ] : null}
        </>
    );
}

function DiagnosticsPanel({ state }) {
    const info = state.serviceInfo;
    return (
        <>
            <h2>Service</h2>
            <p>{info ? 'Node ' + info.node + ' · OpenSSL ' + info.openssl : 'Not contacted yet'}</p>
            <p class="muted">{info ? 'TV IPv4: ' + (info.interfaces.join(', ') || 'none') : 'Run service check to view details.'}</p>
            <p class="muted">Browser engine: {browserEngine()}</p>
            <p class="muted">User agent: {typeof navigator === 'undefined' ? 'unknown' : navigator.userAgent}</p>
            <h2>Log ({state.logs.length})</h2>
            <ol id="log" class="log">
                {state.logs.map(entry => (
                    <li key={entry.id} class={entry.kind}>{clock(entry.at) + '  ' + entry.text}</li>
                ))}
            </ol>
        </>
    );
}

function PanelContent({ page, state }) {
    if (page === 'settings') return <SettingsPanel state={state} />;
    if (page === 'dirigera') return <DirigeraPanel state={state} />;
    return <DiagnosticsPanel state={state} />;
}

// The right-hand details pane. It scrolls on its own (Right focuses it, Up/Down scroll),
// and starts at the top again whenever the page changes.
export function Panel({ page, state, focused, panelRef, onClick }) {
    useLayoutEffect(() => { if (panelRef.current) panelRef.current.scrollTop = 0; }, [page]);
    useEffect(() => { // on narrow screens the panel sits below the choices
        if (focused && panelRef.current && panelRef.current.scrollIntoView) panelRef.current.scrollIntoView(false);
    }, [focused]);
    return (
        <section ref={panelRef} id="panel" class={'panel' + (focused ? ' focused' : '')} onClick={onClick}>
            <PanelContent page={page} state={state} />
        </section>
    );
}
