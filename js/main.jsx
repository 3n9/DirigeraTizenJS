/* Entry point, bundled by scripts/build.js into app.js (target Chrome 63). */
import { render } from 'preact';
import Protocol from '../shared/protocol.js';
import Store from './store.js';
import { TV_KEYS, OPTIONAL_TV_KEYS } from './nav.js';
import TizenPlatform from './platform/tizen.js';
import PreviewPlatform from './platform/preview.js';
import { App } from './components/App.jsx';
// Each style's CSS (themes/*.css), bundled into app.css by scripts/build.js.
import 'theme-styles';

const platform =
    typeof tizen === 'undefined'
        ? PreviewPlatform.create({ localStorage, setTimeout })
        : TizenPlatform.create({
              tizen,
              webapis: typeof webapis === 'undefined' ? null : webapis,
              localStorage,
              XMLHttpRequest
          });
const store = Store.create(platform, {
    log: text => {
        if (window.console) console.log(text);
    }
});

render(<App store={store} platform={platform} />, document.getElementById('app'));
store.notice(platform.preview ? 'Browser preview: sample data only.' : 'App started.');
store.init();

const WEATHER_CHECK_MS = 5 * 60 * 1000; // the store refreshes only when the forecast is older than 20 minutes
setInterval(() => store.refreshWeather(), WEATHER_CHECK_MS);
const DEVICE_SYNC_MS = 60 * 1000; // until the hub's live event stream is used
setInterval(store.syncDevices, DEVICE_SYNC_MS);

if (!platform.preview) {
    TV_KEYS.forEach(name => {
        try {
            tizen.tvinputdevice.registerKey(name);
        } catch (error) {
            store.notice('Remote key ' + name + ' unavailable: ' + error.message, 'error');
        }
    });
    OPTIONAL_TV_KEYS.forEach(name => {
        try {
            tizen.tvinputdevice.registerKey(name);
        } catch (error) {
            /* this remote has no such key */
        }
    });
    setInterval(store.heartbeat, Protocol.HEARTBEAT_MS);
    const keepScreenOn = () =>
        platform.keepScreenOn(error => {
            if (error) store.notice(error, 'error');
        });
    keepScreenOn();
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) return;
        store.heartbeat(); // resumed from background: restart the service promptly
        store.refreshWeather();
        store.syncDevices();
        keepScreenOn(); // the TV may restore its screen saver while the app is hidden
    });
}
