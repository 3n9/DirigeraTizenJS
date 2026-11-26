import { useLayoutEffect, useRef } from 'preact/hooks';
import { Icon } from './Icon.jsx';
import Colors from '../colors.js';

// Where a colour temperature sits in the light's own range, as a word.
function warmthWord(kelvin, range) {
    const position = (kelvin - range.warm) / (range.cool - range.warm);
    if (position < 0.34) return 'Warm';
    return position < 0.67 ? 'Neutral' : 'Cool';
}

function SettingRow({ focused, adjustable, label, value, onClick, children }) {
    const element = useRef(null);
    useLayoutEffect(() => {
        if (focused && element.current && element.current.scrollIntoView) element.current.scrollIntoView({ block: 'nearest' });
    }, [focused]);
    return (
        <div ref={element} class={'light-row' + (focused ? ' focused' : '') + (adjustable ? ' adjustable' : '')} role="button" onClick={onClick}>
            <div class="light-row-head">
                <span class="light-label">{label}</span>
                <span class="light-value">{value}</span>
            </div>
            {children}
        </div>
    );
}

// The settings of one light, opened by holding OK on its tile: power, brightness and warmth
// (the rows the light supports). Keys are handled in App/nav; the mouse can switch power and
// close by clicking outside.
export function LightSettings({ device, rows, focusedRow, onClose, onToggle }) {
    const on = device.reachable && device.isOn === true;
    const level = on && typeof device.lightLevel === 'number' ? device.lightLevel : 0;
    const range = device.warmthRange;
    const kelvin = range ? (typeof device.colorTemperature === 'number' ? device.colorTemperature : range.warm) : null;
    const position = range ? Math.max(0, Math.min(100, (kelvin - range.warm) / (range.cool - range.warm) * 100)) : 0;
    return (
        <div class="light-backdrop" onClick={onClose}>
            <div class="light-sheet" role="dialog" aria-label={device.name + ' settings'} onClick={event => event.stopPropagation()}>
                <div class="light-head">
                    <span class={'tile-icon' + (on ? ' lit' : '')}><Icon name="light" /></span>
                    <div>
                        <div class="light-room">{device.roomName || 'Light'}</div>
                        <h2 class="light-name">{device.name}</h2>
                    </div>
                </div>
                {rows.map((row, index) => {
                    const focused = index === focusedRow;
                    if (row === 'power') {
                        return (
                            <SettingRow key={row} focused={focused} label="Power" onClick={onToggle}
                                value={<span class={'switch' + (on ? ' on' : '')}><span class="switch-label">{on ? 'On' : 'Off'}</span><span class="knob" /></span>} />
                        );
                    }
                    if (row === 'brightness') {
                        return (
                            <SettingRow key={row} focused={focused} adjustable label="Brightness" value={on ? level + '%' : 'Off'}>
                                <div class="light-slider"><div style={{ width: level + '%' }} /></div>
                            </SettingRow>
                        );
                    }
                    if (row === 'colour') {
                        const current = Colors.presetIndex(device);
                        return (
                            <SettingRow key={row} focused={focused} adjustable label="Colour" value={Colors.describe(device)}>
                                <div class="colour-presets">
                                    {Colors.PRESETS.map((preset, presetIndex) => (
                                        <span key={preset.name} class={'colour-preset' + (presetIndex === current ? ' active' : '')}>
                                            <span class="colour-swatch" style={{ background: Colors.css(preset.hue, preset.saturation) }} />
                                            {preset.name}
                                        </span>
                                    ))}
                                </div>
                            </SettingRow>
                        );
                    }
                    if (row === 'hue' || row === 'saturation') {
                        const colour = Colors.colourOf(device);
                        const hue = typeof device.colorHue === 'number' ? Colors.wrapHue(device.colorHue) : 0;
                        const saturation = colour ? colour.saturation : 1;
                        const value = !colour ? 'White now' : row === 'hue' ? hue + '°' : Math.round(saturation * 100) + '%';
                        const marker = row === 'hue' ? hue / 360 * 100 : saturation * 100;
                        const background = row === 'hue' ? null
                            : 'linear-gradient(90deg, ' + Colors.css(hue, 0) + ', ' + Colors.css(hue, 1) + ')';
                        return (
                            <SettingRow key={row} focused={focused} adjustable label={row === 'hue' ? 'Hue' : 'Saturation'} value={value}>
                                <div class={'light-slider ' + row} style={background ? { background } : null}>
                                    <span class="light-marker" style={{ left: marker + '%' }} />
                                </div>
                            </SettingRow>
                        );
                    }
                    return (
                        <SettingRow key={row} focused={focused} adjustable label="Warmth"
                            value={(Colors.colourOf(device) ? 'Colour now · ' : '') + warmthWord(kelvin, range) + ' · ' + Math.round(kelvin) + ' K'}>
                            <div class="light-slider warmth"><span class="light-marker" style={{ left: position + '%' }} /></div>
                        </SettingRow>
                    );
                })}
                {device.reachable ? null : <p class="light-note">This light is unreachable, so changes cannot be sent.</p>}
            </div>
        </div>
    );
}
