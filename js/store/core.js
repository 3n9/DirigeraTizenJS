/* The store's shared core: state, change notification, the log, saving settings, and the
   checks and request helpers every part of the store uses (store.js assembles the parts). */
'use strict';

const Model = require('../model.js');

const MAX_LOGS = 60;
const idlePairing = () => ({ phase: 'idle', expiresAt: 0 }); // idle | starting | waiting | saving
const noop = () => {};

// options: { log(text) } for console output
function create(platform, options) {
    const log = (options && options.log) || noop;
    const listeners = [];
    const hubResets = [];
    const state = {
        settings: platform.loadSettings(), // address, fingerprint, token (memory only), location, theme
        credentialReady: false,
        hubs: [],
        proposed: null, // { address, fingerprint } awaiting the user's trust
        pairing: idlePairing(),
        inventory: platform.sampleInventory || null,
        serviceInfo: null,
        serviceReachable: null, // last heartbeat result
        operation: null, // running one-shot request: { row, label }
        deviceSync: { error: null }, // background inventory refresh (Home tiles)
        vocTrends: {}, // sensor id -> { reference, referenceAt, trend } (climate.js)
        weather: null, // { location, place, forecast, fetchedAt, loading, error } for Home
        logs: [], // newest first: { id, text, kind, at }
        lastNotice: ''
    };
    // generation invalidates replies from a forgotten or replaced pairing.
    const hub = { generation: 0 };
    let nextLogId = 1;

    function changed() {
        listeners.forEach(listener => listener(state));
    }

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
        try {
            platform.saveSettings(Model.publicState(state.settings));
        } catch (error) {
            notice('Settings could not be saved on this device.', 'error');
        }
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

    // Retire the current session without touching the token being written by KeyManager.
    function resetHubSession() {
        state.settings.token = null;
        state.inventory = null;
        state.vocTrends = {};
        state.deviceSync = { error: null };
        hub.generation++;
        hubResets.forEach(reset => reset());
    }

    function dropToken() {
        const error = platform.credentials.clear();
        if (error) {
            notice('Could not remove saved token: ' + error.message, 'error');
            return false;
        }
        resetHubSession();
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
        const generation = hub.generation;
        state.operation = { row, label };
        notice(label + '…');
        platform.call(cmd, args, timeoutMs, (error, result) => {
            state.operation = null;
            if (args && args.token && generation !== hub.generation) return changed();
            if (error) handleError(label, error);
            else onSuccess(result);
            changed();
        });
    }

    return {
        platform,
        state,
        hub,
        onHubReset: reset => hubResets.push(reset),
        changed,
        subscribe,
        notice,
        persist,
        isBusy,
        canAct,
        requireAddress,
        hubArgs,
        resetHubSession,
        dropToken,
        handleError,
        run
    };
}

module.exports = { create, idlePairing, noop };
