# DirigeraTizenJS

A Tizen 5 Samsung TV web app for an IKEA DIRIGERA hub. The UI is HTML, CSS, and ES5 JavaScript. A bundled Node web service performs local hub HTTPS with certificate pinning and mDNS discovery; the UI and service communicate through Tizen message ports. The service, discovery, status, pairing, and inventory flows have been tested successfully on the TV. The browser-only HTTPS diagnostic fails as expected because the browser cannot accept the hub's local certificate or cross-origin response.

## Screens

- **Home:** a blank canvas with the selected dark wallpaper, ready for later widgets.
- **Settings:** an optional location label for a future weather widget, three built-in wallpapers, and room/accessory placeholders.
- **Dirigera:** mDNS discovery or manual IPv4 address, hub status and certificate trust, action-button pairing, and read-only room/device/scene inventory.
- **Diagnostics:** service version and interfaces, a log, and the intentionally failing browser-only HTTPS test. Open it from Dirigera.

Use Left/Right on the top menu, Down to enter a screen, Up/Down to move through choices, and OK to select. Back cancels text entry, returns from Diagnostics or a screen to the menu, then exits the TV app. A mouse also works in the desktop preview.

## Desktop browser preview

Open `index.html` in a desktop browser. Without Tizen APIs, the app clearly labels itself **SAMPLE DATA · BROWSER PREVIEW** and uses reserved sample hub data. It sends no hub network requests. Location and wallpaper choices are saved under a separate preview settings key; the sample token and hub identity are never saved. This supports local layout and navigation work, while hub behavior still requires the TV.

The layout fills the viewport and adapts to narrower browser windows. Home remains deliberately empty apart from its wallpaper.

## Build and install

```sh
./build.sh                         # build/DirigeraJS-unsigned.wgt
TIZEN_PROFILE=myprofile ./build.sh # signed WGT when the Tizen CLI is available
```

The package ID remains `DrgTzJS001`, so installing an updated signed WGT preserves the app's saved state. Sign the WGT with a Samsung TV certificate for your TV before installing it with your usual tool, including apps2Samsung-cli. The unsigned archive is for inspection only.

The app stores the hub address, SHA-256 certificate pin, bearer token, location label, and wallpaper in its private `localStorage` under `dirigerajs.state`. Existing `0.1.0` saved hub credentials are read by `0.2.0`. The token is **not encrypted**. No personal location or hub address is included in source defaults.

## Tests

```sh
node tests/ui.js
node tests/smoke.js
```

`tests/ui.js` checks saved-state compatibility, navigation rules, input save/cancel, wallpaper persistence, and sample-data separation without opening a network socket. `tests/smoke.js` starts a fake HTTPS hub and covers certificate pinning before request bytes, PKCE pairing, inventory, HTTP parsing, and mDNS packet parsing. It needs `openssl` and permission to listen on `127.0.0.1`.

After installing a signed WGT, check the three tabs, remote focus, on-screen keyboard save/cancel, wallpaper and location after restart, hub status, pairing, inventory lists, and Diagnostics on the TV. mDNS depends on UDP multicast; manual IP remains available.
