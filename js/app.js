/* DirigeraJS UI — ES5 only, for the Tizen 5 TV web runtime. */
(function () {
    'use strict';

    var SERVICE_APP_NAME = 'HubService';
    var SERVICE_PORT = 'DIRIGERA_SERVICE';
    var UI_PORT = 'DIRIGERA_UI';
    var STORAGE_KEY = 'dirigerajs.state';
    var KEY = { LEFT: 37, UP: 38, RIGHT: 39, DOWN: 40, ENTER: 13, BACK: 10009, ESC: 27, IME_DONE: 65376, IME_CANCEL: 65385 };

    var state = loadState();       // {address, fingerprint, token}
    var proposed = null;           // {address, fingerprint} awaiting trust
    var hubs = [];                 // scan results
    var serviceInfo = null;
    var pairStarted = 0;           // ms timestamp of the pending pairing window
    var inventory = null;
    var busy = false;
    var focus = 0;
    var rows = [];
    var forgetArmedUntil = 0;
    var editing = false;
    var nextRequestId = 1;
    var waiting = {};              // request id -> {callback, timer}
    var uiPort = null;

    // ---------- storage ----------

    function loadState() {
        try {
            var saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
            return {
                address: validAddress(saved.address) ? saved.address : '',
                fingerprint: /^[0-9A-F]{64}$/.test(saved.fingerprint || '') ? saved.fingerprint : null,
                token: typeof saved.token === 'string' && saved.token ? saved.token : null
            };
        } catch (error) {
            return { address: '', fingerprint: null, token: null };
        }
    }

    function saveState() {
        if (!state.fingerprint) state.token = null;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    }

    function validAddress(value) {
        var match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(value || '');
        if (!match) return false;
        for (var i = 1; i <= 4; i++) if (parseInt(match[i], 10) > 255) return false;
        return true;
    }

    // ---------- log + rendering ----------

    function log(text, kind) {
        var list = document.getElementById('log');
        var item = document.createElement('li');
        var now = new Date();
        item.textContent = pad(now.getHours()) + ':' + pad(now.getMinutes()) + ':' + pad(now.getSeconds()) + '  ' + text;
        if (kind) item.className = kind;
        list.insertBefore(item, list.firstChild);
        while (list.childNodes.length > 60) list.removeChild(list.lastChild);
        if (window.console) console.log('[DirigeraJS] ' + text);
    }

    function pad(n) { return n < 10 ? '0' + n : String(n); }

    function groupFingerprint(value) {
        return value ? value.match(/.{1,4}/g).join(' ') : '—';
    }

    function buildRows() {
        var list = [];
        list.push({ id: 'service', title: 'Background service: start / info',
            detail: serviceInfo ? 'Node ' + serviceInfo.node + ' · OpenSSL ' + serviceInfo.openssl : 'Not contacted yet' });
        list.push({ id: 'scan', title: 'Scan network for hub (mDNS)', detail: '_ihsp._tcp and _dirigera._tcp, 4 seconds' });
        hubs.forEach(function (hub) {
            list.push({ id: 'pick', hub: hub, title: '  Use ' + hub.address + ':' + hub.port, detail: hub.name + ' (' + hub.service + ')' });
        });
        list.push({ id: 'address', title: 'Hub IPv4 address', input: true, detail: 'OK to edit with the TV keyboard' });
        list.push({ id: 'direct', title: 'Browser-only HTTPS test (no service)', detail: 'Expected to fail: hub certificate is self-signed' });
        list.push({ id: 'status', title: 'Check hub status via service', detail: state.fingerprint ? 'Pinned certificate is enforced' : 'Shows the certificate fingerprint' });
        list.push({ id: 'trust', title: 'Trust shown fingerprint', enabled: !!proposed,
            detail: proposed ? groupFingerprint(proposed.fingerprint).slice(0, 39) + '…' : 'Check status first' });
        list.push({ id: 'pairBegin', title: 'Pair: start', enabled: !!state.fingerprint, detail: 'Then press the action button on the hub' });
        list.push({ id: 'pairComplete', title: 'Pair: complete', enabled: pairStarted > 0,
            detail: pairStarted ? 'Within 60 s of starting' : 'Start pairing first' });
        list.push({ id: 'inventory', title: 'Read rooms, devices and scenes', enabled: !!state.token,
            detail: state.token ? 'Uses the saved token' : 'Pair first' });
        list.push({ id: 'forget', title: Date.now() < forgetArmedUntil ? 'Press OK again to forget' : 'Forget certificate and pairing',
            enabled: !!(state.fingerprint || state.token), detail: 'Clears the pin and token on this TV' });
        list.push({ id: 'exit', title: 'Exit', detail: 'Also stops the background service' });
        return list;
    }

    function render() {
        if (editing) { renderDetails(); return; } // do not destroy the input while the keyboard is open
        rows = buildRows();
        if (focus >= rows.length) focus = rows.length - 1;
        var container = document.getElementById('rows');
        var keepInput = document.getElementById('address-input');
        var typed = keepInput ? keepInput.value : state.address;
        container.innerHTML = '';
        rows.forEach(function (row, index) {
            var item = document.createElement('li');
            if (index === focus) item.className = 'focused';
            if (row.enabled === false) item.className += ' disabled';
            var title = document.createElement('div');
            title.className = 'title';
            title.textContent = row.title;
            item.appendChild(title);
            if (row.input) {
                var input = document.createElement('input');
                input.id = 'address-input';
                input.type = 'text';
                input.value = typed;
                input.placeholder = '192.168.1.20';
                input.addEventListener('keydown', onInputKey);
                input.addEventListener('blur', function () { editing = false; });
                item.appendChild(input);
            }
            if (row.detail) {
                var detail = document.createElement('div');
                detail.className = 'detail';
                detail.textContent = row.detail;
                item.appendChild(detail);
            }
            container.appendChild(item);
            if (index === focus && item.scrollIntoView) item.scrollIntoView(false);
        });
        renderDetails();
    }

    function renderDetails() {
        var lines = [];
        lines.push('Hub address:   ' + (state.address || 'not set'));
        lines.push('Pinned cert:   ' + groupFingerprint(state.fingerprint));
        lines.push('Token saved:   ' + (state.token ? 'yes' : 'no'));
        if (proposed) lines.push('\nSeen cert (' + proposed.address + '):\n' + groupFingerprint(proposed.fingerprint));
        if (serviceInfo) {
            lines.push('\nService: Node ' + serviceInfo.node + ', OpenSSL ' + serviceInfo.openssl + ', V8 ' + serviceInfo.v8);
            lines.push('TV IPv4: ' + (serviceInfo.interfaces.join(', ') || 'none'));
        }
        if (inventory) {
            lines.push('\nRooms (' + inventory.rooms.length + '): ' + inventory.rooms.join(', '));
            lines.push('Devices (' + inventory.devices.length + '): ' + inventory.devices.slice(0, 12).join(', ') +
                (inventory.devices.length > 12 ? ', …' : ''));
            lines.push('Scenes (' + inventory.scenes.length + '): ' + inventory.scenes.join(', '));
        }
        document.getElementById('details').textContent = lines.join('\n');
        document.getElementById('summary').textContent = busy ? 'Working…' : (state.token ? 'Paired' : state.fingerprint ? 'Certificate pinned' : 'Not paired');
    }

    // ---------- service messaging ----------

    function packageId() {
        try { return tizen.application.getCurrentApplication().appInfo.packageId; } catch (error) { return 'DrgTzJS001'; }
    }

    function serviceId() { return packageId() + '.' + SERVICE_APP_NAME; }

    function openUiPort() {
        if (uiPort) return true;
        try {
            uiPort = tizen.messageport.requestLocalMessagePort(UI_PORT);
            uiPort.addMessagePortListener(function (data) {
                for (var i = 0; i < data.length; i++) {
                    if (data[i].key !== 'reply') continue;
                    var message;
                    try { message = JSON.parse(data[i].value); } catch (error) { continue; }
                    var entry = waiting[message.id];
                    if (!entry) continue;
                    delete waiting[message.id];
                    clearTimeout(entry.timer);
                    entry.callback(message.ok ? null : message.error, message.result);
                }
            });
            return true;
        } catch (error) {
            log('Message port unavailable: ' + error.name + ': ' + error.message, 'error');
            return false;
        }
    }

    function remotePort() {
        try { return tizen.messageport.requestRemoteMessagePort(serviceId(), SERVICE_PORT); } catch (error) { return null; }
    }

    function launchService(callback) {
        var started = Date.now();
        log('Launching service ' + serviceId() + '…');
        try {
            tizen.application.launchAppControl(
                new tizen.ApplicationControl('http://tizen.org/appcontrol/operation/service'),
                serviceId(),
                function () { waitForPort(); },
                function (error) {
                    callback({ code: error.name, message: 'Service could not start: ' + error.message +
                        '. This TV or signing certificate may not allow web service apps.' });
                });
        } catch (error) {
            callback({ code: error.name, message: 'launchAppControl failed: ' + error.message });
        }
        function waitForPort() {
            var port = remotePort();
            if (port) { log('Service is listening after ' + (Date.now() - started) + ' ms', 'ok'); return callback(null, port); }
            if (Date.now() - started > 8000) return callback({ code: 'NO_PORT', message: 'Service started but its message port never appeared.' });
            setTimeout(waitForPort, 250);
        }
    }

    function call(cmd, args, timeoutMs, callback) {
        if (typeof tizen === 'undefined') return callback({ code: 'NO_TIZEN', message: 'Tizen APIs are not available (not running on a TV?).' });
        if (!openUiPort()) return callback({ code: 'NO_PORT', message: 'UI message port could not be opened.' });
        var port = remotePort();
        if (port) return send(port);
        launchService(function (error, launched) {
            if (error) return callback(error);
            send(launched);
        });

        function send(target) {
            var id = nextRequestId++;
            waiting[id] = {
                callback: callback,
                timer: setTimeout(function () {
                    delete waiting[id];
                    callback({ code: 'TIMEOUT', message: 'Service did not answer "' + cmd + '" within ' + timeoutMs / 1000 + ' s.' });
                }, timeoutMs)
            };
            try {
                target.sendMessage([{ key: 'request', value: JSON.stringify({ id: id, cmd: cmd, args: args || {} }) }], uiPort);
            } catch (error) {
                clearTimeout(waiting[id].timer);
                delete waiting[id];
                callback({ code: error.name, message: 'Sending to service failed: ' + error.message });
            }
        }
    }

    // ---------- actions ----------

    function run(label, cmd, args, timeoutMs, onSuccess) {
        busy = true;
        renderDetails();
        log(label + '…');
        call(cmd, args, timeoutMs, function (error, result) {
            busy = false;
            if (error) {
                log(label + ' failed [' + error.code + ']: ' + error.message, 'error');
                if (error.code === 'CERT_CHANGED' && error.fingerprint) {
                    proposed = { address: args.address, fingerprint: error.fingerprint };
                    log('New certificate: ' + groupFingerprint(error.fingerprint), 'error');
                }
                if (error.code === 'UNAUTHORIZED') { state.token = null; saveState(); }
            } else {
                onSuccess(result);
            }
            render();
        });
    }

    function currentAddress() {
        var input = document.getElementById('address-input');
        var value = (input ? input.value : state.address || '').replace(/\s+/g, '');
        return value;
    }

    function requireAddress() {
        var address = currentAddress();
        if (!validAddress(address)) { log('Enter a valid IPv4 address first.', 'error'); return null; }
        if (address !== state.address) {
            state.address = address;
            state.fingerprint = null;
            state.token = null;
            proposed = null;
            pairStarted = 0;
            inventory = null;
            saveState();
            log('Hub address set to ' + address + ' (previous pin cleared)');
        }
        return address;
    }

    function hubArgs(extra) {
        var args = { address: state.address, fingerprint: state.fingerprint };
        if (extra) for (var key in extra) if (extra.hasOwnProperty(key)) args[key] = extra[key];
        return args;
    }

    function directTest() {
        var address = requireAddress();
        if (!address) return;
        log('Browser XHR GET https://' + address + ':8443/v1/hub/status …');
        var xhr = new XMLHttpRequest();
        var startedAt = Date.now();
        xhr.open('GET', 'https://' + address + ':8443/v1/hub/status');
        xhr.timeout = 8000;
        xhr.onload = function () {
            log('Browser XHR got HTTP ' + xhr.status + ' in ' + (Date.now() - startedAt) + ' ms (certificate was accepted!)', 'ok');
        };
        xhr.onerror = function () {
            log('Browser XHR failed after ' + (Date.now() - startedAt) + ' ms (as expected: self-signed certificate or CORS).', 'error');
        };
        xhr.ontimeout = function () { log('Browser XHR timed out.', 'error'); };
        xhr.send();
    }

    function activate(row) {
        if (row.enabled === false) return;
        if (busy && row.id !== 'exit') { log('Busy, please wait.'); return; }
        switch (row.id) {
            case 'service':
                return run('Service info', 'info', null, 12000, function (info) {
                    serviceInfo = info;
                    log('Service: Node ' + info.node + ', OpenSSL ' + info.openssl + ', ' + info.platform +
                        ', Buffer.from ' + (info.features.bufferFrom ? 'yes' : 'no'), 'ok');
                });
            case 'scan':
                return run('mDNS scan', 'scan', { timeoutMs: 4000 }, 15000, function (result) {
                    hubs = result.hubs;
                    result.notes.forEach(function (note) { log('  scan: ' + note); });
                    log('Scan found ' + hubs.length + ' hub(s)' + (hubs.length ? '' : '; enter the IP manually.'), hubs.length ? 'ok' : 'error');
                });
            case 'pick':
                document.getElementById('address-input').value = row.hub.address;
                if (row.hub.port !== 8443) log('Note: service advertises port ' + row.hub.port + '; the app uses 8443.');
                requireAddress();
                return render();
            case 'address':
                var input = document.getElementById('address-input');
                editing = true;
                input.focus();
                return;
            case 'direct':
                return directTest();
            case 'status':
                if (!requireAddress()) return;
                return run('Hub status', 'status', hubArgs(), 15000, function (status) {
                    log('Hub OK: API ' + status.apiVersion + (status.model ? ', ' + status.model : '') +
                        (status.firmware ? ', firmware ' + status.firmware : ''), 'ok');
                    log('Certificate SHA-256: ' + groupFingerprint(status.fingerprint), 'ok');
                    if (!state.fingerprint) {
                        proposed = { address: state.address, fingerprint: status.fingerprint };
                        log('Compare it with a trusted reading, then choose "Trust shown fingerprint".');
                    }
                });
            case 'trust':
                if (proposed.address !== state.address) { log('Fingerprint was seen for another address; check status again.', 'error'); proposed = null; return render(); }
                state.fingerprint = proposed.fingerprint;
                state.token = null;
                proposed = null;
                saveState();
                log('Certificate pinned.', 'ok');
                return render();
            case 'pairBegin':
                return run('Pairing start', 'pairBegin', hubArgs(), 15000, function (result) {
                    pairStarted = Date.now();
                    log('Press the action button on the hub now, then choose "Pair: complete" within ' +
                        result.expiresInSeconds + ' s.', 'ok');
                    setTimeout(function () {
                        if (pairStarted && Date.now() - pairStarted >= 60000) { pairStarted = 0; render(); }
                    }, 60500);
                });
            case 'pairComplete':
                return run('Pairing complete', 'pairComplete', hubArgs(), 15000, function (result) {
                    state.token = result.token;
                    pairStarted = 0;
                    saveState();
                    log('Paired. Token saved (' + result.token.length + ' chars).', 'ok');
                });
            case 'inventory':
                return run('Inventory', 'inventory', hubArgs({ token: state.token }), 30000, function (result) {
                    inventory = result;
                    log('Inventory: ' + result.rooms.length + ' rooms, ' + result.devices.length + ' devices, ' +
                        result.scenes.length + ' scenes', 'ok');
                });
            case 'forget':
                if (Date.now() >= forgetArmedUntil) {
                    forgetArmedUntil = Date.now() + 5000;
                    setTimeout(render, 5100);
                    return render();
                }
                forgetArmedUntil = 0;
                state.fingerprint = null;
                state.token = null;
                proposed = null;
                inventory = null;
                pairStarted = 0;
                saveState();
                log('Certificate pin and token cleared.', 'ok');
                return render();
            case 'exit':
                return exitApp();
        }
    }

    function exitApp() {
        var done = false;
        function quit() {
            if (done) return;
            done = true;
            try { tizen.application.getCurrentApplication().exit(); } catch (error) { window.close(); }
        }
        if (typeof tizen !== 'undefined' && remotePort()) {
            call('quit', null, 1000, quit);
            setTimeout(quit, 1200);
        } else {
            quit();
        }
    }

    // ---------- keys ----------

    function onInputKey(event) {
        var code = event.keyCode;
        if (code === KEY.ENTER || code === KEY.IME_DONE) {
            event.preventDefault();
            event.stopPropagation();
            event.target.blur();
            editing = false;
            var value = currentAddress();
            if (value && !validAddress(value)) log('"' + value + '" is not a valid IPv4 address.', 'error');
            else if (value) requireAddress();
            render();
        } else if (code === KEY.IME_CANCEL || code === KEY.BACK || code === KEY.ESC) {
            event.preventDefault();
            event.stopPropagation();
            event.target.value = state.address;
            event.target.blur();
            editing = false;
            render();
        }
    }

    document.addEventListener('keydown', function (event) {
        if (editing) return; // the input handles its own keys
        switch (event.keyCode) {
            case KEY.UP:
                focus = (focus + rows.length - 1) % rows.length;
                render();
                break;
            case KEY.DOWN:
                focus = (focus + 1) % rows.length;
                render();
                break;
            case KEY.ENTER:
                activate(rows[focus]);
                break;
            case KEY.BACK:
            case KEY.ESC:
                exitApp();
                break;
            default:
                return;
        }
        event.preventDefault();
    });

    window.addEventListener('load', function () {
        render();
        log('UI started. ' + navigator.userAgent.replace(/^.*?(Chrome\/[\d.]+).*$/, '$1'));
        if (typeof tizen === 'undefined') {
            log('Tizen APIs missing: the service tests only work on the TV.', 'error');
            return;
        }
        activate(rows[0]); // contact the service right away to show its Node version
    });
}());
