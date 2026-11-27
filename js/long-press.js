/* OK held on a device tile: a short press acts on release, a long press opens the settings.
   Pure state machine; timers are injected so tests can run it without waiting. */
'use strict';

// Holding OK this long on a device tile opens its settings (like YouTube's long press);
// a shorter press switches the device when OK is released.
const LONG_PRESS_MS = 600;
// A release only counts when no new OK press follows within this time: some TVs report a held
// key as repeated press/release pairs, which must not read as many short presses.
const RELEASE_GRACE_MS = 250;

// options: { setTimeout, clearTimeout, onLong(target), onShort(target), longMs?, graceMs? }
function create(options) {
    const longMs = options.longMs || LONG_PRESS_MS;
    const graceMs = options.graceMs || RELEASE_GRACE_MS;
    let pressed = null; // { target, fired, longTimer, releaseTimer }

    return {
        // A hold is under way: every OK press belongs to it until the release is confirmed.
        active: () => pressed !== null,
        start(target) {
            const press = { target, fired: false, longTimer: null, releaseTimer: null };
            press.longTimer = options.setTimeout(() => {
                press.fired = true;
                options.onLong(target);
            }, longMs);
            pressed = press;
        },
        // Another OK press during the hold (a key repeat, or the next of press/release pairs):
        // the release seen before it was not the end of the press.
        repeat() {
            if (!pressed) return;
            options.clearTimeout(pressed.releaseTimer);
            pressed.releaseTimer = null;
        },
        // OK released. Returns false when no hold is under way. After the grace time without a
        // new press, a short press acts; after a long press the release does nothing.
        release() {
            const press = pressed;
            if (!press) return false;
            options.clearTimeout(press.releaseTimer);
            press.releaseTimer = options.setTimeout(() => {
                options.clearTimeout(press.longTimer);
                if (pressed === press) pressed = null;
                if (!press.fired) options.onShort(press.target);
            }, graceMs);
            return true;
        },
        cancel() {
            if (!pressed) return;
            options.clearTimeout(pressed.longTimer);
            options.clearTimeout(pressed.releaseTimer);
            pressed = null;
        }
    };
}

module.exports = { LONG_PRESS_MS, RELEASE_GRACE_MS, create };
