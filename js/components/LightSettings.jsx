import { useKeepInView } from './useKeepInView.js';
import { Icon } from './Icon.jsx';
import Colors from '../colors.js';

// Where a colour temperature sits in the light's own range, as a word.
function warmthWord(kelvin, range) {
    const position = (kelvin - range.warm) / (range.cool - range.warm);
    if (position < 0.34) return 'Warm';
    return position < 0.67 ? 'Neutral' : 'Cool';
}

const isOn = device => device.reachable && device.isOn === true;

function SettingRow({ focused, adjustable, label, value, onClick, children }) {
    const element = useKeepInView(focused, { layout: true });
    const className = 'light-row' + (focused ? ' focused' : '') + (adjustable ? ' adjustable' : '');
    return (
        <div ref={element} class={className} role="button" onClick={onClick}>
            <div class="light-row-head">
                <span class="light-label">{label}</span>
                <span class="light-value">{value}</span>
            </div>
            {children}
        </div>
    );
}

function PowerRow({ device, focused, onToggle }) {
    const on = isOn(device);
    const toggle = (
        <span class={'switch' + (on ? ' on' : '')}>
            <span class="switch-label">{on ? 'On' : 'Off'}</span>
            <span class="knob" />
        </span>
    );
    return <SettingRow focused={focused} label="Power" onClick={onToggle} value={toggle} />;
}

function BrightnessRow({ device, focused }) {
    const on = isOn(device);
    const level = on && typeof device.lightLevel === 'number' ? device.lightLevel : 0;
    return (
        <SettingRow focused={focused} adjustable label="Brightness" value={on ? level + '%' : 'Off'}>
            <div class="light-slider">
                <div style={{ width: level + '%' }} />
            </div>
        </SettingRow>
    );
}

function ColourRow({ device, focused }) {
    const current = Colors.presetIndex(device);
    return (
        <SettingRow focused={focused} adjustable label="Colour" value={Colors.describe(device)}>
            <div class="colour-presets">
                {Colors.PRESETS.map((preset, index) => (
                    <span key={preset.name} class={'colour-preset' + (index === current ? ' active' : '')}>
                        <span class="colour-swatch" style={{ background: Colors.css(preset.hue, preset.saturation) }} />
                        {preset.name}
                    </span>
                ))}
            </div>
        </SettingRow>
    );
}

// Hue (a rainbow slider) or saturation (grey to the current hue), for a colour bulb.
function ColourSliderRow({ device, focused, row }) {
    const colour = Colors.colourOf(device);
    const hue = typeof device.colorHue === 'number' ? Colors.wrapHue(device.colorHue) : 0;
    const saturation = colour ? colour.saturation : 1;
    const isHue = row === 'hue';
    const value = !colour ? 'White now' : isHue ? hue + '°' : Math.round(saturation * 100) + '%';
    const marker = isHue ? (hue / 360) * 100 : saturation * 100;
    const style = isHue
        ? null
        : { background: 'linear-gradient(90deg, ' + Colors.css(hue, 0) + ', ' + Colors.css(hue, 1) + ')' };
    return (
        <SettingRow focused={focused} adjustable label={isHue ? 'Hue' : 'Saturation'} value={value}>
            <div class={'light-slider ' + row} style={style}>
                <span class="light-marker" style={{ left: marker + '%' }} />
            </div>
        </SettingRow>
    );
}

function WarmthRow({ device, focused }) {
    const range = device.warmthRange;
    const kelvin = typeof device.colorTemperature === 'number' ? device.colorTemperature : range.warm;
    const position = Math.max(0, Math.min(100, ((kelvin - range.warm) / (range.cool - range.warm)) * 100));
    const value =
        (Colors.colourOf(device) ? 'Colour now · ' : '') +
        warmthWord(kelvin, range) +
        ' · ' +
        Math.round(kelvin) +
        ' K';
    return (
        <SettingRow focused={focused} adjustable label="Warmth" value={value}>
            <div class="light-slider warmth">
                <span class="light-marker" style={{ left: position + '%' }} />
            </div>
        </SettingRow>
    );
}

// One component per row name (Tiles.lightRows).
const ROWS = {
    power: PowerRow,
    brightness: BrightnessRow,
    warmth: WarmthRow,
    colour: ColourRow,
    hue: ColourSliderRow,
    saturation: ColourSliderRow
};

// The settings of one light, opened by holding OK on its tile: power, brightness, warmth and
// colour (the rows the light supports). Keys are handled in App/nav; the mouse can switch power
// and close by clicking outside.
export function LightSettings({ device, rows, focusedRow, onClose, onToggle }) {
    return (
        <div class="light-backdrop" onClick={onClose}>
            <div
                class="light-sheet"
                role="dialog"
                aria-label={device.name + ' settings'}
                onClick={event => event.stopPropagation()}
            >
                <div class="light-head">
                    <span class={'tile-icon' + (isOn(device) ? ' lit' : '')}>
                        <Icon name="light" />
                    </span>
                    <div>
                        <div class="light-room">{device.roomName || 'Light'}</div>
                        <h2 class="light-name">{device.name}</h2>
                    </div>
                </div>
                {rows.map((row, index) => {
                    const Row = ROWS[row];
                    return (
                        <Row key={row} row={row} device={device} focused={index === focusedRow} onToggle={onToggle} />
                    );
                })}
                {device.reachable ? null : (
                    <p class="light-note">This light is unreachable, so changes cannot be sent.</p>
                )}
            </div>
        </div>
    );
}
