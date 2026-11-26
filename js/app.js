/* DIRIGERA TV UI. ES5 for the Tizen 5 web runtime. */
(function () {
    'use strict';

    var Model = window.DirigeraModel;
    var Protocol = window.DirigeraProtocol;
    var CMD = Protocol.COMMANDS;
    var STORAGE_KEY = 'dirigerajs.state';
    var PREVIEW_KEY = 'dirigerajs.preview.settings';
    var PREVIEW = typeof tizen === 'undefined';
    var SAMPLE_PIN = new Array(65).join('A');
    var SAMPLE_ADDRESS = '192.0.2.10';
    var SAMPLE_INVENTORY = {
        rooms: ['Living room', 'Kitchen'],
        devices: ['Floor lamp · light', 'Ceiling light · light', 'Temperature sensor · sensor'],
        scenes: ['Evening', 'Bright']
    };
    var KEY = { LEFT: 37, UP: 38, RIGHT: 39, DOWN: 40, ENTER: 13,
        BACK: 10009, ESC: 27, IME_DONE: 65376, IME_CANCEL: 65385 };
    var TABS = ['home', 'settings', 'dirigera'];
    var state = loadState();
    var credentials = PREVIEW ? null : window.DirigeraCredentialStore(tizen);
    var credentialReady = PREVIEW;
    var page = 'home';
    var region = 'tabs';
    var tabIndex = 0;
    var rowIndex = 0;
    var rows = [];
    var editing = null;
    var busy = false;
    var hubs = [];
    var proposed = null;
    var pairStarted = 0;
    var pairGeneration = 0;
    var inventory = PREVIEW ? SAMPLE_INVENTORY : null;
    var serviceInfo = null;
    var forgetArmedUntil = 0;
    var logs = [];
    var nextRequestId = 1;
    var waiting = {};
    var uiPort = null;
    var serviceReachable = null;   // last heartbeat result: null (unknown), true, false

    function loadState() {
        var saved = {};
        try { saved = JSON.parse(localStorage.getItem(PREVIEW ? PREVIEW_KEY : STORAGE_KEY) || '{}'); }
        catch (error) { saved = {}; }
        saved = Model.normalize(saved);
        if (PREVIEW) {
            saved.address = SAMPLE_ADDRESS;
            saved.fingerprint = SAMPLE_PIN;
            saved.token = 'sample-token';
        }
        return saved;
    }

    function saveState() {
        try {
            if (PREVIEW) localStorage.setItem(PREVIEW_KEY, JSON.stringify({ location: state.location, wallpaper: state.wallpaper }));
            else localStorage.setItem(STORAGE_KEY, JSON.stringify(Model.publicState(state)));
        } catch (error) {
            if (!PREVIEW) try { localStorage.removeItem(STORAGE_KEY); } catch (removeError) { /* no recovery */ }
            notice('Settings could not be saved on this device.', 'error');
        }
    }

    function el(tag, className, text) {
        var node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }

    function notice(text, kind) {
        logs.unshift({ text: text, kind: kind || '', at: new Date() });
        if (logs.length > 60) logs.pop();
        var toast = document.getElementById('toast');
        if (toast) toast.textContent = text;
        renderLog();
        if (window.console) console.log('[DirigeraJS] ' + text);
    }

    function renderLog() {
        var list = document.getElementById('log');
        if (!list) return;
        list.innerHTML = '';
        logs.forEach(function (entry) {
            var time = entry.at;
            var stamp = pad(time.getHours()) + ':' + pad(time.getMinutes()) + ':' + pad(time.getSeconds());
            list.appendChild(el('li', entry.kind, stamp + '  ' + entry.text));
        });
    }

    function pad(value) { return value < 10 ? '0' + value : String(value); }
    function grouped(pin) { return pin ? pin.match(/.{1,4}/g).join(' ') : 'Not trusted'; }

    function selectTab(index) {
        tabIndex = index;
        page = TABS[index];
        region = 'tabs';
        rowIndex = 0;
        render();
    }

    function buildRows() {
        var list = [];
        if (page === 'settings') {
            list.push({ id: 'location', title: 'Location', detail: state.location || 'Not set · for a future weather widget' });
            list.push({ id: 'wallpaper:midnight', title: 'Midnight wallpaper', detail: state.wallpaper === 'midnight' ? 'Selected' : 'Dark blue and charcoal' });
            list.push({ id: 'wallpaper:ocean', title: 'Ocean wallpaper', detail: state.wallpaper === 'ocean' ? 'Selected' : 'Deep blue' });
            list.push({ id: 'wallpaper:forest', title: 'Forest wallpaper', detail: state.wallpaper === 'forest' ? 'Selected' : 'Deep green' });
            list.push({ id: 'placeholder', title: 'Room preferences', detail: 'Coming in a later release', disabled: true });
            list.push({ id: 'placeholder', title: 'Accessory preferences', detail: 'Coming in a later release', disabled: true });
        } else if (page === 'dirigera') {
            list.push({ id: 'scan', title: 'Find DIRIGERA hub', detail: 'Search the network with mDNS' });
            hubs.forEach(function (hub) {
                list.push({ id: 'pick', hub: hub, title: 'Use ' + hub.address, detail: hub.name + ' · ' + hub.service });
            });
            list.push({ id: 'address', title: 'Hub IPv4 address', detail: state.address || 'Enter manually' });
            list.push({ id: 'status', title: 'Check hub and certificate', detail: state.fingerprint ? 'Trusted certificate is enforced' : 'Shows the certificate fingerprint' });
            list.push({ id: 'trust', title: 'Trust shown certificate', detail: proposed ? grouped(proposed.fingerprint) : 'Check the hub first', disabled: !proposed });
            list.push({ id: 'pairBegin', title: 'Start pairing', detail: 'The app waits for the hub button automatically', disabled: !state.fingerprint || !credentialReady || !!pairStarted });
            if (pairStarted) list.push({ id: 'pairCancel', title: 'Cancel pairing', detail: 'Stop waiting for the hub button' });
            list.push({ id: 'inventory', title: 'Refresh rooms, devices and scenes', detail: state.token ? 'Read from the hub' : 'Pair first', disabled: !state.token || !credentialReady });
            if (inventory) {
                addInventoryRows(list, 'Rooms', inventory.rooms);
                addInventoryRows(list, 'Devices', inventory.devices);
                addInventoryRows(list, 'Scenes', inventory.scenes);
            }
            list.push({ id: 'forget', title: Date.now() < forgetArmedUntil ? 'Press OK again to forget pairing' : 'Forget pairing',
                detail: 'Clears the certificate and token', disabled: !state.fingerprint && !state.token });
            list.push({ id: 'diagnostics', title: 'Diagnostics', detail: 'Service information and test log' });
        } else if (page === 'diagnostics') {
            list.push({ id: 'service', title: 'Check background service', detail: 'Node, OpenSSL and network interfaces' });
            list.push({ id: 'direct', title: 'Browser-only HTTPS test', detail: 'Expected to fail on the TV because of the hub certificate or CORS' });
            list.push({ id: 'return', title: 'Return to Dirigera', detail: 'Back also returns' });
        }
        return list;
    }

    function addInventoryRows(list, heading, names) {
        list.push({ id: 'heading', title: heading + ' (' + names.length + ')', disabled: true });
        if (!names.length) list.push({ id: 'inventoryItem', title: 'None found', disabled: true });
        names.forEach(function (name) { list.push({ id: 'inventoryItem', title: name, detail: heading.slice(0, -1), disabled: true }); });
    }

    function heading(title, subtitle) {
        var target = document.getElementById('page-heading');
        target.innerHTML = '';
        if (title) target.appendChild(el('h1', '', title));
        if (subtitle) target.appendChild(el('p', '', subtitle));
    }

    function render(force) {
        if (editing && !force) return;
        document.body.className = 'wallpaper-' + state.wallpaper;
        document.getElementById('mode').textContent = PREVIEW ? 'SAMPLE DATA · BROWSER PREVIEW' :
            (pairStarted ? 'PAIRING' : state.token ? 'PAIRED' : 'NOT PAIRED');
        var tabs = document.getElementById('tabs');
        tabs.innerHTML = '';
        TABS.forEach(function (name, index) {
            var tab = el('button', 'tab' + (tabIndex === index ? ' selected' : '') +
                (region === 'tabs' && tabIndex === index ? ' focused' : ''), name.charAt(0).toUpperCase() + name.slice(1));
            tab.type = 'button';
            tab.addEventListener('click', function () { selectTab(index); });
            tabs.appendChild(tab);
        });
        var content = document.getElementById('content');
        content.innerHTML = '';
        if (page === 'home') {
            heading('', '');
            content.appendChild(el('div', 'home-blank'));
        } else {
            if (page === 'settings') heading('Home settings', 'Preferences for the future home screen');
            else if (page === 'dirigera') heading('DIRIGERA hub', 'Connect, pair, and browse hub inventory');
            else heading('Diagnostics', 'Connectivity details and test results');
            rows = buildRows();
            if (rowIndex >= rows.length) rowIndex = rows.length - 1;
            var layout = el('div', 'layout');
            var list = el('div', 'rows');
            rows.forEach(function (row, index) {
                var item = el('div', 'row' + (region === 'content' && rowIndex === index ? ' focused' : '') +
                    (row.disabled ? ' disabled' : ''));
                item.setAttribute('role', 'button');
                item.appendChild(el('span', 'title', row.title));
                if (row.detail) item.appendChild(el('span', 'detail', row.detail));
                if (editing === row.id && (row.id === 'location' || row.id === 'address')) {
                    var input = el('input');
                    input.id = 'entry';
                    input.type = 'text';
                    input.value = row.id === 'location' ? state.location : state.address;
                    input.maxLength = row.id === 'location' ? 80 : 15;
                    input.placeholder = row.id === 'location' ? 'City, country (optional)' : '192.0.2.10';
                    input.addEventListener('keydown', onInputKey);
                    input.addEventListener('blur', function () { if (editing) finishEdit(false); });
                    item.appendChild(input);
                }
                item.addEventListener('click', function (event) {
                    if (event.target.tagName === 'INPUT') return;
                    region = 'content';
                    rowIndex = index;
                    if (!row.disabled) activate(row);
                    else render();
                });
                list.appendChild(item);
            });
            layout.appendChild(list);
            layout.appendChild(renderPanel());
            content.appendChild(layout);
            if (editing) document.getElementById('entry').focus();
            else if (region === 'content') scrollFocused();
        }
        document.getElementById('hint').textContent = editing ? 'OK: save · Back: cancel' :
            page === 'diagnostics' ? 'Up/Down: move · OK: select · Back: Dirigera' :
            'Left/Right: menu · Down: choices · OK: select · Back: menu / exit';
        if (region === 'tabs' && tabs.children[tabIndex] && tabs.children[tabIndex].scrollIntoView)
            tabs.children[tabIndex].scrollIntoView(true);
        renderLog();
    }

    function renderPanel() {
        var panel = el('section', 'panel');
        if (page === 'settings') {
            panel.appendChild(el('h2', '', 'Home preview'));
            panel.appendChild(el('p', '', 'Wallpaper: ' + state.wallpaper.charAt(0).toUpperCase() + state.wallpaper.slice(1)));
            panel.appendChild(el('p', 'muted', 'Location: ' + (state.location || 'Not set')));
            panel.appendChild(el('p', 'muted', 'Weather and widgets will be added later.'));
        } else if (page === 'dirigera') {
            panel.appendChild(el('h2', '', 'Connection'));
            panel.appendChild(el('p', 'status', state.token ? 'Paired' : state.fingerprint ? 'Certificate trusted · pair next' : 'Not paired'));
            if (pairStarted) panel.appendChild(el('p', 'status',
                'Press the action button on your DIRIGERA hub. Pairing completes automatically.'));
            panel.appendChild(el('p', '', 'Hub: ' + (state.address || 'Not selected')));
            panel.appendChild(el('p', 'fingerprint', 'SHA-256: ' + grouped(state.fingerprint)));
            if (proposed) panel.appendChild(el('p', 'fingerprint', 'Seen certificate: ' + grouped(proposed.fingerprint)));
            if (inventory) {
                panel.appendChild(el('h2', '', 'Inventory'));
                panel.appendChild(el('p', '', inventory.rooms.length + ' rooms · ' + inventory.devices.length +
                    ' devices · ' + inventory.scenes.length + ' scenes'));
                panel.appendChild(el('p', 'muted', 'Scroll through the lists on the left.'));
            }
        } else {
            panel.appendChild(el('h2', '', 'Service'));
            panel.appendChild(el('p', '', serviceInfo ? 'Node ' + serviceInfo.node + ' · OpenSSL ' + serviceInfo.openssl : 'Not contacted yet'));
            panel.appendChild(el('p', 'muted', serviceInfo ? 'TV IPv4: ' + (serviceInfo.interfaces.join(', ') || 'none') : 'Run service check to view details.'));
            panel.appendChild(el('p', 'muted', 'Browser engine: ' + browserEngine()));
            panel.appendChild(el('h2', '', 'Log'));
            var log = el('ol', 'log');
            log.id = 'log';
            panel.appendChild(log);
        }
        return panel;
    }

    function browserEngine() {
        var match = /Chrome\/([\d.]+)/.exec(navigator.userAgent || '');
        return match ? 'Chrome ' + match[1] : (navigator.userAgent || 'unknown');
    }

    function scrollFocused() {
        var focused = document.querySelector('.row.focused');
        if (focused && focused.scrollIntoView) focused.scrollIntoView(false);
    }

    function packageId() {
        try { return tizen.application.getCurrentApplication().appInfo.packageId; }
        catch (error) { return Protocol.DEFAULT_PACKAGE_ID; }
    }
    function serviceId() { return Protocol.serviceAppId(packageId()); }
    function remotePort() {
        try { return tizen.messageport.requestTrustedRemoteMessagePort(serviceId(), Protocol.SERVICE_PORT); }
        catch (error) { return null; }
    }
    function openUiPort() {
        if (uiPort) return true;
        try {
            uiPort = tizen.messageport.requestTrustedLocalMessagePort(Protocol.UI_PORT);
            uiPort.addMessagePortListener(function (data) {
                for (var i = 0; i < data.length; i++) {
                    if (data[i].key !== Protocol.REPLY_KEY) continue;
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
        } catch (error) { notice('Message port unavailable: ' + error.message, 'error'); return false; }
    }
    function launchService(callback) {
        var started = Date.now();
        try {
            tizen.application.launchAppControl(
                new tizen.ApplicationControl('http://tizen.org/appcontrol/operation/service'), serviceId(),
                function () { waitForPort(); },
                function (error) { callback({ code: error.name, message: 'Service could not start: ' + error.message }); });
        } catch (error) { callback({ code: error.name, message: 'Service launch failed: ' + error.message }); }
        function waitForPort() {
            var port = remotePort();
            if (port) return callback(null, port);
            if (Date.now() - started > 8000) return callback({ code: 'NO_PORT', message: 'Service port did not appear.' });
            setTimeout(waitForPort, 250);
        }
    }
    function sampleCall(cmd, args, callback) {
        setTimeout(function () {
            if (cmd === CMD.INFO) return callback(null, { node: 'sample', openssl: 'sample', interfaces: ['sample network'], features: {} });
            if (cmd === CMD.SCAN) return callback(null, { hubs: [{ address: SAMPLE_ADDRESS, port: 8443, name: 'Sample DIRIGERA', service: '_ihsp._tcp' }], notes: ['Sample result; no network request made.'] });
            if (cmd === CMD.STATUS) return callback(null, { fingerprint: SAMPLE_PIN, apiVersion: 'sample', model: 'DIRIGERA preview' });
            if (cmd === CMD.PAIR_BEGIN) return callback(null, { expiresInSeconds: 60 });
            if (cmd === CMD.PAIR_WAIT) return callback(null, { token: 'sample-token' });
            if (cmd === CMD.INVENTORY) return callback(null, SAMPLE_INVENTORY);
            callback(null, {});
        }, 150);
    }
    function call(cmd, args, timeoutMs, callback) {
        if (PREVIEW) return sampleCall(cmd, args, callback);
        if (!openUiPort()) return callback({ code: 'NO_PORT', message: 'UI message port could not be opened.' });
        var port = remotePort();
        if (port) return send(port);
        launchService(function (error, launched) { if (error) callback(error); else send(launched); });
        function send(target) {
            var id = nextRequestId++;
            waiting[id] = {
                callback: callback,
                timer: setTimeout(function () {
                    delete waiting[id];
                    callback({ code: 'TIMEOUT', message: 'Service did not answer ' + cmd + ' within ' + timeoutMs / 1000 + ' seconds.' });
                }, timeoutMs)
            };
            try { target.sendMessage([{ key: Protocol.REQUEST_KEY, value: JSON.stringify({ id: id, cmd: cmd, args: args || {} }) }], uiPort); }
            catch (error) {
                clearTimeout(waiting[id].timer);
                delete waiting[id];
                callback({ code: error.name, message: 'Service send failed: ' + error.message });
            }
        }
    }

    function run(label, cmd, args, timeoutMs, onSuccess) {
        busy = true;
        notice(label + '…');
        call(cmd, args, timeoutMs, function (error, result) {
            busy = false;
            if (error) {
                notice(label + ' failed [' + error.code + ']: ' + error.message, 'error');
                if (error.code === 'CERT_CHANGED' && error.fingerprint)
                    proposed = { address: args.address, fingerprint: error.fingerprint };
                if (error.code === 'UNAUTHORIZED') {
                    if (!PREVIEW) {
                        var clearError = credentials.clear();
                        if (clearError) notice('Could not remove rejected token: ' + clearError.message, 'error');
                    }
                    state.token = null; inventory = null; saveState();
                }
            } else onSuccess(result);
            render();
        });
    }
    function hubArgs(extra) {
        var args = { address: state.address, fingerprint: state.fingerprint };
        if (extra) for (var key in extra) if (Object.prototype.hasOwnProperty.call(extra, key)) args[key] = extra[key];
        return args;
    }
    function requireAddress() {
        if (Model.validAddress(state.address)) return true;
        notice('Enter a valid hub IPv4 address first.', 'error');
        return false;
    }
    function setAddress(address) {
        if (address === state.address) return true;
        if (!PREVIEW) {
            var clearError = credentials.clear();
            if (clearError) { notice('Could not clear saved pairing: ' + clearError.message, 'error'); return false; }
        }
        state.address = address;
        state.fingerprint = null;
        state.token = null;
        proposed = null;
        pairStarted = 0;
        inventory = null;
        saveState();
        notice('Hub address updated; previous pairing cleared.');
        return true;
    }
    function activate(row) {
        if (row.disabled) return;
        if (!credentialReady && page === 'dirigera' && row.id !== 'diagnostics') {
            notice('Loading secure pairing data. Please wait.');
            return;
        }
        if (busy && row.id !== 'pairCancel') { notice('Please wait for the current operation.'); return; }
        if (row.id === 'location' || row.id === 'address') return startEdit(row.id);
        if (row.id.indexOf('wallpaper:') === 0) {
            state.wallpaper = row.id.split(':')[1]; saveState(); notice('Wallpaper saved.'); return render();
        }
        if (row.id === 'pick') {
            setAddress(row.hub.address);
            if (row.hub.port !== 8443) notice('Hub advertises port ' + row.hub.port + '; this app uses 8443.');
            return render();
        }
        if (row.id === 'scan') return run('Hub discovery', CMD.SCAN, { timeoutMs: 4000 }, 15000, function (result) {
            hubs = result.hubs;
            notice('Found ' + hubs.length + ' hub(s).' + (hubs.length ? '' : ' Enter the IP manually.'), hubs.length ? 'ok' : 'error');
            result.notes.forEach(function (note) { notice('Scan: ' + note); });
        });
        if (row.id === 'status') {
            if (!requireAddress()) return;
            return run('Hub status', CMD.STATUS, hubArgs(), 15000, function (status) {
                notice('Hub API ' + status.apiVersion + (status.model ? ' · ' + status.model : ''), 'ok');
                if (!state.fingerprint) {
                    proposed = { address: state.address, fingerprint: status.fingerprint };
                    notice('Compare the shown SHA-256 fingerprint with a trusted reading before accepting it.');
                }
            });
        }
        if (row.id === 'trust') {
            if (!proposed || proposed.address !== state.address) return notice('Check this hub again before trusting its certificate.', 'error');
            if (!PREVIEW) {
                var trustClearError = credentials.clear();
                if (trustClearError) return notice('Could not clear saved pairing: ' + trustClearError.message, 'error');
            }
            state.fingerprint = proposed.fingerprint;
            state.token = null;
            proposed = null;
            saveState();
            notice('Certificate trusted.', 'ok');
            return render();
        }
        if (row.id === 'pairBegin') return run('Pairing start', CMD.PAIR_BEGIN, hubArgs(), 15000, function (result) {
            pairStarted = Date.now();
            notice('Press the action button on your DIRIGERA hub. Waiting up to ' + result.expiresInSeconds + ' seconds…', 'ok');
            waitForPair();
        });
        if (row.id === 'pairCancel') {
            pairGeneration++;
            pairStarted = 0;
            busy = false;
            call(CMD.PAIR_CANCEL, null, 5000, function () {});
            notice('Pairing cancelled.');
            return render();
        }
        if (row.id === 'inventory') return run('Inventory', CMD.INVENTORY, hubArgs({ token: state.token }), 30000, function (result) {
            inventory = result;
            notice('Loaded ' + result.rooms.length + ' rooms, ' + result.devices.length + ' devices and ' + result.scenes.length + ' scenes.', 'ok');
        });
        if (row.id === 'forget') {
            if (Date.now() >= forgetArmedUntil) {
                forgetArmedUntil = Date.now() + 5000;
                setTimeout(render, 5100);
                return render();
            }
            forgetArmedUntil = 0;
            if (!PREVIEW) {
                var forgetError = credentials.clear();
                if (forgetError) return notice('Could not remove saved token: ' + forgetError.message, 'error');
            }
            state.fingerprint = null; state.token = null;
            proposed = null; pairStarted = 0; inventory = null;
            saveState(); notice('Pairing forgotten.', 'ok'); return render();
        }
        if (row.id === 'diagnostics') { page = 'diagnostics'; rowIndex = 0; region = 'content'; return render(); }
        if (row.id === 'return') { page = 'dirigera'; rowIndex = 0; region = 'content'; return render(); }
        if (row.id === 'service') return run('Service info', CMD.INFO, null, 12000, function (info) {
            serviceInfo = info; notice('Service: Node ' + info.node + ', OpenSSL ' + info.openssl, 'ok');
        });
        if (row.id === 'direct') return directTest();
    }

    function waitForPair() {
        var generation = ++pairGeneration;
        busy = true;
        render();
        call(CMD.PAIR_WAIT, hubArgs(), 75000, function (error, result) {
            if (generation !== pairGeneration) return;
            pairStarted = 0;
            if (error) {
                busy = false;
                notice('Pairing failed [' + error.code + ']: ' + error.message, 'error');
                return render();
            }
            if (PREVIEW) {
                state.token = result.token;
                busy = false;
                notice('Sample pairing completed.', 'ok');
                return render();
            }
            credentials.save(result.token, function (saveError) {
                if (generation !== pairGeneration) return;
                busy = false;
                if (saveError) notice('Pairing succeeded, but secure token storage failed. Pair again: ' + saveError.message, 'error');
                else { state.token = result.token; notice('Paired. Token saved in Tizen KeyManager.', 'ok'); }
                render();
            });
        });
    }

    function directTest() {
        if (PREVIEW) return notice('Browser preview uses sample data; no hub request was sent.');
        if (!requireAddress()) return;
        var xhr = new XMLHttpRequest();
        xhr.open('GET', 'https://' + state.address + ':8443/v1/hub/status');
        xhr.timeout = 8000;
        xhr.onload = function () { notice('Browser HTTPS returned HTTP ' + xhr.status + '.', 'ok'); };
        xhr.onerror = function () { notice('Browser HTTPS failed as expected: certificate or CORS.', 'error'); };
        xhr.ontimeout = function () { notice('Browser HTTPS timed out.', 'error'); };
        xhr.send();
    }
    function startEdit(field) { editing = field; render(true); }
    function finishEdit(commit) {
        var field = editing;
        if (!field) return;
        var input = document.getElementById('entry');
        var value = input ? input.value.replace(/^\s+|\s+$/g, '') : '';
        editing = null;
        if (input) input.blur();
        if (commit) {
            if (field === 'address') {
                if (!Model.validAddress(value)) notice('Enter a valid IPv4 address.', 'error');
                else setAddress(value);
            } else {
                state.location = value.slice(0, 80);
                saveState();
                notice(state.location ? 'Location saved.' : 'Location cleared.', 'ok');
            }
        }
        render();
    }
    function onInputKey(event) {
        if (event.keyCode === KEY.ENTER || event.keyCode === KEY.IME_DONE) {
            event.preventDefault(); event.stopPropagation(); finishEdit(true);
        } else if (event.keyCode === KEY.BACK || event.keyCode === KEY.ESC || event.keyCode === KEY.IME_CANCEL) {
            event.preventDefault(); event.stopPropagation(); finishEdit(false);
        }
    }
    // Keeps the service alive while the UI runs (it exits after Protocol.ORPHAN_AFTER_MS of silence)
    // and relaunches it if it stopped, e.g. after the app was suspended in the background.
    function heartbeat() {
        call(CMD.PING, null, 5000, function (error) {
            var reachable = !error;
            if (reachable !== serviceReachable) {
                if (!reachable) notice('Hub service unreachable: ' + error.message, 'error');
                else if (serviceReachable === false) notice('Hub service available again.', 'ok');
                serviceReachable = reachable;
            }
        });
    }

    function exitApp() {
        if (PREVIEW) return notice('Browser preview stays open; use the browser tab to close it.');
        var done = false;
        function quit() { if (done) return; done = true; tizen.application.getCurrentApplication().exit(); }
        if (remotePort()) { call(CMD.QUIT, null, 1000, quit); setTimeout(quit, 1200); }
        else quit();
    }

    document.addEventListener('keydown', function (event) {
        if (editing) return;
        var code = event.keyCode;
        if (code === KEY.BACK || code === KEY.ESC) {
            var target = Model.backTarget(page, region);
            if (target === 'dirigera') { page = 'dirigera'; region = 'content'; rowIndex = 0; render(); }
            else if (target === 'tabs') { region = 'tabs'; render(); }
            else exitApp();
        } else if (region === 'tabs') {
            if (code === KEY.LEFT) selectTab(Model.move(tabIndex, -1, TABS.length));
            else if (code === KEY.RIGHT) selectTab(Model.move(tabIndex, 1, TABS.length));
            else if (code === KEY.DOWN && page !== 'home') { region = 'content'; rowIndex = 0; render(); }
            else if (code !== KEY.ENTER && code !== KEY.UP) return;
        } else if (code === KEY.UP) {
            if (rowIndex > 0) rowIndex--;
            else region = 'tabs';
            render();
        } else if (code === KEY.DOWN) {
            if (rowIndex < rows.length - 1) rowIndex++;
            render();
        } else if (code === KEY.LEFT) {
            region = 'tabs'; render();
        } else if (code === KEY.ENTER) activate(rows[rowIndex]);
        else return;
        event.preventDefault();
    });

    window.addEventListener('load', function () {
        render();
        notice(PREVIEW ? 'Browser preview: sample data only.' : 'App started.');
        if (!PREVIEW) {
            saveState(); // Remove any old plaintext token without importing it.
            credentials.load(function (error, token) {
                credentialReady = true;
                if (error) notice('Secure token storage unavailable; pair again: ' + error.message, 'error');
                else {
                    if (token && state.fingerprint && Model.validAddress(state.address)) state.token = token;
                    else if (token) {
                        var orphanError = credentials.clear();
                        if (orphanError) notice('Could not remove an orphaned token: ' + orphanError.message, 'error');
                    }
                }
                render();
            });
            call(CMD.INFO, null, 12000, function (error, info) {
                if (error) notice('Service check failed: ' + error.message, 'error');
                else { serviceInfo = info; notice('Hub service available.', 'ok'); }
                serviceReachable = !error;
                render();
            });
            setInterval(heartbeat, Protocol.HEARTBEAT_MS);
            document.addEventListener('visibilitychange', function () {
                if (!document.hidden) heartbeat(); // resumed from background: restart the service promptly
            });
        }
    });
}());
