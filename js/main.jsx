/* Entry point, bundled by scripts/build.js into app.js (target Chrome 63). */
import { render } from 'preact';
import Lifecycle from './lifecycle.js';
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
}

Lifecycle.start(store, platform, window);
