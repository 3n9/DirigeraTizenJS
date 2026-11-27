/* Text for the top bar's connection chip and the key hints at the bottom of the screen. Pure. */
'use strict';

// The connection state as a chip in the top bar: text plus a coloured dot ('ok', 'busy', 'off').
function modeText(platform, state) {
    if (platform.preview) return ['Sample data · browser preview', 'busy'];
    if (state.pairing.phase !== 'idle') return ['Pairing', 'busy'];
    if (state.settings.token && state.deviceSync.error) return ['Hub unavailable', 'off'];
    return state.settings.token ? ['Hub connected', 'ok'] : ['Not paired', 'off'];
}

// The keys that work where the focus is (the footer line).
function hintText(view, hasTree, settingsSection) {
    if (view.editing) return 'OK: save · Back: cancel';
    if (view.page === 'home' && view.region === 'forecast') return 'Arrows: choose a day · Back/OK: weather card';
    if (view.page === 'home' && view.region === 'weather') return 'OK: 14-day forecast · Right: devices · Up/Back: menu';
    if (view.page === 'home' && view.region === 'light') return 'Up/Down: choose · Left/Right: adjust · OK: on/off · Back: close';
    if (view.page === 'home' && view.region === 'content') return 'Arrows: move · OK: on/off or run scene · hold OK or ▶❚❚: light settings · CH▲/▼: brightness · Back: menu';
    if (view.region === 'panel' && hasTree) return view.page === 'settings'
        ? settingsSection === 'clock'
            ? 'Up/Down: move · OK: change · Left/Back: choices'
            : 'Arrows: move · OK: use this theme · CH▲/▼: jump · Left/Back: choices'
        : 'Up/Down: move · OK/Right: open · Left: close · Back: choices';
    if (view.region === 'panel') return 'Up/Down: scroll · CH▲/▼: page · Left/Back: choices';
    if (view.region === 'content') {
        const details = view.page === 'diagnostics' ? 'Right: log' : view.page === 'dirigera' ? 'Right: rooms and devices' : view.page === 'settings'
            ? settingsSection ? 'Right: options' : '' : 'Right: details';
        return 'Up/Down: move · CH▲/▼: page · OK: select' + (details ? ' · ' + details : '') +
            ' · Back: ' + (view.page === 'diagnostics' ? 'Dirigera' : 'menu');
    }
    if (view.page === 'home') return 'Left/Right: menu · Down: weather · OK: hide menu · Back: exit';
    return 'Left/Right: menu · Down: choices · OK: select · Back: exit';
}

module.exports = { modeText, hintText };
