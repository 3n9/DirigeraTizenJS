/* App state and actions, independent of the DOM. The UI renders `state` and calls actions;
   every change notifies subscribers. Works with platform/tizen.js or platform/preview.js. */
'use strict';

const Protocol = require('../shared/protocol.js');
const Model = require('./model.js');
const Themes = require('./themes.js');
const Weather = require('./weather.js');
const Climate = require('./climate.js');
const Colors = require('./colors.js');

const CMD = Protocol.COMMANDS;
const MAX_LOGS = 60;
const HUB_PORT = 8443;
const idlePairing = () => ({ phase: 'idle', expiresAt: 0 }); // idle | starting | waiting | saving
const noop = () => {};

// options: { log(text) } for console output
function create(platform, options) {
    const log = options && options.log || noop;
    const listeners = [];
    const state = {
        settings: platform.loadSettings(), // address, fingerprint, token (memory only), location, theme
        credentialReady: false,
        hubs: [],
        proposed: null,                     // { address, fingerprint } awaiting the user's trust
        pairing: idlePairing(),
        inventory: platform.sampleInventory || null,
        serviceInfo: null,
        serviceReachable: null,             // last heartbeat result
        operation: null,                    // running one-shot request: { row, label }
        deviceSync: { error: null },        // background inventory refresh (Home tiles)
        vocTrends: {},                      // sensor id -> { reference, referenceAt, trend } (climate.js)
        weather: null,                      // { location, place, forecast, fetchedAt, loading, error } for Home
        logs: [],                           // newest first: { id, text, kind, at }
        lastNotice: ''
    };
    let pairGeneration = 0;
    let hubGeneration = 0;    // invalidates replies from a forgotten or replaced pairing
    let weatherGeneration = 0;
    let controlVersion = 0;   // bumped by every device change; older background syncs are dropped
    const controls = {};      // deviceId -> { inFlight, queued, confirmed } for device changes
    let nextLogId = 1;

    const cached = platform.cache.load('weather');
    if (cached && cached.location && cached.location === state.settings.location && cached.forecast) {
        state.weather = Object.assign({ loading: false, error: null }, cached);
    }

    // ---------- plumbing ----------

    function changed() { listeners.forEach(listener => listener(state)); }

    function subscribe(listener) {
        listeners.push(listener);
        return () => {
            const index = listeners.indexOf(listener);
            if (index >= 0) listeners.splice(index, 1);
        };
    }

    function notice(text, kind) {
        state.logs.unshift({ id: nextLogId++, text, kind: kind || '', at: new Date() });
        if (state.logs.length > MAX_LOGS) state.logs.pop();
        state.lastNotice = text;
        log('[DirigeraJS] ' + text);
        changed();
    }

    // Only public fields are handed to the platform; the token lives in secure storage only.
    function persist() {
        try { platform.saveSettings(Model.publicState(state.settings)); }
        catch (error) { notice('Settings could not be saved on this device.', 'error'); }
    }

    const isBusy = () => state.operation !== null || state.pairing.phase !== 'idle';

    function canAct(needCredentials) {
        if (needCredentials !== false && !state.credentialReady) {
            notice('Loading secure pairing data. Please wait.');
            return false;
        }
        if (isBusy()) {
            notice('Please wait for the current operation.');
            return false;
        }
        return true;
    }

    function requireAddress() {
        if (Model.validAddress(state.settings.address)) return true;
        notice('Enter a valid hub IPv4 address first.', 'error');
        return false;
    }

    function hubArgs(extra) {
        return Object.assign({ address: state.settings.address, fingerprint: state.settings.fingerprint }, extra);
    }

    // ---------- pairing data ----------

    // Removes the token from secure storage and memory. False if secure storage refused.
    function dropToken() {
        const error = platform.credentials.clear();
        if (error) {
            notice('Could not remove saved token: ' + error.message, 'error');
            return false;
        }
        state.settings.token = null;
        state.inventory = null;
        state.vocTrends = {};
        state.deviceSync = { error: null };
        hubGeneration++;
        Object.keys(controls).forEach(id => { delete controls[id]; });
        return true;
    }

    function stopPairing() {
        if (state.pairing.phase === 'idle') return;
        pairGeneration++;
        state.pairing = idlePairing();
        platform.call(CMD.PAIR_CANCEL, null, 5000, noop);
    }

    // Forget everything tied to the current hub identity (token, pin, pending trust, pairing).
    function resetPairing() {
        if (!dropToken()) return false;
        stopPairing();
        state.settings.fingerprint = null;
        state.proposed = null;
        return true;
    }

    function handleError(label, error) {
        notice(label + ' failed [' + error.code + ']: ' + error.message, 'error');
        if (error.code === 'CERT_CHANGED' && error.fingerprint) {
            state.proposed = { address: state.settings.address, fingerprint: error.fingerprint };
        }
        if (error.code === 'UNAUTHORIZED' && dropToken()) persist();
    }

    // One-shot service request with busy tracking and shared error handling.
    // `row` names the UI row that started it, so the row can show progress.
    function run(row, label, cmd, args, timeoutMs, onSuccess) {
        state.operation = { row, label };
        notice(label + '…');
        platform.call(cmd, args, timeoutMs, (error, result) => {
            state.operation = null;
            if (error) handleError(label, error);
            else onSuccess(result);
            changed();
        });
    }

    // ---------- lifecycle ----------

    function init() {
        persist(); // rewrites saved settings without any legacy plaintext token
        refreshWeather();
        platform.credentials.load((error, token) => {
            state.credentialReady = true;
            if (error) {
                notice('Secure token storage unavailable; pair again: ' + error.message, 'error');
            } else if (token && state.settings.fingerprint && Model.validAddress(state.settings.address)) {
                state.settings.token = token;
                syncDevices();
            } else if (token) {
                const orphanError = platform.credentials.clear();
                if (orphanError) notice('Could not remove an orphaned token: ' + orphanError.message, 'error');
            }
            changed();
        });
        if (platform.preview) return;
        platform.call(CMD.INFO, null, 12000, (error, info) => {
            state.serviceReachable = !error;
            if (error) notice('Service check failed: ' + error.message, 'error');
            else { state.serviceInfo = info; notice('Hub service available.', 'ok'); }
        });
    }

    // Keeps the service alive while the UI runs and relaunches it after a suspend.
    function heartbeat() {
        platform.call(CMD.PING, null, 5000, error => {
            const reachable = !error;
            if (reachable === state.serviceReachable) return;
            const wasDown = state.serviceReachable === false;
            state.serviceReachable = reachable;
            if (!reachable) notice('Hub service unreachable: ' + error.message, 'error');
            else if (wasDown) notice('Hub service available again.', 'ok');
            else changed();
        });
    }

    function quit() {
        if (!platform.quit()) notice('Browser preview stays open; use the browser tab to close it.');
    }

    // ---------- settings ----------

    function setTitle(value) {
        state.settings.title = Model.normalizeTitle(value);
        persist();
        notice('App title saved.', 'ok');
    }

    function setLocation(value) {
        state.settings.location = String(value || '').trim().slice(0, 80);
        persist();
        notice(state.settings.location ? 'Location saved.' : 'Location cleared.', 'ok');
        refreshWeather(true);
    }

    // ---------- weather (Home) ----------

    // Renews the forecast when it is older than Weather.REFRESH_MS (or always with force).
    // Safe to call often; the place found for the location text is reused.
    function refreshWeather(force) {
        const location = state.settings.location;
        if (!location) {
            if (state.weather) {
                weatherGeneration++;
                state.weather = null;
                platform.cache.save('weather', null);
                changed();
            }
            return;
        }
        const weather = state.weather && state.weather.location === location ? state.weather
            : { location, place: null, forecast: null, fetchedAt: 0, loading: false, error: null };
        if (weather.loading && !force) return;
        if (!force && weather.forecast && weather.format === Weather.FORMAT &&
            Date.now() - weather.fetchedAt < Weather.REFRESH_MS) return;

        const generation = ++weatherGeneration;
        const current = () => generation === weatherGeneration;
        weather.loading = true;
        state.weather = weather;
        changed();

        const fail = message => {
            if (!current()) return;
            weather.loading = false;
            const repeated = weather.error === message;
            weather.error = message;
            if (repeated) changed(); // retried while offline: log it only once
            else notice('Weather update failed: ' + message, 'error');
        };
        const loadForecast = place => platform.getJson(Weather.forecastUrl(place), 15000, (error, response) => {
            if (!current()) return;
            if (error) return fail(error.message);
            let forecast;
            try { forecast = Weather.parseForecast(response); } catch (parseError) { return fail(parseError.message); }
            Object.assign(weather, { place, forecast, format: Weather.FORMAT, fetchedAt: Date.now(), loading: false, error: null });
            platform.cache.save('weather', { location, place, forecast, format: Weather.FORMAT, fetchedAt: weather.fetchedAt });
            changed();
        });

        if (weather.place) return loadForecast(weather.place);
        platform.getJson(Weather.geocodeUrl(location), 15000, (error, response) => {
            if (!current()) return;
            if (error) return fail(error.message);
            const place = Weather.pickPlace(location, response);
            if (!place) return fail('No place called "' + location + '" was found.');
            loadForecast(place);
        });
    }

    function setTheme(name) {
        if (!Themes.has(name)) return;
        state.settings.theme = name;
        persist();
        notice(Themes.fullLabel(name) + ' theme selected.');
    }

    function setTimeFormat(format) {
        if (format !== '12' && format !== '24') return;
        state.settings.timeFormat = format;
        persist();
        notice(format + '-hour clock selected.');
    }

    function setShowSeconds(show) {
        if (typeof show !== 'boolean') return;
        state.settings.showSeconds = show;
        persist();
        notice(show ? 'Seconds shown on clock.' : 'Seconds hidden on clock.');
    }

    function setNavigationSounds(enabled) {
        if (typeof enabled !== 'boolean') return;
        state.settings.navigationSounds = enabled;
        persist();
        notice(enabled ? 'Navigation sounds on.' : 'Navigation sounds off.');
    }

    function setNavigationSoundLevel(level) {
        if (['low', 'medium', 'high'].indexOf(level) < 0) return;
        state.settings.navigationSoundLevel = level;
        persist();
        notice('Navigation sound level: ' + level + '.');
    }

    function setScreenMovement(enabled) {
        if (typeof enabled !== 'boolean') return;
        state.settings.screenMovement = enabled;
        persist();
        notice(enabled ? 'Screen movement on.' : 'Screen movement off.');
    }

    function setTemperatureUnit(unit) {
        if (unit !== 'C' && unit !== 'F') return;
        state.settings.temperatureUnit = unit;
        persist();
        notice((unit === 'F' ? 'Fahrenheit' : 'Celsius') + ' selected.');
    }

    // ---------- hub ----------

    function setAddress(address) {
        if (!Model.validAddress(address)) {
            notice('Enter a valid IPv4 address.', 'error');
            return false;
        }
        if (address === state.settings.address) return true;
        if (!canAct() || !resetPairing()) return false;
        state.settings.address = address;
        persist();
        notice('Hub address updated; previous pairing cleared.');
        return true;
    }

    function pickHub(hub) {
        if (setAddress(hub.address) && hub.port !== HUB_PORT) {
            notice('Hub advertises port ' + hub.port + '; this app uses ' + HUB_PORT + '.');
        }
    }

    function scan() {
        if (!canAct()) return;
        run('scan', 'Hub discovery', CMD.SCAN, { timeoutMs: 4000 }, 15000, result => {
            state.hubs = result.hubs;
            notice('Found ' + state.hubs.length + ' hub(s).' + (state.hubs.length ? '' : ' Enter the IP manually.'),
                state.hubs.length ? 'ok' : 'error');
            result.notes.forEach(note => notice('Scan: ' + note));
        });
    }

    function checkStatus() {
        if (!canAct() || !requireAddress()) return;
        run('status', 'Hub status', CMD.STATUS, hubArgs(), 15000, status => {
            notice('Hub API ' + status.apiVersion + (status.model ? ' · ' + status.model : ''), 'ok');
            if (!state.settings.fingerprint) {
                state.proposed = { address: state.settings.address, fingerprint: status.fingerprint };
                notice('Compare the shown SHA-256 fingerprint with a trusted reading before accepting it.');
            }
        });
    }

    function trustProposed() {
        if (!canAct()) return;
        const proposed = state.proposed;
        if (!proposed || proposed.address !== state.settings.address) {
            notice('Check this hub again before trusting its certificate.', 'error');
            return;
        }
        if (!dropToken()) return;
        state.settings.fingerprint = proposed.fingerprint;
        state.proposed = null;
        persist();
        notice('Certificate trusted.', 'ok');
    }

    function startPairing() {
        if (!canAct()) return;
        if (!state.settings.fingerprint) {
            notice('Trust the hub certificate before pairing.', 'error');
            return;
        }
        const generation = ++pairGeneration;
        const current = () => generation === pairGeneration;
        state.pairing = { phase: 'starting', expiresAt: 0 };
        notice('Pairing start…');
        platform.call(CMD.PAIR_BEGIN, hubArgs(), 15000, (error, begun) => {
            if (!current()) return;
            if (error) {
                state.pairing = idlePairing();
                return handleError('Pairing start', error);
            }
            state.pairing = { phase: 'waiting', expiresAt: Date.now() + begun.expiresInSeconds * 1000 };
            notice('Press the action button on your DIRIGERA hub. Waiting up to ' + begun.expiresInSeconds + ' seconds…', 'ok');
            platform.call(CMD.PAIR_WAIT, hubArgs(), 75000, (waitError, result) => {
                if (!current()) return;
                if (waitError) {
                    state.pairing = idlePairing();
                    return handleError('Pairing', waitError);
                }
                state.pairing = { phase: 'saving', expiresAt: 0 };
                changed();
                platform.credentials.save(result.token, saveError => {
                    if (!current()) return;
                    state.pairing = idlePairing();
                    if (saveError) {
                        notice('Pairing succeeded, but secure token storage failed. Pair again: ' + saveError.message, 'error');
                        return;
                    }
                    state.settings.token = result.token;
                    notice(platform.preview ? 'Sample pairing completed.' : 'Paired. Token saved in ' + platform.tokenStoreName + '.', 'ok');
                });
            });
        });
    }

    function cancelPairing() {
        if (state.pairing.phase === 'idle') return;
        stopPairing();
        notice('Pairing cancelled.');
    }

    function refreshInventory() {
        if (!canAct()) return;
        if (!state.settings.token) {
            notice('Pair with the hub first.', 'error');
            return;
        }
        run('inventory', 'Inventory', CMD.INVENTORY, hubArgs({ token: state.settings.token }), 30000, inventory => {
            setInventory(inventory);
            notice('Loaded ' + inventory.rooms.length + ' rooms, ' + inventory.devices.length + ' devices and ' +
                inventory.scenes.length + ' scenes.', 'ok');
        });
    }

    // ---------- devices (Home tiles) ----------

    const findDevice = id => (state.inventory ? state.inventory.devices.filter(device => device.id === id)[0] : null);

    function canControl() {
        if (state.settings.token && state.credentialReady) return true;
        notice('Pair with the hub first.', 'error');
        return false;
    }

    // Shows the change at once, then sends it. Changes made while a request for the same device
    // is running are merged and sent next; on failure the device returns to its last
    // confirmed state.
    function changeDevice(device, attributes) {
        const control = controls[device.id] || (controls[device.id] = { inFlight: false, queued: null, confirmed: null });
        if (!control.confirmed) {
            control.confirmed = { isOn: device.isOn, lightLevel: device.lightLevel, colorTemperature: device.colorTemperature,
                colorHue: device.colorHue, colorSaturation: device.colorSaturation, colorMode: device.colorMode };
        }
        Object.assign(device, attributes);
        controlVersion++;
        changed();
        control.queued = Object.assign(control.queued || {}, attributes);
        if (!control.inFlight) sendDeviceChange(device);
    }

    function sendDeviceChange(device) {
        const control = controls[device.id];
        const generation = hubGeneration;
        const attributes = control.queued;
        control.queued = null;
        control.inFlight = true;
        platform.call(CMD.DEVICE_SET, hubArgs({ token: state.settings.token, id: device.id, attributes }), 15000, error => {
            if (generation !== hubGeneration) return;
            control.inFlight = false;
            if (error) {
                Object.assign(device, control.confirmed);
                control.queued = null;
                control.confirmed = null;
                controlVersion++;
                handleError('Changing ' + device.name, error);
                changed();
                return;
            }
            if (control.queued) {
                Object.assign(control.confirmed, attributes); // the hub now has these
                return sendDeviceChange(device);
            }
            control.confirmed = null;
        });
    }

    function toggleDevice(id) {
        const device = findDevice(id);
        if (!device || !canControl()) return;
        if (!device.reachable) return notice(device.name + ' is unreachable.', 'error');
        changeDevice(device, { isOn: !device.isOn });
    }

    // direction: +1 or -1, in steps of 10%. Brightening a light that is off turns it on.
    function dimDevice(id, direction) {
        const device = findDevice(id);
        if (!device || !device.canDim || !device.reachable || !canControl()) return;
        const current = device.isOn ? device.lightLevel || 0 : 0;
        const level = Math.max(1, Math.min(100, Math.round((current + direction * 10) / 10) * 10 || 1));
        if (direction < 0 && !device.isOn) return;
        changeDevice(device, direction > 0 && !device.isOn ? { isOn: true, lightLevel: level } : { lightLevel: level });
    }

    // direction: +1 cooler or -1 warmer, in tenths of the light's own range (rounded to 10 K).
    function shiftWarmth(id, direction) {
        const device = findDevice(id);
        if (!device || !device.canWarmth || !device.reachable || !canControl()) return;
        const range = device.warmthRange;
        const step = Math.max(10, Math.round((range.cool - range.warm) / 10 / 10) * 10);
        const current = typeof device.colorTemperature === 'number' ? device.colorTemperature : range.warm;
        const kelvin = Math.max(range.warm, Math.min(range.cool, current + direction * step));
        if (kelvin === device.colorTemperature && device.colorMode !== 'color') return;
        device.colorMode = 'temperature'; // shown at once; the hub switches the bulb to white
        changeDevice(device, { colorTemperature: kelvin });
    }

    // Colour bulbs: a preset (direction steps through them), or a hue or saturation step.
    function setColour(id, pick) {
        const device = findDevice(id);
        if (!device || !device.canColor || !device.reachable || !canControl()) return;
        const colour = pick(device);
        device.colorMode = 'color';
        changeDevice(device, { colorHue: colour.hue, colorSaturation: colour.saturation });
    }
    const colourPreset = (id, direction) => setColour(id, device => Colors.stepPreset(device, direction));
    const shiftHue = (id, direction) => setColour(id, device => Colors.stepHue(device, direction));
    const shiftSaturation = (id, direction) => setColour(id, device => Colors.stepSaturation(device, direction));

    function triggerScene(id) {
        const scene = state.inventory ? state.inventory.scenes.filter(item => item.id === id)[0] : null;
        if (!scene || !canControl()) return;
        const generation = hubGeneration;
        platform.call(CMD.SCENE_TRIGGER, hubArgs({ token: state.settings.token, id }), 15000, error => {
            if (generation !== hubGeneration) return;
            if (error) handleError('Scene ' + scene.name, error);
            else notice('Scene "' + scene.name + '" started.', 'ok');
            if (!error) syncDevices(); // the scene changed lights; show their new state
        });
    }

    // New inventory from the hub; sensor VOC readings feed their trend.
    function setInventory(inventory) {
        state.inventory = inventory;
        state.vocTrends = Climate.updateTrends(state.vocTrends, inventory, Date.now());
    }

    // Quiet inventory refresh for the Home tiles: no log entry unless the error changes.
    function syncDevices() {
        if (!state.settings.token || !state.credentialReady || state.operation || state.pairing.phase !== 'idle') return;
        const generation = hubGeneration;
        const version = controlVersion;
        platform.call(CMD.INVENTORY, hubArgs({ token: state.settings.token }), 30000, (error, inventory) => {
            if (generation !== hubGeneration) return;
            if (error) {
                const repeated = state.deviceSync.error === error.message;
                state.deviceSync = { error: error.message };
                if (error.code === 'UNAUTHORIZED' || error.code === 'CERT_CHANGED') return handleError('Device update', error);
                if (repeated) changed();
                else notice('Device update failed: ' + error.message, 'error');
                return;
            }
            const recovered = state.deviceSync.error !== null;
            state.deviceSync = { error: null };
            if (version === controlVersion && !Object.keys(controls).some(id => controls[id].inFlight)) {
                setInventory(inventory);
            }
            if (recovered) notice('Hub reachable again.', 'ok');
            else changed();
        });
    }

    function forgetPairing() {
        if (!canAct() || !resetPairing()) return;
        persist();
        notice('Pairing forgotten.', 'ok');
    }

    // ---------- diagnostics ----------

    function loadServiceInfo() {
        if (!canAct(false)) return;
        run('service', 'Service info', CMD.INFO, null, 12000, info => {
            state.serviceInfo = info;
            state.serviceReachable = true;
            notice('Service: Node ' + info.node + ', OpenSSL ' + info.openssl, 'ok');
        });
    }

    function directHttpsTest() {
        if (!requireAddress()) return;
        platform.directHttpsTest(state.settings.address, (error, result) => {
            if (error) notice(error.message, 'error');
            else if (result.skipped) notice(result.skipped);
            else notice('Browser HTTPS returned HTTP ' + result.status + '.', 'ok');
        });
    }

    return {
        state,
        subscribe,
        notice,
        isBusy,
        init,
        heartbeat,
        quit,
        setLocation,
        setTitle,
        setTheme,
        setTimeFormat,
        setShowSeconds,
        setNavigationSounds,
        setNavigationSoundLevel,
        setScreenMovement,
        setTemperatureUnit,
        refreshWeather,
        setAddress,
        pickHub,
        scan,
        checkStatus,
        trustProposed,
        startPairing,
        cancelPairing,
        refreshInventory,
        toggleDevice,
        dimDevice,
        shiftWarmth,
        colourPreset,
        shiftHue,
        shiftSaturation,
        triggerScene,
        syncDevices,
        forgetPairing,
        loadServiceInfo,
        directHttpsTest
    };
}

module.exports = { create };
