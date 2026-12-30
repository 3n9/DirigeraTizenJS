/* Text for the top bar's connection chip and the key hints at the bottom of the screen. Pure. */
'use strict';

const View = require('./view.js');
const { PAGE } = View;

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
    if (View.inForecast(view)) return 'Arrows: choose a day · Back/OK: weather card';
    if (View.inWeather(view)) return 'OK: 14-day forecast · Right: devices · Up/Back: menu';
    if (View.inLight(view)) return 'Up/Down: choose · Left/Right: adjust · OK: on/off · Back: close';
    if (View.inHomeContent(view))
        return 'Arrows: move · OK: on/off or run scene · hold OK or ▶❚❚: light settings · CH▲/▼: brightness · Back: menu';
    if (View.inPanel(view) && hasTree)
        return view.page === PAGE.SETTINGS
            ? settingsSection === 'clock'
                ? 'Up/Down: move · OK: change · Left/Back: choices'
                : settingsSection === 'wallpaper'
                  ? 'Up/Down: move · OK: choose wallpaper or change intensity · Left/Back: choices'
                  : 'Arrows: move · OK: use this theme · CH▲/▼: jump · Left/Back: choices'
            : 'Up/Down: move · OK/Right: open · Left: close · Back: choices';
    if (View.inPanel(view)) return 'Up/Down: scroll · CH▲/▼: page · Left/Back: choices';
    if (View.inContent(view)) {
        const details =
            view.page === PAGE.DIAGNOSTICS
                ? 'Right: log'
                : view.page === PAGE.DIRIGERA
                  ? 'Right: rooms and devices'
                  : view.page === PAGE.SETTINGS
                    ? settingsSection
                        ? 'Right: options'
                        : ''
                    : 'Right: details';
        return (
            'Up/Down: move · CH▲/▼: page · OK: select' +
            (details ? ' · ' + details : '') +
            ' · Back: ' +
            (view.page === PAGE.DIAGNOSTICS ? 'Dirigera' : 'menu')
        );
    }
    if (View.onHome(view)) return 'Left/Right: menu · Down: weather · OK: minimal view · Back: exit';
    return (
        'Left/Right: menu · Down: choices · OK: select · Back: ' +
        (view.page === PAGE.DIAGNOSTICS ? 'Dirigera' : 'Home')
    );
}

module.exports = { modeText, hintText };
