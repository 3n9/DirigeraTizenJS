# DirigeraTizenJS

A Tizen 5 Samsung TV web app for an IKEA DIRIGERA hub. The UI is built with [Preact 10](https://preactjs.com/) and bundled by esbuild for the TV's Chrome 63 web engine. A packaged Node web service performs local hub HTTPS with certificate pinning and mDNS discovery; the UI and service communicate through Tizen message ports. The service, discovery, status, manual pairing, and inventory flows passed on the TV in the earlier version. Automatic pairing and secure token storage in version 0.3.0 still need a TV check. The browser-only HTTPS diagnostic fails as expected because the browser cannot accept the hub's local certificate or cross-origin response.

## Screens

- **Home:** a blank canvas with the selected dark wallpaper, ready for later widgets.
- **Settings:** an optional location label for a future weather widget, three built-in wallpapers, and room/accessory placeholders.
- **Dirigera:** mDNS discovery or manual IPv4 address, hub status and certificate trust, automatic completion after the hub button press, and read-only room/device/scene inventory.
- **Diagnostics:** service version and interfaces, a log, and the intentionally failing browser-only HTTPS test. Open it from Dirigera.

Use Left/Right on the top menu, Down to enter a screen, Up/Down to move through choices, and OK to select. Back cancels text entry, returns from Diagnostics or a screen to the menu, then exits the TV app. A mouse also works in the desktop preview.

To pair, choose **Start pairing** and press the action button under DIRIGERA when prompted. The app retries the token exchange during the hub's one-minute pairing window and saves the token when accepted. **Cancel pairing** stops waiting. There is no Complete pairing button.

## Desktop browser preview

```sh
npm install
npm run preview   # http://127.0.0.1:8000/, rebuilt on every reload
```

Without Tizen APIs, the app clearly labels itself **SAMPLE DATA · BROWSER PREVIEW** and uses reserved sample hub data. It sends no hub network requests. Location and wallpaper choices are saved under a separate preview settings key; the sample token and hub identity are never saved. This supports local layout and navigation work, while hub behavior still requires the TV.

The layout fills the viewport and adapts to narrower browser windows. Home remains deliberately empty apart from its wallpaper.

## Build and install

```sh
npm install                        # once
./build.sh                         # build/DirigeraJS-unsigned.wgt (same as npm run build)
TIZEN_PROFILE=myprofile ./build.sh # signed WGT when the Tizen CLI is available
```

`scripts/build.js` assembles `build/app`: the UI bundle `app.js` (with `app.js.map` for the TV Web Inspector) plus `index.html`, `css/`, `icon.png`, `config.xml`, and the service with `shared/` as plain source. UI sources in `js/` and `node_modules` are not packaged.

The package ID remains `DrgTzJS001`, so installing an updated signed WGT preserves the app's saved state. Sign the WGT with a Samsung TV certificate for your TV before installing it with your usual tool, including apps2Samsung-cli. The unsigned archive is for inspection only.

The app stores the hub address, SHA-256 certificate pin, location label, and wallpaper in its private `localStorage` under `dirigerajs.state`. The bearer token is stored in the TV's [KeyManager secure repository](https://github.com/Samsung/tizen-docs/blob/master/docs/application/web/guides/security/secure-key.md), not in `localStorage`. KeyManager provides platform protection; this app does not add a separate password prompt. Any old plaintext token is discarded on launch and is **not migrated**; pair once again after updating from version 0.2.0. If KeyManager is unavailable or saving fails, the app reports the error and does not fall back to plaintext storage. No personal location or hub address is included in source defaults.

## Runtime targets

| Code | Runs on | Allowed syntax (enforced by `npm run lint`) |
|---|---|---|
| `service/`, `shared/` | TV web service, **Node 4.4.3** | ES2015 in strict mode, minus destructuring, default/rest parameters, spread, `new.target`, `Proxy`/`Reflect`, regex `u`/`y`. Use the `bufferFrom`/`allocBuffer` helpers instead of `Buffer.from`/`Buffer.alloc`. Callbacks or Promises, no `async/await`. |
| `js/` | TV web engine, **Chrome 63** | ES2017, plus object rest/spread, async iteration and `Promise#finally`. esbuild (`target: chrome63`) lowers newer syntax, but cannot add missing built-ins, so lint keeps both limits. |
| `tests/`, `scripts/` | Desktop Node | Anything |

`shared/protocol.js` (message-port names, command names, app IDs, heartbeat timing) and `shared/validate.js` are CommonJS: bundled into the UI and `require`d by the service.

## Code layout

| File | Role |
|---|---|
| `js/main.jsx` | Entry point: picks the platform, creates the store, renders `<App>`, starts the heartbeat. |
| `js/components/` | Preact components: `App` (view state, actions, keys), `TabBar`, `RowList` (rows + TV text entry), `Panel`, `useStore` hook. |
| `js/nav.js` | Remote-key navigation as a pure function: `handleKey(view, key, rowCount)` → new view and effect. |
| `js/rows.js` | Row lists for each page as pure functions of store and view state. |
| `js/store.js` | App state and actions (address, certificate trust, pairing phases `idle → starting → waiting → saving`, inventory, log). No DOM; notifies subscribers on change. |
| `js/platform/tizen.js` | Service calls over trusted message ports, KeyManager token, `localStorage` settings, exit. |
| `js/platform/preview.js` | Same interface with sample data for the desktop browser preview. |
| `js/model.js`, `js/credential-store.js` | Settings normalization; KeyManager wrapper. |
| `shared/` | Protocol constants and validation used by both UI and service. |
| `service/` | Node 4.4.3 web service: hub HTTPS with pinning (`hub.js`), mDNS (`mdns.js`), message dispatch (`service.js`). |

## UI ↔ service messaging

Both sides use **trusted** message ports, so only apps signed with the same certificate can send requests to the service or replies to the UI. The UI pings the service every minute and relaunches it if needed, so it keeps running while the dashboard is on screen. If the UI goes silent for 10 minutes (closed with Home, killed, or suspended), the service exits; it is relaunched automatically when the UI resumes.

## Tests

```sh
npm install   # once
npm test      # lint + all test files below
```

`tests/store.js` drives the store against a scripted fake platform: token restore and orphan removal, address changes and reset, certificate trust and change, rejected tokens, one-operation-at-a-time, every pairing phase including cancellation and storage failure, and heartbeat reporting. `tests/tizen-platform.js` checks the Tizen wiring with a fake `tizen` object: trusted ports only, service launch on first call, reply matching, timeouts, quit, and that the token never reaches `localStorage`. `tests/ui.js` checks navigation and row building directly, then runs the real esbuild bundle in jsdom (browser-preview mode) with remote key codes: tabs, text entry save/cancel, wallpaper, mouse clicks, Diagnostics, sample pairing, and two-step Forget. It also checks that the bundle parses as ES2018. `tests/credentials.js` checks KeyManager loading, replacement, and removal without a plaintext fallback. `tests/pairing.js` checks pairing retry, cancellation, and expiry without a network socket. `tests/smoke.js` starts a fake HTTPS hub and covers certificate pinning before request bytes, PKCE pairing, inventory, HTTP parsing, and mDNS packet parsing; it needs `openssl` and permission to listen on `127.0.0.1`.

After installing a signed WGT, check that Diagnostics shows the service and the browser engine (trusted ports need both parts signed by the same certificate). Pair once, restart the TV app, and check that the KeyManager pairing survives while `dirigerajs.state` contains no token. Then check automatic pairing after a hub button press, cancellation, inventory, and Forget pairing on the TV. mDNS depends on UDP multicast; manual IP remains available.
