/* Entry point, bundled by scripts/build.js into app.js (target Chrome 63). */
import { render } from 'preact';
import Protocol from '../shared/protocol.js';
import Store from './store.js';
import TizenPlatform from './platform/tizen.js';
import PreviewPlatform from './platform/preview.js';
import { App } from './components/App.jsx';

const platform = typeof tizen === 'undefined'
    ? PreviewPlatform.create({ localStorage, setTimeout })
    : TizenPlatform.create({ tizen, localStorage, XMLHttpRequest });
const store = Store.create(platform, { log: text => { if (window.console) console.log(text); } });

render(<App store={store} platform={platform} />, document.getElementById('app'));
store.notice(platform.preview ? 'Browser preview: sample data only.' : 'App started.');
store.init();

if (!platform.preview) {
    setInterval(store.heartbeat, Protocol.HEARTBEAT_MS);
    document.addEventListener('visibilitychange', () => {
        if (!document.hidden) store.heartbeat(); // resumed from background: restart the service promptly
    });
}
