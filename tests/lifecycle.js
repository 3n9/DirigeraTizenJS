'use strict';
// Foreground work, timer ownership and delayed Samsung callbacks, without real clocks/sockets.
const assert = require('assert');
const Lifecycle = require('../js/lifecycle.js');

function harness(options = {}) {
    const calls = [];
    const notices = [];
    const screens = [];
    const timers = new Map();
    const listeners = new Set();
    let id = 0;
    const document = {
        hidden: !!options.hidden,
        addEventListener(type, callback) {
            assert.strictEqual(type, 'visibilitychange');
            listeners.add(callback);
        },
        removeEventListener(type, callback) {
            assert.strictEqual(type, 'visibilitychange');
            listeners.delete(callback);
        }
    };
    const env = {
        document,
        setInterval(callback, delay) {
            timers.set(++id, { callback, delay });
            return id;
        },
        clearInterval(key) {
            timers.delete(key);
        }
    };
    const store = {
        init() {
            calls.push('init');
        },
        refreshWeather() {
            calls.push('weather');
        },
        syncDevices() {
            calls.push('devices');
        },
        heartbeat() {
            calls.push('heartbeat');
        },
        notice(message, kind) {
            notices.push({ message, kind });
        }
    };
    const platform = {
        preview: !!options.preview,
        keepScreenOn(callback) {
            screens.push(callback);
        }
    };
    const lifecycle = Lifecycle.start(store, platform, env);
    return {
        calls,
        notices,
        screens,
        timers,
        listeners,
        lifecycle,
        visible(value) {
            document.hidden = !value;
            listeners.forEach(callback => callback());
        },
        tick() {
            timers.forEach(timer => timer.callback());
        }
    };
}

{
    const h = harness();
    assert.deepStrictEqual(h.calls, ['init'], 'startup uses the initial store fetches without duplicate refreshes');
    assert.strictEqual(h.timers.size, 3, 'one timer per foreground task');
    assert.strictEqual(h.screens.length, 1);
    h.tick();
    assert.deepStrictEqual(h.calls.slice(1), ['weather', 'devices', 'heartbeat']);
    const queued = Array.from(h.timers.values(), timer => timer.callback);
    h.visible(false);
    assert.strictEqual(h.timers.size, 0, 'hide releases every polling timer');
    const before = h.calls.length;
    queued.forEach(callback => callback());
    assert.strictEqual(h.calls.length, before, 'already queued callbacks do no work while hidden');
    h.visible(true);
    assert.deepStrictEqual(h.calls.slice(before), ['heartbeat', 'weather', 'devices'], 'resume refreshes immediately');
    assert.strictEqual(h.calls.filter(call => call === 'init').length, 1, 'resume never reinitializes the store');
    assert.strictEqual(h.timers.size, 3);
    assert.strictEqual(h.screens.length, 2, 'resume reapplies screensaver control');
    const resumed = h.calls.length;
    queued.forEach(callback => callback());
    assert.strictEqual(h.calls.length, resumed, 'callbacks from an old foreground session stay invalid after resume');
    h.visible(true);
    assert.strictEqual(h.calls.length, resumed, 'duplicate visible events do not refetch');
    assert.strictEqual(h.timers.size, 3, 'duplicate visible events never multiply timers');
    for (let index = 0; index < 20; index++) {
        h.visible(false);
        assert.strictEqual(h.timers.size, 0);
        h.visible(true);
        assert.strictEqual(h.timers.size, 3);
    }
    const late = Array.from(h.timers.values(), timer => timer.callback);
    const final = h.calls.length;
    h.lifecycle.dispose();
    assert.strictEqual(h.timers.size, 0, 'disposal releases timers');
    assert.strictEqual(h.listeners.size, 0, 'disposal removes its visibility listener');
    late.forEach(callback => callback());
    h.visible(true);
    assert.strictEqual(h.calls.length, final, 'disposal invalidates queued work permanently');
}

{
    const h = harness({ hidden: true });
    assert.deepStrictEqual(h.calls, [], 'hidden startup does not launch the hub service or weather requests');
    assert.strictEqual(h.timers.size, 0);
    assert.strictEqual(h.screens.length, 0);
    h.visible(false);
    h.visible(true);
    assert.deepStrictEqual(h.calls, ['init'], 'first visibility initializes once');
    assert.strictEqual(h.timers.size, 3);
    h.lifecycle.dispose();
}

{
    const h = harness();
    h.visible(false);
    h.screens[0]('old error');
    assert.strictEqual(h.notices.length, 0, 'late errors do not report while hidden');
    h.visible(true);
    h.screens[0]('old error');
    assert.strictEqual(h.notices.length, 0, 'an obsolete callback cannot report after a later resume');
    h.screens[1]('TV rejected screensaver control');
    assert.deepStrictEqual(h.notices, [{ message: 'TV rejected screensaver control', kind: 'error' }]);
    h.visible(false);
    h.visible(true);
    h.screens[2]('TV rejected screensaver control');
    assert.strictEqual(h.notices.length, 1, 'the same persistent error is not logged on every resume');
    h.visible(false);
    h.visible(true);
    h.screens[3](null); // recovery resets error deduplication
    h.visible(false);
    h.visible(true);
    h.screens[4]('TV rejected screensaver control');
    assert.strictEqual(h.notices.length, 2, 'a new failure after recovery is reported');
    h.lifecycle.dispose();
}

{
    const h = harness({ preview: true });
    assert.strictEqual(h.timers.size, 2, 'preview polls weather and sample devices without a service heartbeat');
    assert.strictEqual(h.screens.length, 0, 'preview makes no Samsung API calls');
    h.visible(false);
    assert.strictEqual(h.timers.size, 0);
    h.visible(true);
    assert.deepStrictEqual(h.calls, ['init', 'weather', 'devices'], 'browser preview also refreshes on resume');
    h.lifecycle.dispose();
}

console.log('Foreground lifecycle tests passed');
