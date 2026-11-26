/* Tizen TV platform: hub service RPC over trusted message ports, KeyManager token,
   localStorage settings and app exit. Same interface as platform/preview.js. */
(function (root, factory) {
    'use strict';
    if (typeof module === 'object' && module.exports) {
        module.exports = factory(require('../../shared/protocol.js'), require('../model.js'), require('../credential-store.js'));
    } else {
        root.DirigeraTizenPlatform = factory(root.DirigeraProtocol, root.DirigeraModel, root.DirigeraCredentialStore);
    }
}(this, (Protocol, Model, createCredentialStore) => {
    'use strict';

    const STORAGE_KEY = 'dirigerajs.state';
    const CMD = Protocol.COMMANDS;
    const LAUNCH_WAIT_MS = 8000;

    // env: { tizen, localStorage, XMLHttpRequest }
    function create(env) {
        const tizen = env.tizen;
        const storage = env.localStorage;
        const waiting = {};
        let nextRequestId = 1;
        let uiPort = null;

        function packageId() {
            try { return tizen.application.getCurrentApplication().appInfo.packageId; }
            catch (error) { return Protocol.DEFAULT_PACKAGE_ID; }
        }
        const serviceId = () => Protocol.serviceAppId(packageId());

        function remotePort() {
            try { return tizen.messageport.requestTrustedRemoteMessagePort(serviceId(), Protocol.SERVICE_PORT); }
            catch (error) { return null; }
        }

        function onReply(data) {
            for (const item of data) {
                if (item.key !== Protocol.REPLY_KEY) continue;
                let message;
                try { message = JSON.parse(item.value); } catch (error) { continue; }
                const entry = waiting[message.id];
                if (!entry) continue;
                delete waiting[message.id];
                clearTimeout(entry.timer);
                entry.callback(message.ok ? null : message.error, message.result);
            }
        }

        // Returns null on success, or an error object.
        function openUiPort() {
            if (uiPort) return null;
            try {
                uiPort = tizen.messageport.requestTrustedLocalMessagePort(Protocol.UI_PORT);
                uiPort.addMessagePortListener(onReply);
                return null;
            } catch (error) {
                return { code: error.name || 'NO_PORT', message: 'UI message port unavailable: ' + error.message };
            }
        }

        function launchService(callback) {
            const started = Date.now();
            const waitForPort = () => {
                const port = remotePort();
                if (port) return callback(null, port);
                if (Date.now() - started > LAUNCH_WAIT_MS) return callback({ code: 'NO_PORT', message: 'Service port did not appear.' });
                setTimeout(waitForPort, 250);
            };
            try {
                tizen.application.launchAppControl(
                    new tizen.ApplicationControl('http://tizen.org/appcontrol/operation/service'), serviceId(),
                    waitForPort,
                    error => callback({ code: error.name, message: 'Service could not start: ' + error.message }));
            } catch (error) {
                callback({ code: error.name, message: 'Service launch failed: ' + error.message });
            }
        }

        // callback(error, result); error is {code, message, fingerprint?}
        function call(cmd, args, timeoutMs, callback) {
            const portError = openUiPort();
            if (portError) return callback(portError);
            const send = target => {
                const id = nextRequestId++;
                waiting[id] = {
                    callback,
                    timer: setTimeout(() => {
                        delete waiting[id];
                        callback({ code: 'TIMEOUT', message: 'Service did not answer ' + cmd + ' within ' + timeoutMs / 1000 + ' seconds.' });
                    }, timeoutMs)
                };
                try {
                    target.sendMessage([{ key: Protocol.REQUEST_KEY, value: JSON.stringify({ id, cmd, args: args || {} }) }], uiPort);
                } catch (error) {
                    clearTimeout(waiting[id].timer);
                    delete waiting[id];
                    callback({ code: error.name, message: 'Service send failed: ' + error.message });
                }
            };
            const port = remotePort();
            if (port) return send(port);
            launchService((error, launched) => { if (error) callback(error); else send(launched); });
        }

        function loadSettings() {
            let saved = {};
            try { saved = JSON.parse(storage.getItem(STORAGE_KEY) || '{}'); } catch (error) { saved = {}; }
            return Model.normalize(saved);
        }

        // Receives Model.publicState(...) from the store. Throws when the device refuses to store it.
        function saveSettings(settings) {
            try {
                storage.setItem(STORAGE_KEY, JSON.stringify(Model.publicState(settings))); // re-filtered as a safeguard
            } catch (error) {
                try { storage.removeItem(STORAGE_KEY); } catch (removeError) { /* nothing left to do */ }
                throw error;
            }
        }

        // A plain browser request, expected to fail on the hub's self-signed certificate.
        function directHttpsTest(address, callback) {
            const xhr = new env.XMLHttpRequest();
            xhr.open('GET', 'https://' + address + ':8443/v1/hub/status');
            xhr.timeout = 8000;
            xhr.onload = () => callback(null, { status: xhr.status });
            xhr.onerror = () => callback({ code: 'BROWSER_HTTPS', message: 'Browser HTTPS failed as expected: certificate or CORS.' });
            xhr.ontimeout = () => callback({ code: 'TIMEOUT', message: 'Browser HTTPS timed out.' });
            xhr.send();
        }

        // Stops the service (if running) and exits. Returns true: the app is closing.
        function quit() {
            let done = false;
            const exit = () => {
                if (done) return;
                done = true;
                tizen.application.getCurrentApplication().exit();
            };
            if (remotePort()) {
                call(CMD.QUIT, null, 1000, exit);
                setTimeout(exit, 1200);
            } else {
                exit();
            }
            return true;
        }

        return {
            preview: false,
            tokenStoreName: 'Tizen KeyManager',
            sampleInventory: null,
            call,
            credentials: createCredentialStore(tizen),
            loadSettings,
            saveSettings,
            directHttpsTest,
            quit
        };
    }

    return { create, STORAGE_KEY };
}));
