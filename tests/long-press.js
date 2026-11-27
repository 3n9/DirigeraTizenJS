'use strict';
// OK held on a device tile (js/long-press.js), with a fake clock.
const assert = require('assert');
const LongPress = require('../js/long-press.js');

function rig() {
    let now = 0;
    let nextId = 1;
    const timers = new Map();
    const events = [];
    const machine = LongPress.create({
        setTimeout: (callback, ms) => {
            const id = nextId++;
            timers.set(id, { at: now + ms, callback });
            return id;
        },
        clearTimeout: id => timers.delete(id),
        onLong: target => events.push('long ' + target),
        onShort: target => events.push('short ' + target)
    });
    const advance = ms => {
        const until = now + ms;
        for (;;) {
            const due = Array.from(timers)
                .filter(entry => entry[1].at <= until)
                .sort((a, b) => a[1].at - b[1].at)[0];
            if (!due) break;
            timers.delete(due[0]);
            now = due[1].at;
            due[1].callback();
        }
        now = until;
    };
    return { machine, events, advance, pending: () => timers.size };
}

const { LONG_PRESS_MS: LONG, RELEASE_GRACE_MS: GRACE } = LongPress;

// Short press: acts once the release is confirmed, not before.
let r = rig();
r.machine.start('lamp');
assert(r.machine.active());
r.advance(100);
assert(r.machine.release());
r.advance(GRACE - 1);
assert.deepStrictEqual(r.events, [], 'a release waits for the grace time');
r.advance(1);
assert.deepStrictEqual(r.events, ['short lamp']);
assert(!r.machine.active() && r.pending() === 0, 'nothing left behind');

// Long press: opens once, and the release afterwards does nothing.
r = rig();
r.machine.start('lamp');
r.advance(LONG);
assert.deepStrictEqual(r.events, ['long lamp']);
r.machine.repeat();
r.machine.repeat(); // the key keeps repeating
r.machine.release();
r.advance(GRACE);
assert.deepStrictEqual(r.events, ['long lamp'], 'no switch after a long press');
assert(!r.machine.active());

// A held key reported as press/release pairs is one long press, not many short ones.
r = rig();
r.machine.start('lamp');
for (let t = 0; t < LONG; t += 100) {
    r.machine.release();
    r.advance(50);
    r.machine.repeat();
    r.advance(50);
}
r.machine.release();
r.advance(GRACE);
assert.deepStrictEqual(r.events, ['long lamp']);

// A release then a new press within the grace time continues the same hold.
r = rig();
r.machine.start('lamp');
r.machine.release();
r.advance(GRACE - 10);
r.machine.repeat();
r.advance(LONG);
assert.deepStrictEqual(r.events, ['long lamp']);

// Release without a hold is not handled; cancel clears the timers.
r = rig();
assert.strictEqual(r.machine.release(), false);
r.machine.start('lamp');
r.machine.cancel();
r.advance(LONG + GRACE);
assert.deepStrictEqual(r.events, []);
assert(!r.machine.active() && r.pending() === 0);

console.log('Long press tests passed');
