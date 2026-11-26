/* Row lists for each page as pure functions of store state + view state (no DOM). */
'use strict';

const Model = require('./model.js');

const WALLPAPER_DETAILS = { midnight: 'Dark blue and charcoal', ocean: 'Deep blue', forest: 'Deep green' };

const capitalize = text => text.charAt(0).toUpperCase() + text.slice(1);
const groupedFingerprint = pin => (pin ? pin.match(/.{1,4}/g).join(' ') : 'Not trusted');

function settingsRows(state) {
    const settings = state.settings;
    return [
        { key: 'location', id: 'location', title: 'Location', detail: settings.location || 'Not set · for a future weather widget' },
        ...Model.WALLPAPERS.map(name => ({
            key: 'wallpaper-' + name, id: 'wallpaper', wallpaper: name, title: capitalize(name) + ' wallpaper',
            detail: settings.wallpaper === name ? 'Selected' : WALLPAPER_DETAILS[name]
        })),
        { key: 'rooms', id: 'placeholder', title: 'Room preferences', detail: 'Coming in a later release', disabled: true },
        { key: 'accessories', id: 'placeholder', title: 'Accessory preferences', detail: 'Coming in a later release', disabled: true }
    ];
}

function inventoryRows(heading, names) {
    const group = heading.toLowerCase();
    const rows = [{ key: group, id: 'heading', title: heading + ' (' + names.length + ')', disabled: true }];
    if (!names.length) rows.push({ key: group + '-none', id: 'inventoryItem', title: 'None found', disabled: true });
    names.forEach((name, index) => rows.push({
        key: group + '-' + index, id: 'inventoryItem', title: name, detail: heading.slice(0, -1), disabled: true
    }));
    return rows;
}

function dirigeraRows(state, view, now) {
    const settings = state.settings;
    const pairing = state.pairing.phase;
    const rows = [{ key: 'scan', id: 'scan', title: 'Find DIRIGERA hub', detail: 'Search the network with mDNS' }];
    state.hubs.forEach(hub => rows.push({
        key: 'hub-' + hub.address + ':' + hub.port, id: 'pick', hub, title: 'Use ' + hub.address, detail: hub.name + ' · ' + hub.service
    }));
    rows.push(
        { key: 'address', id: 'address', title: 'Hub IPv4 address', detail: settings.address || 'Enter manually' },
        { key: 'status', id: 'status', title: 'Check hub and certificate',
            detail: settings.fingerprint ? 'Trusted certificate is enforced' : 'Shows the certificate fingerprint' },
        { key: 'trust', id: 'trust', title: 'Trust shown certificate',
            detail: state.proposed ? groupedFingerprint(state.proposed.fingerprint) : 'Check the hub first', disabled: !state.proposed },
        { key: 'pairBegin', id: 'pairBegin', title: 'Start pairing', detail: 'The app waits for the hub button automatically',
            disabled: !settings.fingerprint || !state.credentialReady || pairing !== 'idle' });
    if (pairing === 'waiting') {
        rows.push({ key: 'pairCancel', id: 'pairCancel', title: 'Cancel pairing', detail: 'Stop waiting for the hub button' });
    }
    rows.push({ key: 'inventory', id: 'inventory', title: 'Refresh rooms, devices and scenes',
        detail: settings.token ? 'Read from the hub' : 'Pair first', disabled: !settings.token || !state.credentialReady });
    if (state.inventory) {
        rows.push(...inventoryRows('Rooms', state.inventory.rooms),
            ...inventoryRows('Devices', state.inventory.devices),
            ...inventoryRows('Scenes', state.inventory.scenes));
    }
    rows.push(
        { key: 'forget', id: 'forget', title: now < view.forgetArmedUntil ? 'Press OK again to forget pairing' : 'Forget pairing',
            detail: 'Clears the certificate and token', disabled: !settings.fingerprint && !settings.token },
        { key: 'diagnostics', id: 'diagnostics', title: 'Diagnostics', detail: 'Service information and test log' });
    return rows;
}

function diagnosticsRows() {
    return [
        { key: 'service', id: 'service', title: 'Check background service', detail: 'Node, OpenSSL and network interfaces' },
        { key: 'direct', id: 'direct', title: 'Browser-only HTTPS test', detail: 'Expected to fail on the TV because of the hub certificate or CORS' },
        { key: 'return', id: 'return', title: 'Return to Dirigera', detail: 'Back also returns' }
    ];
}

function buildRows(page, state, view, now) {
    if (page === 'settings') return settingsRows(state);
    if (page === 'dirigera') return dirigeraRows(state, view, now);
    if (page === 'diagnostics') return diagnosticsRows();
    return [];
}

module.exports = { buildRows, capitalize, groupedFingerprint };
