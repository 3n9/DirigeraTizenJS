/* Store part: the app's lifecycle and the TV service (start-up, heartbeat, diagnostics, quit). */
'use strict';

const Protocol = require('../../shared/protocol.js');
const Model = require('../model.js');

const CMD = Protocol.COMMANDS;

// parts: { refreshWeather, syncDevices } from the weather and device parts, used at start-up.
function create(core, parts) {
    const { platform, state, changed, notice, persist, canAct, requireAddress, run } = core;

    function init() {
        persist(); // rewrites saved settings without any legacy plaintext token
        parts.refreshWeather();
        platform.credentials.load((error, token) => {
            state.credentialReady = true;
            if (error) {
                notice('Secure token storage unavailable; pair again: ' + error.message, 'error');
            } else if (token && state.settings.fingerprint && Model.validAddress(state.settings.address)) {
                state.settings.token = token;
                parts.syncDevices();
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
            else {
                state.serviceInfo = info;
                notice('Hub service available.', 'ok');
            }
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

    return { init, heartbeat, quit, loadServiceInfo, directHttpsTest };
}

module.exports = { create };
