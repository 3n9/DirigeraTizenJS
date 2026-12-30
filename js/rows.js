/* Row lists for each page as pure functions of store state + view state (no DOM). */
'use strict';

const Tiles = require('./tiles.js');
const Themes = require('./themes.js');
const Wallpaper = require('./wallpaper.js');
const { buildTree } = require('./tree.js');

const capitalize = text => text.charAt(0).toUpperCase() + text.slice(1);
const groupedFingerprint = pin => (pin ? pin.match(/.{1,4}/g).join(' ') : 'Not trusted');

function settingsRows(state) {
    const settings = state.settings;
    return [
        {
            key: 'location',
            id: 'location',
            section: 'Home screen',
            title: 'Location',
            detail: settings.location || 'Not set · used for the weather on Home'
        },
        {
            key: 'theme',
            id: 'theme',
            section: 'Home screen',
            title: 'Theme',
            detail: Themes.fullLabel(settings.theme),
            opens: true
        },
        {
            key: 'wallpaper',
            id: 'wallpaper',
            section: 'Home screen',
            title: 'Wallpaper',
            detail:
                Wallpaper.describe(settings) +
                ' · ' +
                (settings.wallpaperMode === 'off'
                    ? 'illustrated background on Home'
                    : capitalize(Wallpaper.normalizeIntensity(settings.wallpaperIntensity))),
            opens: true
        },
        {
            key: 'clock',
            id: 'clock',
            section: 'Home screen',
            title: 'Clock',
            opens: true,
            detail:
                (settings.timeFormat === '24' ? '24-hour' : '12-hour') +
                ' · seconds ' +
                (settings.showSeconds ? 'shown' : 'hidden')
        },
        { key: 'title', id: 'title', section: 'App', title: 'App title', detail: settings.title || 'DIRIGERA' },
        {
            key: 'movement',
            id: 'movement',
            section: 'App',
            title: 'Screen movement',
            toggle: settings.screenMovement,
            detail: 'Moves the dashboard a few pixels every few minutes to reduce burn-in; separate from Wallpaper'
        },
        {
            key: 'temperatureUnit',
            id: 'temperatureUnit',
            section: 'App',
            title: 'Temperature unit',
            detail: 'Applies to weather and indoor sensors',
            value: settings.temperatureUnit === 'F' ? '°F' : '°C'
        },
        {
            key: 'navigationSounds',
            id: 'navigationSounds',
            section: 'Accessibility',
            title: 'Navigation sounds',
            toggle: settings.navigationSounds,
            detail: 'Plays feedback for navigation and actions'
        },
        {
            key: 'soundLevel',
            id: 'soundLevel',
            section: 'Accessibility',
            title: 'Sound level',
            detail: 'Changes app sounds without changing TV volume',
            value: capitalize(settings.navigationSoundLevel || 'medium')
        },
        {
            key: 'testSound',
            id: 'testSound',
            section: 'Accessibility',
            title: 'Test sound',
            detail: 'Preview the selected level, even when navigation sounds are off'
        },
        {
            key: 'rooms',
            id: 'placeholder',
            section: 'Coming later',
            title: 'Room preferences',
            detail: 'Coming in a later release',
            disabled: true
        },
        {
            key: 'accessories',
            id: 'placeholder',
            section: 'Coming later',
            title: 'Accessory preferences',
            detail: 'Coming in a later release',
            disabled: true
        }
    ];
}

function dirigeraRows(state, view, now) {
    const settings = state.settings;
    const pairing = state.pairing.phase;
    const rows = [{ key: 'scan', id: 'scan', title: 'Find DIRIGERA hub', detail: 'Search the network with mDNS' }];
    state.hubs.forEach(hub =>
        rows.push({
            key: 'hub-' + hub.address + ':' + hub.port,
            id: 'pick',
            hub,
            title: 'Use ' + hub.address,
            detail: hub.name + ' · ' + hub.service
        })
    );
    rows.push(
        { key: 'address', id: 'address', title: 'Hub IPv4 address', detail: settings.address || 'Enter manually' },
        {
            key: 'status',
            id: 'status',
            title: 'Check hub and certificate',
            detail: settings.fingerprint ? 'Trusted certificate is enforced' : 'Shows the certificate fingerprint'
        },
        {
            key: 'trust',
            id: 'trust',
            title: 'Trust shown certificate',
            detail: state.proposed ? groupedFingerprint(state.proposed.fingerprint) : 'Check the hub first',
            disabled: !state.proposed
        },
        {
            key: 'pairBegin',
            id: 'pairBegin',
            title: 'Start pairing',
            detail: 'The app waits for the hub button automatically',
            disabled: !settings.fingerprint || !state.credentialReady || pairing !== 'idle'
        }
    );
    if (pairing === 'waiting') {
        rows.push({
            key: 'pairCancel',
            id: 'pairCancel',
            title: 'Cancel pairing',
            detail: 'Stop waiting for the hub button'
        });
    }
    rows.forEach(row => {
        row.section = 'Connect';
    });
    rows.push({
        key: 'inventory',
        id: 'inventory',
        section: 'Manage',
        title: 'Refresh rooms, devices and scenes',
        detail: settings.token ? 'Read from the hub · browse them on the right' : 'Pair first',
        disabled: !settings.token || !state.credentialReady
    });
    rows.push(
        {
            key: 'forget',
            id: 'forget',
            section: 'Manage',
            title: now < view.forgetArmedUntil ? 'Press OK again to forget pairing' : 'Forget pairing',
            detail: 'Clears the certificate and token',
            disabled: !settings.fingerprint && !settings.token
        },
        {
            key: 'diagnostics',
            id: 'diagnostics',
            section: 'Manage',
            title: 'Diagnostics',
            detail: 'Service information and test log',
            opens: true
        }
    );
    return rows;
}

function diagnosticsRows() {
    return [
        {
            key: 'service',
            id: 'service',
            title: 'Check background service',
            detail: 'Node, OpenSSL and network interfaces'
        },
        {
            key: 'direct',
            id: 'direct',
            title: 'Browser-only HTTPS test',
            detail: 'Expected to fail on the TV because of the hub certificate or CORS'
        },
        { key: 'return', id: 'return', title: 'Return to Dirigera', detail: 'Back also returns' }
    ];
}

// Progress text for the row whose action is running, or null.
function progress(row, state, now) {
    if (state.operation && state.operation.row === row.id) return state.operation.label + '…';
    if (row.id !== 'pairBegin') return null;
    const pairing = state.pairing;
    if (pairing.phase === 'starting') return 'Contacting the hub…';
    if (pairing.phase === 'saving') return 'Saving the token…';
    if (pairing.phase === 'waiting') {
        const left = Math.max(0, Math.ceil((pairing.expiresAt - now) / 1000));
        return 'Press the action button on the hub · ' + left + ' s left';
    }
    return null;
}

function pageRows(page, state, view, now) {
    if (page === 'settings') return settingsRows(state);
    if (page === 'dirigera') return dirigeraRows(state, view, now);
    if (page === 'diagnostics') return diagnosticsRows();
    return Tiles.buildTiles(state); // home
}

// Whether a wallpaper choice is the one in use (Off matches whatever landscape is kept).
const isChosen = (settings, choice) => {
    const mode = Wallpaper.normalizeMode(settings.wallpaperMode);
    return (
        mode === choice.mode &&
        (mode === 'off' || Wallpaper.normalizeLandscape(settings.wallpaperScene) === choice.landscape)
    );
};

// The Settings section opened by the row at `index`, if any.
function settingsSection(state, index) {
    const row = settingsRows(state)[index];
    return row && (row.id === 'theme' || row.id === 'wallpaper' || row.id === 'clock') ? row.id : null;
}

function buildRows(page, state, view, now) {
    return pageRows(page, state, view, now).map(row => {
        const busy = progress(row, state, now);
        return busy ? { ...row, busy: true, detail: busy } : row;
    });
}

// What the details panel lists for keys to move through: the Dirigera inventory tree, or in an
// open Settings section its theme cards or clock options. Empty when the panel just scrolls.
function panelTree(state, view) {
    const settings = state.settings;
    if (view.page === 'dirigera') return buildTree(state.inventory, view.expanded, settings.temperatureUnit);
    const section = view.page === 'settings' && view.region === 'panel' ? settingsSection(state, view.rowIndex) : null;
    if (section === 'theme') return Themes.buildCards(settings.theme);
    if (section === 'wallpaper') {
        const nodes = Wallpaper.CHOICES.map(choice => ({
            key: 'wallpaper-' + choice.mode + '-' + choice.landscape,
            kind: 'choice',
            wallpaperMode: choice.mode,
            wallpaperScene: choice.landscape,
            title: choice.landscape
                ? Wallpaper.LANDSCAPE_LABELS[choice.landscape] + ' · ' + Wallpaper.MODE_LABELS[choice.mode]
                : Wallpaper.MODE_LABELS.off,
            detail: choice.detail,
            selected: isChosen(settings, choice)
        }));
        const levels = Wallpaper.INTENSITIES;
        const active = Wallpaper.normalizeIntensity(settings.wallpaperIntensity);
        nodes.push({
            key: 'wallpaper-intensity',
            kind: 'option',
            title: 'Intensity',
            wallpaperIntensity: levels[(levels.indexOf(active) + 1) % levels.length],
            choices: levels.map(value => ({ value, label: capitalize(value), active: active === value }))
        });
        return nodes;
    }
    if (section !== 'clock') return [];
    return [
        {
            key: 'clock-timeFormat',
            kind: 'option',
            clockOption: 'timeFormat',
            title: 'Time format',
            choices: [
                { label: '12-hour', active: settings.timeFormat !== '24' },
                { label: '24-hour', active: settings.timeFormat === '24' }
            ]
        },
        {
            key: 'clock-showSeconds',
            kind: 'option',
            clockOption: 'showSeconds',
            title: 'Show seconds',
            toggle: settings.showSeconds
        }
    ];
}

// Where the focus starts when a Settings section opens: the current theme or wallpaper mode, or
// the first option.
function sectionStart(state, view) {
    const section = settingsSection(state, view.rowIndex);
    if (section === 'theme') return Themes.cardIndex(state.settings.theme);
    if (section === 'wallpaper')
        return Math.max(
            0,
            Wallpaper.CHOICES.findIndex(choice => isChosen(state.settings, choice))
        );
    return 0;
}

module.exports = { buildRows, settingsSection, panelTree, sectionStart, capitalize, groupedFingerprint };
