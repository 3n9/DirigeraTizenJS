import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import { groupedFingerprint } from '../rows.js';
import Themes from '../themes.js';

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

function SettingsPanel({ state, section, tree, focusedNode, onClickNode }) {
    const settings = state.settings;
    return (
        <>
            <h2>{section === 'clock' ? 'Clock' : 'Theme'}</h2>
            {section === 'clock' ? <p class="muted">Choose a time format and whether to show seconds.</p> : [
                <p key="current" class="status">Current: {Themes.get(settings.theme).label}</p>,
                <p key="hint" class="muted">OK/Right: open a group · OK on a theme: apply it</p>
            ]}
            <InventoryTree nodes={tree} focusedIndex={focusedNode} onClickNode={onClickNode} />
            <h2>Home preview</h2>
            <p class="muted">Location: {settings.location || 'Not set'}</p>
            <p class="muted">{weatherStatus(state)}</p>
            <p class="muted">Weather data by Open-Meteo.com</p>
        </>
    );
}

// One row of the inventory tree. The focused node is kept in view; the first one scrolls the
// panel to the top, so the connection details above the tree are visible again.
function TreeNode({ node, focused, first, onClick }) {
    const element = useRef(null);
    useEffect(() => {
        if (!focused || !element.current) return;
        const panel = element.current.closest ? element.current.closest('.panel') : null;
        if (first && panel) panel.scrollTop = 0;
        else if (element.current.scrollIntoView) element.current.scrollIntoView({ block: 'nearest' });
    }, [focused]);
    const marker = node.kind === 'group' ? (node.expanded ? '▾' : '▸') : '';
    const className = 'tree-node ' + node.kind + (focused ? ' focused' : '') + (node.dim ? ' dim' : '') +
        (node.selected ? ' selected' : '');
    return (
        <div ref={element} class={className} role={node.kind === 'group' || node.clockOption ? 'button' : null} onClick={onClick}>
            <span class="tree-marker">{marker}</span>
            <span class="tree-title">{node.title}</span>
            {node.swatch ? <span class="theme-swatch" style={{ backgroundColor: node.swatch, borderColor: node.swatchAccent }} /> : null}
            <span class="tree-detail">{node.detail}</span>
        </div>
    );
}

function InventoryTree({ nodes, focusedIndex, onClickNode }) {
    return (
        <div class="tree" role="tree">
            {nodes.map((node, index) => (
                <TreeNode key={node.key} node={node} focused={index === focusedIndex} first={index === 0}
                    onClick={() => onClickNode(node, index)} />
            ))}
        </div>
    );
}

function DirigeraPanel({ state, tree, focusedNode, onClickNode }) {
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
                <p key="hint" class="muted">Right: browse · OK: open or close a room</p>,
                <InventoryTree key="tree" nodes={tree} focusedIndex={focusedNode} onClickNode={onClickNode} />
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

function PanelContent({ page, state, settingsSection, tree, focusedNode, onClickNode }) {
    if (page === 'settings') return <SettingsPanel state={state} section={settingsSection} tree={tree} focusedNode={focusedNode} onClickNode={onClickNode} />;
    if (page === 'dirigera') return <DirigeraPanel state={state} tree={tree} focusedNode={focusedNode} onClickNode={onClickNode} />;
    return <DiagnosticsPanel state={state} />;
}

// The right-hand details pane. It scrolls on its own (Right focuses it, Up/Down scroll),
// and starts at the top again whenever the page changes.
export function Panel({ page, state, settingsSection, focused, panelRef, onClick, tree, focusedNode, onClickNode }) {
    useLayoutEffect(() => { if (panelRef.current) panelRef.current.scrollTop = 0; }, [page]);
    useEffect(() => { // on narrow screens the panel sits below the choices
        if (focused && panelRef.current && panelRef.current.scrollIntoView) panelRef.current.scrollIntoView(false);
    }, [focused]);
    return (
        <section ref={panelRef} id="panel" class={'panel' + (focused ? ' focused' : '')} onClick={onClick}>
            <PanelContent page={page} state={state} settingsSection={settingsSection} tree={tree}
                focusedNode={focused ? focusedNode : -1} onClickNode={onClickNode} />
        </section>
    );
}
