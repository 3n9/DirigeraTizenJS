import { Icon } from '../Icon.jsx';
import { useKeepInView } from '../useKeepInView.js';
import { ClimateWarnings } from './ClimateWarnings.jsx';

function Tile({ tile, focused, onClick }) {
    const element = useKeepInView(focused);
    const className =
        'tile tile-' +
        tile.id +
        (tile.id === 'scene' ? ' chip' : '') +
        (tile.on ? ' on' : '') +
        (tile.disabled ? ' disabled' : '') +
        (focused ? ' focused' : '');
    if (tile.id === 'scene') {
        return (
            <div ref={element} class={className} role="button" onClick={onClick}>
                <Icon name="scene" className="chip-icon" />
                <span class="tile-title">{tile.title}</span>
            </div>
        );
    }
    return (
        <div ref={element} class={className} role="button" onClick={onClick}>
            <span class="tile-icon">
                <Icon name={tile.icon} />
            </span>
            <div class="tile-text">
                <div class="tile-title">{tile.title}</div>
                {tile.detail ? <div class="tile-detail">{tile.detail}</div> : null}
            </div>
            {tile.level !== null ? (
                <div class="tile-level">
                    <div style={{ width: tile.level + '%' }} />
                </div>
            ) : null}
        </div>
    );
}

// Consecutive tiles of the same section, with the tile's index in the full list.
function sectionsOf(tiles) {
    const sections = [];
    tiles.forEach((tile, index) => {
        const last = sections[sections.length - 1];
        if (last && last.info.key === tile.section.key) last.items.push({ tile, index });
        else sections.push({ info: tile.section, items: [{ tile, index }] });
    });
    return sections;
}

function DeviceSection({ section, focusedIndex, onClickTile }) {
    const info = section.info;
    return (
        <section class={'device-section ' + info.kind}>
            <h2 class="section-title">
                {info.title}
                {info.detail ? <span class="section-detail">{info.detail}</span> : null}
            </h2>
            <div class={info.kind === 'scenes' ? 'chips' : 'tiles'}>
                {section.items.map(item => (
                    <Tile
                        key={item.tile.key}
                        tile={item.tile}
                        focused={item.index === focusedIndex}
                        onClick={() => onClickTile(item.tile, item.index)}
                    />
                ))}
            </div>
        </section>
    );
}

// The right side of Home: climate warnings, then scene chips and a section per room.
export function Devices({ state, tiles, focusedIndex, onClickTile }) {
    if (!state.settings.token) {
        return (
            <div class="devices-empty muted">Pair with your DIRIGERA hub (Dirigera tab) to control lights here.</div>
        );
    }
    if (!tiles.length) {
        // Before the inventory arrives: loading (or why it failed). After: a hub with nothing to
        // switch (only sensors, say) still shows its climate warnings.
        if (!state.inventory) {
            const text = state.deviceSync.error ? 'Hub unavailable: ' + state.deviceSync.error : 'Loading devices…';
            return <div class="devices-empty muted">{text}</div>;
        }
        return (
            <div class="devices">
                <ClimateWarnings state={state} />
                <div class="devices-empty muted">No lights, outlets or scenes on the hub yet.</div>
            </div>
        );
    }
    return (
        <div class="devices">
            {state.deviceSync.error ? (
                <div class="devices-warning">Hub unavailable · showing the last known state</div>
            ) : null}
            <ClimateWarnings state={state} />
            <div class="device-sections">
                {sectionsOf(tiles).map(section => (
                    <DeviceSection
                        key={section.info.key}
                        section={section}
                        focusedIndex={focusedIndex}
                        onClickTile={onClickTile}
                    />
                ))}
            </div>
        </div>
    );
}
