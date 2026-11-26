/* DIRIGERA TV UI: rendering and remote-control navigation (Chrome 63).
   State and actions live in store.js; platform/* hides Tizen vs browser preview. */
(function () {
    'use strict';

    const { DirigeraModel: Model, DirigeraProtocol: Protocol, DirigeraStore, DirigeraTizenPlatform, DirigeraPreviewPlatform } = window;
    const KEY = { LEFT: 37, UP: 38, RIGHT: 39, DOWN: 40, ENTER: 13, BACK: 10009, ESC: 27, IME_DONE: 65376, IME_CANCEL: 65385 };
    const TABS = ['home', 'settings', 'dirigera'];
    const HEADINGS = {
        settings: ['Home settings', 'Preferences for the future home screen'],
        dirigera: ['DIRIGERA hub', 'Connect, pair, and browse hub inventory'],
        diagnostics: ['Diagnostics', 'Connectivity details and test results']
    };
    const WALLPAPER_DETAILS = { midnight: 'Dark blue and charcoal', ocean: 'Deep blue', forest: 'Deep green' };

    const platform = typeof tizen === 'undefined'
        ? DirigeraPreviewPlatform.create({ localStorage, setTimeout })
        : DirigeraTizenPlatform.create({ tizen, localStorage, XMLHttpRequest });
    const store = DirigeraStore.create(platform, { log: text => { if (window.console) console.log(text); } });
    const state = store.state;
    const settings = state.settings;

    // View-only state: what is shown and focused. Everything else comes from the store.
    const view = { page: 'home', region: 'tabs', tabIndex: 0, rowIndex: 0, editing: null, forgetArmedUntil: 0 };
    let rows = [];

    // ---------- helpers ----------

    function el(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }
    const pad = value => (value < 10 ? '0' : '') + value;
    const grouped = pin => (pin ? pin.match(/.{1,4}/g).join(' ') : 'Not trusted');
    const capitalize = text => text.charAt(0).toUpperCase() + text.slice(1);

    function browserEngine() {
        const match = /Chrome\/([\d.]+)/.exec(navigator.userAgent || '');
        return match ? 'Chrome ' + match[1] : (navigator.userAgent || 'unknown');
    }

    // ---------- rows ----------

    function settingsRows() {
        return [
            { id: 'location', title: 'Location', detail: settings.location || 'Not set · for a future weather widget' },
            ...Model.WALLPAPERS.map(name => ({
                id: 'wallpaper', wallpaper: name, title: capitalize(name) + ' wallpaper',
                detail: settings.wallpaper === name ? 'Selected' : WALLPAPER_DETAILS[name]
            })),
            { id: 'placeholder', title: 'Room preferences', detail: 'Coming in a later release', disabled: true },
            { id: 'placeholder', title: 'Accessory preferences', detail: 'Coming in a later release', disabled: true }
        ];
    }

    function inventoryRows(heading, names) {
        const list = [{ id: 'heading', title: heading + ' (' + names.length + ')', disabled: true }];
        if (!names.length) list.push({ id: 'inventoryItem', title: 'None found', disabled: true });
        names.forEach(name => list.push({ id: 'inventoryItem', title: name, detail: heading.slice(0, -1), disabled: true }));
        return list;
    }

    function dirigeraRows() {
        const pairing = state.pairing.phase;
        const list = [{ id: 'scan', title: 'Find DIRIGERA hub', detail: 'Search the network with mDNS' }];
        state.hubs.forEach(hub => list.push({ id: 'pick', hub, title: 'Use ' + hub.address, detail: hub.name + ' · ' + hub.service }));
        list.push(
            { id: 'address', title: 'Hub IPv4 address', detail: settings.address || 'Enter manually' },
            { id: 'status', title: 'Check hub and certificate',
                detail: settings.fingerprint ? 'Trusted certificate is enforced' : 'Shows the certificate fingerprint' },
            { id: 'trust', title: 'Trust shown certificate',
                detail: state.proposed ? grouped(state.proposed.fingerprint) : 'Check the hub first', disabled: !state.proposed },
            { id: 'pairBegin', title: 'Start pairing', detail: 'The app waits for the hub button automatically',
                disabled: !settings.fingerprint || !state.credentialReady || pairing !== 'idle' });
        if (pairing === 'waiting') list.push({ id: 'pairCancel', title: 'Cancel pairing', detail: 'Stop waiting for the hub button' });
        list.push({ id: 'inventory', title: 'Refresh rooms, devices and scenes',
            detail: settings.token ? 'Read from the hub' : 'Pair first', disabled: !settings.token || !state.credentialReady });
        if (state.inventory) {
            list.push(...inventoryRows('Rooms', state.inventory.rooms),
                ...inventoryRows('Devices', state.inventory.devices),
                ...inventoryRows('Scenes', state.inventory.scenes));
        }
        list.push(
            { id: 'forget', title: Date.now() < view.forgetArmedUntil ? 'Press OK again to forget pairing' : 'Forget pairing',
                detail: 'Clears the certificate and token', disabled: !settings.fingerprint && !settings.token },
            { id: 'diagnostics', title: 'Diagnostics', detail: 'Service information and test log' });
        return list;
    }

    function diagnosticsRows() {
        return [
            { id: 'service', title: 'Check background service', detail: 'Node, OpenSSL and network interfaces' },
            { id: 'direct', title: 'Browser-only HTTPS test', detail: 'Expected to fail on the TV because of the hub certificate or CORS' },
            { id: 'return', title: 'Return to Dirigera', detail: 'Back also returns' }
        ];
    }

    const ROW_BUILDERS = { settings: settingsRows, dirigera: dirigeraRows, diagnostics: diagnosticsRows };

    // ---------- rendering ----------

    function renderHeading(title, subtitle) {
        const target = document.getElementById('page-heading');
        target.innerHTML = '';
        if (title) target.appendChild(el('h1', '', title));
        if (subtitle) target.appendChild(el('p', '', subtitle));
    }

    function renderTabs() {
        const tabs = document.getElementById('tabs');
        tabs.innerHTML = '';
        TABS.forEach((name, index) => {
            const selected = view.tabIndex === index;
            const tab = el('button', 'tab' + (selected ? ' selected' : '') + (selected && view.region === 'tabs' ? ' focused' : ''), capitalize(name));
            tab.type = 'button';
            tab.addEventListener('click', () => selectTab(index));
            tabs.appendChild(tab);
        });
        const focused = tabs.children[view.tabIndex];
        if (view.region === 'tabs' && focused && focused.scrollIntoView) focused.scrollIntoView(true);
    }

    function renderEntry(field) {
        const isLocation = field === 'location';
        const input = el('input');
        input.id = 'entry';
        input.type = 'text';
        input.value = isLocation ? settings.location : settings.address;
        input.maxLength = isLocation ? 80 : 15;
        input.placeholder = isLocation ? 'City, country (optional)' : '192.0.2.10';
        input.addEventListener('keydown', onInputKey);
        input.addEventListener('blur', () => { if (view.editing) finishEdit(false); });
        return input;
    }

    function renderRow(row, index) {
        const focused = view.region === 'content' && view.rowIndex === index;
        const item = el('div', 'row' + (focused ? ' focused' : '') + (row.disabled ? ' disabled' : ''));
        item.setAttribute('role', 'button');
        item.appendChild(el('span', 'title', row.title));
        if (row.detail) item.appendChild(el('span', 'detail', row.detail));
        if (view.editing === row.id) item.appendChild(renderEntry(row.id));
        item.addEventListener('click', event => {
            if (event.target.tagName === 'INPUT') return;
            view.region = 'content';
            view.rowIndex = index;
            if (row.disabled) render();
            else activate(row);
        });
        return item;
    }

    function renderPanel() {
        const panel = el('section', 'panel');
        const add = (tag, className, text) => panel.appendChild(el(tag, className, text));
        if (view.page === 'settings') {
            add('h2', '', 'Home preview');
            add('p', '', 'Wallpaper: ' + capitalize(settings.wallpaper));
            add('p', 'muted', 'Location: ' + (settings.location || 'Not set'));
            add('p', 'muted', 'Weather and widgets will be added later.');
        } else if (view.page === 'dirigera') {
            add('h2', '', 'Connection');
            add('p', 'status', settings.token ? 'Paired' : settings.fingerprint ? 'Certificate trusted · pair next' : 'Not paired');
            if (state.pairing.phase === 'waiting') add('p', 'status', 'Press the action button on your DIRIGERA hub. Pairing completes automatically.');
            add('p', '', 'Hub: ' + (settings.address || 'Not selected'));
            add('p', 'fingerprint', 'SHA-256: ' + grouped(settings.fingerprint));
            if (state.proposed) add('p', 'fingerprint', 'Seen certificate: ' + grouped(state.proposed.fingerprint));
            if (state.inventory) {
                const { rooms, devices, scenes } = state.inventory;
                add('h2', '', 'Inventory');
                add('p', '', rooms.length + ' rooms · ' + devices.length + ' devices · ' + scenes.length + ' scenes');
                add('p', 'muted', 'Scroll through the lists on the left.');
            }
        } else {
            const info = state.serviceInfo;
            add('h2', '', 'Service');
            add('p', '', info ? 'Node ' + info.node + ' · OpenSSL ' + info.openssl : 'Not contacted yet');
            add('p', 'muted', info ? 'TV IPv4: ' + (info.interfaces.join(', ') || 'none') : 'Run service check to view details.');
            add('p', 'muted', 'Browser engine: ' + browserEngine());
            add('h2', '', 'Log');
            add('ol', 'log').id = 'log';
        }
        return panel;
    }

    function renderLog() {
        const list = document.getElementById('log');
        if (!list) return;
        list.innerHTML = '';
        state.logs.forEach(entry => {
            const time = entry.at;
            const stamp = pad(time.getHours()) + ':' + pad(time.getMinutes()) + ':' + pad(time.getSeconds());
            list.appendChild(el('li', entry.kind, stamp + '  ' + entry.text));
        });
    }

    function modeText() {
        if (platform.preview) return 'SAMPLE DATA · BROWSER PREVIEW';
        if (state.pairing.phase !== 'idle') return 'PAIRING';
        return settings.token ? 'PAIRED' : 'NOT PAIRED';
    }

    function hintText() {
        if (view.editing) return 'OK: save · Back: cancel';
        if (view.page === 'diagnostics') return 'Up/Down: move · OK: select · Back: Dirigera';
        return 'Left/Right: menu · Down: choices · OK: select · Back: menu / exit';
    }

    // Full redraw. While the TV keyboard is open only the toast updates, so the input survives,
    // unless `force` is set (used once to draw the input itself).
    function render(force) {
        document.getElementById('toast').textContent = state.lastNotice;
        if (view.editing && force !== true) return;
        document.body.className = 'wallpaper-' + settings.wallpaper;
        document.getElementById('mode').textContent = modeText();
        renderTabs();
        const content = document.getElementById('content');
        content.innerHTML = '';
        if (view.page === 'home') {
            renderHeading('', '');
            content.appendChild(el('div', 'home-blank'));
        } else {
            renderHeading(HEADINGS[view.page][0], HEADINGS[view.page][1]);
            rows = ROW_BUILDERS[view.page]();
            if (view.rowIndex >= rows.length) view.rowIndex = rows.length - 1;
            const layout = el('div', 'layout');
            const list = el('div', 'rows');
            rows.forEach((row, index) => list.appendChild(renderRow(row, index)));
            layout.appendChild(list);
            layout.appendChild(renderPanel());
            content.appendChild(layout);
            if (view.editing) {
                document.getElementById('entry').focus();
            } else if (view.region === 'content') {
                const focused = document.querySelector('.row.focused');
                if (focused && focused.scrollIntoView) focused.scrollIntoView(false);
            }
        }
        document.getElementById('hint').textContent = hintText();
        renderLog();
    }

    // ---------- navigation and actions ----------

    function selectTab(index) {
        Object.assign(view, { tabIndex: index, page: TABS[index], region: 'tabs', rowIndex: 0 });
        render();
    }

    function showPage(page) {
        Object.assign(view, { page, region: 'content', rowIndex: 0 });
        render();
    }

    function confirmForget() {
        if (Date.now() >= view.forgetArmedUntil) {
            view.forgetArmedUntil = Date.now() + 5000;
            setTimeout(render, 5100);
            render();
            return;
        }
        view.forgetArmedUntil = 0;
        store.forgetPairing();
    }

    function startEdit(field) {
        view.editing = field;
        render(true);
    }

    function finishEdit(commit) {
        const field = view.editing;
        if (!field) return;
        const input = document.getElementById('entry');
        const value = input ? input.value.trim() : '';
        view.editing = null;
        if (input) input.blur();
        if (commit && field === 'address') store.setAddress(value);
        else if (commit) store.setLocation(value);
        render();
    }

    const ACTIONS = {
        location: () => startEdit('location'),
        address: () => startEdit('address'),
        wallpaper: row => store.setWallpaper(row.wallpaper),
        scan: store.scan,
        pick: row => store.pickHub(row.hub),
        status: store.checkStatus,
        trust: store.trustProposed,
        pairBegin: store.startPairing,
        pairCancel: store.cancelPairing,
        inventory: store.refreshInventory,
        forget: confirmForget,
        diagnostics: () => showPage('diagnostics'),
        return: () => showPage('dirigera'),
        service: store.loadServiceInfo,
        direct: store.directHttpsTest
    };

    function activate(row) {
        const action = !row.disabled && ACTIONS[row.id];
        if (action) action(row);
    }

    // ---------- keys ----------

    function onInputKey(event) {
        const code = event.keyCode;
        const save = code === KEY.ENTER || code === KEY.IME_DONE;
        const cancel = code === KEY.BACK || code === KEY.ESC || code === KEY.IME_CANCEL;
        if (!save && !cancel) return;
        event.preventDefault();
        event.stopPropagation();
        finishEdit(save);
    }

    function onKey(event) {
        if (view.editing) return;
        const code = event.keyCode;
        if (code === KEY.BACK || code === KEY.ESC) {
            const target = Model.backTarget(view.page, view.region);
            if (target === 'dirigera') showPage('dirigera');
            else if (target === 'tabs') { view.region = 'tabs'; render(); }
            else store.quit();
        } else if (view.region === 'tabs') {
            if (code === KEY.LEFT) selectTab(Model.move(view.tabIndex, -1, TABS.length));
            else if (code === KEY.RIGHT) selectTab(Model.move(view.tabIndex, 1, TABS.length));
            else if (code === KEY.DOWN && view.page !== 'home') { view.region = 'content'; view.rowIndex = 0; render(); }
            else if (code !== KEY.ENTER && code !== KEY.UP) return;
        } else if (code === KEY.UP) {
            if (view.rowIndex > 0) view.rowIndex--;
            else view.region = 'tabs';
            render();
        } else if (code === KEY.DOWN) {
            if (view.rowIndex < rows.length - 1) view.rowIndex++;
            render();
        } else if (code === KEY.LEFT) {
            view.region = 'tabs';
            render();
        } else if (code === KEY.ENTER) {
            activate(rows[view.rowIndex]);
        } else {
            return;
        }
        event.preventDefault();
    }

    document.addEventListener('keydown', onKey);

    window.addEventListener('load', () => {
        store.subscribe(() => render());
        render();
        store.notice(platform.preview ? 'Browser preview: sample data only.' : 'App started.');
        store.init();
        if (platform.preview) return;
        setInterval(store.heartbeat, Protocol.HEARTBEAT_MS);
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden) store.heartbeat(); // resumed from background: restart the service promptly
        });
    });
}());
