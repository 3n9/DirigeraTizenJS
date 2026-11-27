import Climate from '../../climate.js';
import { Icon } from '../Icon.jsx';
import { useKeepInView } from '../useKeepInView.js';

// Whether another sensor shares this sensor's room (then the sensor's own name is shown too).
const sharesRoom = (sensors, sensor) => sensors.filter(other => other.roomName === sensor.roomName).length > 1;

// Indoor readings when the strip is focused: every reading of every sensor, one card each.
export function IndoorDetails({ sensors, trends, unit }) {
    return (
        <section class="indoor-details" aria-label="Indoor readings">
            <div class="indoor-cards">
                {sensors.map(sensor => {
                    const trend = trends[sensor.id] && trends[sensor.id].trend;
                    return (
                        <div key={sensor.id} class={'indoor-card' + (sensor.reachable ? '' : ' dim')}>
                            <div class="indoor-card-head">
                                <span class="indoor-card-name">{sensor.roomName || sensor.name}</span>
                                {sensor.roomName && sharesRoom(sensors, sensor) ? (
                                    <span class="indoor-card-room">{sensor.name}</span>
                                ) : null}
                                {sensor.reachable ? null : <span class="indoor-card-room">Unreachable</span>}
                            </div>
                            <dl class="indoor-rows">
                                {Climate.details(sensor, trend, unit).map(row => [
                                    <dt key={row.label + '-label'}>{row.label}</dt>,
                                    <dd key={row.label + '-value'}>
                                        {row.value}
                                        {row.note ? <span class="indoor-note">{row.note}</span> : null}
                                    </dd>
                                ])}
                            </dl>
                        </div>
                    );
                })}
            </div>
        </section>
    );
}

// Inside, in one line: each sensor's room with its readings as icons, coloured only when a
// reading needs attention. Focus it (Up from the first days) for every reading.
export function IndoorStrip({ sensors, unit, focused, onSelect }) {
    const element = useKeepInView(focused, { layout: true });
    return (
        <section
            ref={element}
            class={'indoor-strip' + (focused ? ' focused' : '')}
            role="button"
            aria-label="Inside"
            onClick={onSelect}
        >
            <h2 class="caption">Inside</h2>
            <div class="indoor-rooms">
                {sensors.map(sensor => (
                    <span key={sensor.id} class={'indoor-room' + (sensor.reachable ? '' : ' dim')}>
                        <span class="indoor-room-name">
                            {sensor.roomName || sensor.name}
                            {sensor.roomName && sharesRoom(sensors, sensor) ? ' · ' + sensor.name : ''}
                        </span>
                        {Climate.chips(sensor, unit).map(chip => (
                            <span key={chip.key} class={'indoor-chip' + (chip.level ? ' ' + chip.level : '')}>
                                <Icon name={chip.icon} />
                                {chip.text}
                            </span>
                        ))}
                    </span>
                ))}
            </div>
        </section>
    );
}
