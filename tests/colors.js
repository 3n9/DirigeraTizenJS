'use strict';
// Colour of colour bulbs (js/colors.js): presets, steps, descriptions.
const assert = require('assert');
const Colors = require('../js/colors.js');

const bulb = extra => Object.assign({ colorHue: 30, colorSaturation: 0.8, colorMode: 'color' }, extra);
assert.deepStrictEqual(
    Colors.PRESETS.map(preset => preset.name),
    ['Red', 'Orange', 'Yellow', 'Green', 'Blue', 'Purple']
);
assert.strictEqual(Colors.colourOf(bulb({ colorMode: 'temperature' })), null, 'white bulbs have no colour');
assert.strictEqual(Colors.describe(bulb({ colorMode: 'temperature' })), 'White');
assert.strictEqual(Colors.describe(bulb()), 'Custom colour');
assert.strictEqual(Colors.describe(bulb({ colorHue: 230, colorSaturation: 1 })), 'Blue');
assert.strictEqual(Colors.presetIndex(bulb({ colorHue: 355, colorSaturation: 0.95 })), 0, 'near red across 0° is red');
assert.strictEqual(Colors.stepPreset(bulb({ colorHue: 280, colorSaturation: 1 }), 1).name, 'Red', 'presets wrap');
assert.strictEqual(
    Colors.stepPreset(bulb(), -1).name,
    'Purple',
    'from a custom colour, Left starts at the last preset'
);
assert.deepStrictEqual(Colors.stepHue(bulb({ colorHue: 350 }), 1), { hue: 5, saturation: 0.8 }, 'hue wraps past 360°');
assert.deepStrictEqual(
    Colors.stepHue(bulb({ colorMode: 'temperature' }), 1),
    { hue: 30, saturation: 1 },
    'the first step on a white bulb shows its last hue at full saturation'
);
assert.deepStrictEqual(Colors.stepSaturation(bulb({ colorSaturation: 0.05 }), -1), { hue: 30, saturation: 0 });
assert.deepStrictEqual(Colors.stepSaturation(bulb({ colorSaturation: 0.95 }), 1), { hue: 30, saturation: 1 });
assert.strictEqual(Colors.css(230, 1), 'hsl(230, 100%, 55%)');
console.log('Colour tests passed');
