/* Background polling belongs to the visible app. Pure wiring: window/document and timers are
   supplied by the caller so hide/resume races can be checked without a TV or real timers. */
'use strict';

const Protocol = require('../shared/protocol.js');

const WEATHER_CHECK_MS = 5 * 60 * 1000; // the store fetches only when the forecast is stale
const DEVICE_SYNC_MS = 60 * 1000;

function start(store, platform, env) {
    const document = env.document;
    let initialized = false;
    let running = false;
    let disposed = false;
    let generation = 0;
    let timers = [];
    let lastScreenError = null;

    function pause() {
        running = false;
        generation++;
        timers.forEach(timer => env.clearInterval(timer));
        timers = [];
    }

    function resume() {
        if (disposed || running || document.hidden) return;
        running = true;
        const cycle = ++generation;
        const current = () => !disposed && running && cycle === generation && !document.hidden;
        const every = (work, interval) => {
            timers.push(
                env.setInterval(() => {
                    if (current()) work();
                }, interval)
            );
        };
        every(() => store.refreshWeather(), WEATHER_CHECK_MS);
        every(() => store.syncDevices(), DEVICE_SYNC_MS);
        if (!platform.preview) every(() => store.heartbeat(), Protocol.HEARTBEAT_MS);

        if (!initialized) {
            initialized = true;
            store.init(); // includes initial weather, credential loading and inventory/service checks
        } else {
            if (!platform.preview) store.heartbeat(); // the orphan watchdog may have stopped the service
            if (current()) store.refreshWeather();
            if (current()) store.syncDevices();
        }
        if (!platform.preview && current()) {
            platform.keepScreenOn(error => {
                if (!current()) return; // an old callback cannot report into a later foreground session
                if (error && error !== lastScreenError) store.notice(error, 'error');
                lastScreenError = error || null;
            });
        }
    }

    const visibility = () => (document.hidden ? pause() : resume());
    document.addEventListener('visibilitychange', visibility);
    resume(); // loading in a hidden browser tab does no network/service work until first shown
    return {
        dispose() {
            disposed = true;
            pause();
            document.removeEventListener('visibilitychange', visibility);
        }
    };
}

module.exports = { start };
