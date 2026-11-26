import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import { groupedFingerprint } from '../rows.js';
import Themes from '../themes.js';
import { Icon } from './Icon.jsx';
import { deviceCounts } from '../tree.js';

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

// Keeps a focused element of the panel in view.
function useKeepInView(focused) {
    const element = useRef(null);
    useEffect(() => {
        if (focused && element.current && element.current.scrollIntoView) element.current.scrollIntoView({ block: 'nearest' });
    }, [focused]);
    return element;
}

// A miniature of the theme: page, top bar with accent, a tile that is on and one that is off.
function ThemeCard({ card, focused, onClick }) {
    const element = useRef(null);
    useLayoutEffect(() => { // before paint, so the panel does not jump
        const node = element.current;
        if (!focused || !node) return;
        // The first group scrolls the panel to the top, so the heading and the current theme show
        // again; other groups bring their title into view together with the card.
        const panel = node.closest ? node.closest('.panel') : null;
        if (card.line === 0 && panel) {
            panel.scrollTop = 0;
            return;
        }
        const group = node.closest ? node.closest('.theme-group') : null;
        const target = group || node;
        if (target.scrollIntoView) target.scrollIntoView({ block: 'nearest' });
    }, [focused]);
    const c = card.colors;
    const page = card.style === 'glass'
        ? 'radial-gradient(ellipse at 15% 15%, ' + c.glowA + ' 0%, transparent 70%), radial-gradient(ellipse at 90% 95%, ' +
            c.glowB + ' 0%, transparent 65%), ' + c.base
        : c.base;
    const className = 'theme-card card-' + card.style + (focused ? ' focused' : '') + (card.selected ? ' selected' : '');
    return (
        <div ref={element} class={className} role="button" onClick={onClick}>
            <div class="theme-preview" style={{ background: page }}>
                <span class="preview-bar" style={{ background: c.surface }}><span style={{ background: c.accent }} /></span>
                <span class="preview-tile on" style={{ background: c.tileOn }}><span style={{ background: c.tileOnText }} /></span>
                <span class="preview-tile off" style={{ background: c.surface, borderColor: c.border }}><span style={{ background: c.muted }} /></span>
            </div>
            <div class="theme-name">{card.selected ? <Icon name="check" className="theme-check" /> : null}{card.title}</div>
        </div>
    );
}

function ThemeGallery({ cards, focusedIndex, onClickNode }) {
    const groups = [];
    cards.forEach((card, index) => {
        const last = groups[groups.length - 1];
        if (last && last.group.id === card.group.id) last.items.push({ card, index });
        else groups.push({ group: card.group, items: [{ card, index }] });
    });
    return (
        <div class="theme-gallery">
            {groups.map(entry => (
                <div key={entry.group.id} class="theme-group">
                    <div class="theme-group-title">{entry.group.label}<span class="section-detail">{entry.group.note}</span></div>
                    <div class="theme-cards">
                        {entry.items.map(item => (
                            <ThemeCard key={item.card.key} card={item.card} focused={item.index === focusedIndex}
                                onClick={() => onClickNode(item.card, item.index)} />
                        ))}
                    </div>
                </div>
            ))}
        </div>
    );
}

// An option with its state drawn as a control: a two-way choice or an on/off switch.
function OptionRow({ node, focused, onClick }) {
    const element = useKeepInView(focused);
    return (
        <div ref={element} class={'option-row' + (focused ? ' focused' : '')} role="button" onClick={onClick}>
            <span class="option-title">{node.title}</span>
            {node.choices ? (
                <span class="segmented">
                    {node.choices.map(choice => <span key={choice.label} class={choice.active ? 'active' : ''}>{choice.label}</span>)}
                </span>
            ) : (
                <span class={'switch' + (node.toggle ? ' on' : '')}><span class="switch-label">{node.toggle ? 'On' : 'Off'}</span><span class="knob" /></span>
            )}
        </div>
    );
}

function SettingsPanel({ state, section, tree, focusedNode, onClickNode }) {
    if (section === 'clock' || section === 'accessibility') {
        return (
            <>
                <h2>{section === 'clock' ? 'Clock' : 'Navigation sounds'}</h2>
                <p class="muted">OK changes the focused option.</p>
                <div class="options">
                    {tree.map((node, index) => (
                        <OptionRow key={node.key} node={node} focused={index === focusedNode} onClick={() => onClickNode(node, index)} />
                    ))}
                </div>
            </>
        );
    }
    return (
        <>
            <h2>Theme</h2>
            <p class="status">Current: {Themes.fullLabel(state.settings.theme)}</p>
            <ThemeGallery cards={tree} focusedIndex={focusedNode} onClickNode={onClickNode} />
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
    const className = 'tree-node ' + node.kind + (focused ? ' focused' : '') + (node.dim ? ' dim' : '') + (node.on ? ' on' : '');
    return (
        <div ref={element} class={className} role={node.kind === 'group' ? 'button' : null} onClick={onClick}>
            <span class="tree-marker">{marker}</span>
            {node.icon ? <span class="tree-icon"><Icon name={node.icon} /></span> : null}
            <span class="tree-title">{node.title}</span>
            <span class="tree-detail">{node.detail}</span>
            {typeof node.battery === 'number' ? (
                <span class={'tree-battery' + (node.lowBattery ? ' low' : '')} title={node.lowBattery ? 'Battery low' : 'Battery'}>
                    <Icon name={node.lowBattery ? 'batteryLow' : 'battery'} />{node.battery + '%'}
                </span>
            ) : null}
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
    const connection = settings.token ? ['Paired', 'ok'] : settings.fingerprint ? ['Certificate trusted · pair next', 'busy'] : ['Not paired', 'off'];
    const step = !settings.address ? 'Find the hub or enter its address.'
        : !settings.fingerprint ? 'Check the hub, then trust its certificate.'
            : !settings.token ? 'Start pairing, then press the action button on the hub.' : null;
    return (
        <>
            <div class="status-card">
                <div class={'status-line ' + connection[1]}><span class="dot" />{connection[0]}</div>
                {state.pairing.phase === 'waiting'
                    ? <p class="status">Press the action button on your DIRIGERA hub. Pairing completes automatically.</p> : null}
                {step && state.pairing.phase === 'idle' ? <p class="next-step">Next: {step}</p> : null}
                <dl class="facts">
                    <dt>Hub</dt><dd>{settings.address || 'Not selected'}</dd>
                    <dt>Certificate</dt><dd>{settings.fingerprint ? 'Pinned' : 'Not trusted'}</dd>
                </dl>
                {settings.fingerprint ? <p class="fingerprint">SHA-256 {groupedFingerprint(settings.fingerprint)}</p> : null}
                {proposed ? <p class="fingerprint">Seen certificate: {groupedFingerprint(proposed.fingerprint)}</p> : null}
            </div>
            {inventory ? [
                <h2 key="heading">Rooms and devices<span class="section-detail">
                    {inventory.rooms.length + ' rooms · ' + deviceCounts(inventory).devices + ' devices · ' + inventory.scenes.length + ' scenes' +
                        (deviceCounts(inventory).lowBattery ? ' · ' + deviceCounts(inventory).lowBattery + ' low battery' : '')}</span></h2>,
                <InventoryTree key="tree" nodes={tree} focusedIndex={focusedNode} onClickNode={onClickNode} />
            ] : null}
        </>
    );
}

// Remote keys as the TV delivers them, newest first, with the time since the event before. Holding
// OK should show repeated "down" events and one "up" at the end; the long press relies on that.
const KEY_NAMES = { 13: 'OK', 37: 'Left', 38: 'Up', 39: 'Right', 40: 'Down', 10009: 'Back', 27: 'Esc', 427: 'CH▲', 428: 'CH▼',
    10252: 'Play/Pause', 415: 'Play' };
const time = at => {
    const date = new Date(at);
    return clock(date) + '.' + ('00' + date.getMilliseconds()).slice(-3);
};

function KeyLog({ entries }) {
    return (
        <>
            <h2>Remote keys ({entries.length})</h2>
            {entries.length ? (
                <ol class="log key-log">
                    {entries.map((entry, index) => {
                        const before = entries[index + 1];
                        return (
                            <li key={entry.id}>
                                {time(entry.at) + '  ' + entry.type + ' ' + (KEY_NAMES[entry.code] || 'key') + ' (' + entry.code + ')' +
                                    (entry.repeat ? ' repeat' : '') + (before ? '  +' + (entry.at - before.at) + ' ms' : '')}
                            </li>
                        );
                    })}
                </ol>
            ) : <p class="muted">Hold OK on a light tile on Home, then come back here to see what the remote sent.</p>}
        </>
    );
}

// Every sensor's numeric attributes under the hub's own names: shows what the hub really sends,
// to check the field names the climate display relies on (README, "Indoor climate").
function SensorReadings({ inventory }) {
    const sensors = inventory ? inventory.devices.filter(device => device.raw) : [];
    if (!sensors.length) return null;
    return (
        <>
            <h2>Sensor readings ({sensors.length})</h2>
            {sensors.map(device => {
                const fields = Object.keys(device.raw).map(key => key + ' ' + device.raw[key]).join(', ');
                return (
                    <p key={device.id} class="raw-readings">
                        {device.name + ' · ' + device.type + (device.roomName ? ' · ' + device.roomName : '') +
                            ' · id ' + device.id + (device.relationId ? ' · relation ' + device.relationId : '') + ': ' +
                            (fields || 'no numeric attributes')}
                    </p>
                );
            })}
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
            <SensorReadings inventory={state.inventory} />
            <KeyLog entries={state.keyLog || []} />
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
    // Only on a page change: a new panel starts at the top anyway, and resetting it then would
    // undo a focused item that has just scrolled itself into view (the theme gallery opening on
    // a theme near the bottom).
    const shownPage = useRef(page);
    useLayoutEffect(() => {
        if (shownPage.current === page) return;
        shownPage.current = page;
        if (panelRef.current) panelRef.current.scrollTop = 0;
    }, [page]);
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
