import Engine from '../../engine.js';

const pad = value => (value < 10 ? '0' : '') + value;
const clock = time => pad(time.getHours()) + ':' + pad(time.getMinutes()) + ':' + pad(time.getSeconds());
const userAgent = () => (typeof navigator === 'undefined' ? '' : navigator.userAgent || '');

// Every sensor's numeric attributes under the hub's own names: shows what the hub really sends,
// to check the field names the climate display relies on (docs/development.md, "Hub API").
function SensorReadings({ inventory }) {
    const sensors = inventory ? inventory.devices.filter(device => device.raw) : [];
    if (!sensors.length) return null;
    return (
        <>
            <h2>Sensor readings ({sensors.length})</h2>
            {sensors.map(device => {
                const fields = Object.keys(device.raw)
                    .map(key => key + ' ' + device.raw[key])
                    .join(', ');
                return (
                    <p key={device.id} class="raw-readings">
                        {device.name +
                            ' · ' +
                            device.type +
                            (device.roomName ? ' · ' + device.roomName : '') +
                            ' · id ' +
                            device.id +
                            (device.relationId ? ' · relation ' + device.relationId : '') +
                            ': ' +
                            (fields || 'no numeric attributes')}
                    </p>
                );
            })}
        </>
    );
}

export function DiagnosticsPanel({ state }) {
    const info = state.serviceInfo;
    return (
        <>
            <h2>Service</h2>
            <p>{info ? 'Node ' + info.node + ' · OpenSSL ' + info.openssl : 'Not contacted yet'}</p>
            <p class="muted">
                {info ? 'TV IPv4: ' + (info.interfaces.join(', ') || 'none') : 'Run service check to view details.'}
            </p>
            <p class="muted">Browser engine: {Engine.describe(userAgent(), window)}</p>
            <p class="muted">User agent: {typeof navigator === 'undefined' ? 'unknown' : navigator.userAgent}</p>
            <SensorReadings inventory={state.inventory} />
            <h2>Log ({state.logs.length})</h2>
            <ol id="log" class="log">
                {state.logs.map(entry => (
                    <li key={entry.id} class={entry.kind}>
                        {clock(entry.at) + '  ' + entry.text}
                    </li>
                ))}
            </ol>
        </>
    );
}
