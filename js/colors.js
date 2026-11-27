/* Colour of colour bulbs (hue 0–360°, saturation 0–1, as the hub takes them) as pure functions:
   presets, stepping hue and saturation, and CSS colours for the controls. */
'use strict';

// Fully saturated presets around the colour wheel.
const PRESETS = [
    { name: 'Red', hue: 0 },
    { name: 'Orange', hue: 25 },
    { name: 'Yellow', hue: 50 },
    { name: 'Green', hue: 120 },
    { name: 'Blue', hue: 230 },
    { name: 'Purple', hue: 280 }
].map(preset => Object.assign({ saturation: 1 }, preset));

const HUE_STEP = 15; // degrees per Left/Right
const SATURATION_STEP = 0.1; // per Left/Right
const MATCH_HUE = 8; // a colour this close to a preset is that preset
const MATCH_SATURATION = 0.08;

const isNumber = value => typeof value === 'number' && isFinite(value);
const wrapHue = hue => ((Math.round(hue) % 360) + 360) % 360;
const hueDistance = (a, b) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));

// The light's colour, or null when it shows white (colour temperature) or reports no colour.
function colourOf(device) {
    if (device.colorMode !== 'color' || !isNumber(device.colorHue) || !isNumber(device.colorSaturation)) return null;
    return { hue: device.colorHue, saturation: device.colorSaturation };
}

// Index of the preset the light shows, or -1.
function presetIndex(device) {
    const colour = colourOf(device);
    if (!colour) return -1;
    for (let i = 0; i < PRESETS.length; i++) {
        const closeHue = hueDistance(PRESETS[i].hue, colour.hue) <= MATCH_HUE;
        if (closeHue && Math.abs(PRESETS[i].saturation - colour.saturation) <= MATCH_SATURATION) return i;
    }
    return -1;
}

// The preset after (+1) or before (-1) the current one, wrapping; from no preset, the first or last.
function stepPreset(device, direction) {
    const index = presetIndex(device);
    if (index < 0) return PRESETS[direction > 0 ? 0 : PRESETS.length - 1];
    return PRESETS[(index + direction + PRESETS.length) % PRESETS.length];
}

// The colour to send for a hue or saturation step. A light showing white starts from its last
// hue (or red) at full saturation, so the first step turns it into a visible colour.
function stepHue(device, direction) {
    const colour = colourOf(device);
    const hue = isNumber(device.colorHue) ? device.colorHue : 0;
    return { hue: wrapHue(hue + (colour ? direction * HUE_STEP : 0)), saturation: colour ? colour.saturation : 1 };
}

function stepSaturation(device, direction) {
    const colour = colourOf(device);
    const hue = isNumber(device.colorHue) ? wrapHue(device.colorHue) : 0;
    if (!colour) return { hue, saturation: 1 };
    const saturation = Math.max(
        0,
        Math.min(1, Math.round((colour.saturation + direction * SATURATION_STEP) * 10) / 10)
    );
    return { hue, saturation };
}

// CSS colour of a hue and saturation, for swatches and bars.
const css = (hue, saturation) => 'hsl(' + wrapHue(hue) + ', ' + Math.round(saturation * 100) + '%, 55%)';

// "Blue", "Custom colour" or "White".
function describe(device) {
    if (!colourOf(device)) return 'White';
    const index = presetIndex(device);
    return index >= 0 ? PRESETS[index].name : 'Custom colour';
}

module.exports = {
    PRESETS,
    HUE_STEP,
    SATURATION_STEP,
    colourOf,
    presetIndex,
    stepPreset,
    stepHue,
    stepSaturation,
    css,
    describe,
    wrapHue
};
