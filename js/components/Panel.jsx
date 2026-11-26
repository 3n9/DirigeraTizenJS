import { capitalize, groupedFingerprint } from '../rows.js';

const pad = value => (value < 10 ? '0' : '') + value;
const clock = time => pad(time.getHours()) + ':' + pad(time.getMinutes()) + ':' + pad(time.getSeconds());

function browserEngine() {
    const userAgent = typeof navigator === 'undefined' ? '' : navigator.userAgent || '';
    const match = /Chrome\/([\d.]+)/.exec(userAgent);
    return match ? 'Chrome ' + match[1] : (userAgent || 'unknown');
}

function SettingsPanel({ settings }) {
    return (
        <section class="panel">
            <h2>Home preview</h2>
            <p>Wallpaper: {capitalize(settings.wallpaper)}</p>
            <p class="muted">Location: {settings.location || 'Not set'}</p>
            <p class="muted">Weather and widgets will be added later.</p>
        </section>
    );
}

function DirigeraPanel({ state }) {
    const { settings, proposed, inventory } = state;
    const connection = settings.token ? 'Paired' : settings.fingerprint ? 'Certificate trusted · pair next' : 'Not paired';
    return (
        <section class="panel">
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
                <p key="hint" class="muted">Scroll through the lists on the left.</p>
            ] : null}
        </section>
    );
}

function DiagnosticsPanel({ state }) {
    const info = state.serviceInfo;
    return (
        <section class="panel">
            <h2>Service</h2>
            <p>{info ? 'Node ' + info.node + ' · OpenSSL ' + info.openssl : 'Not contacted yet'}</p>
            <p class="muted">{info ? 'TV IPv4: ' + (info.interfaces.join(', ') || 'none') : 'Run service check to view details.'}</p>
            <p class="muted">Browser engine: {browserEngine()}</p>
            <h2>Log</h2>
            <ol id="log" class="log">
                {state.logs.map(entry => (
                    <li key={entry.id} class={entry.kind}>{clock(entry.at) + '  ' + entry.text}</li>
                ))}
            </ol>
        </section>
    );
}

export function Panel({ page, state }) {
    if (page === 'settings') return <SettingsPanel settings={state.settings} />;
    if (page === 'dirigera') return <DirigeraPanel state={state} />;
    return <DiagnosticsPanel state={state} />;
}
