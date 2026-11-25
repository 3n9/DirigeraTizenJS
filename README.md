# DirigeraJS

A JavaScript Tizen 5 TV app that tests whether a web app can reach an IKEA DIRIGERA hub. It is the JavaScript counterpart of the native C# `DirigeraTizen` app.

The package has two parts:

- **UI web app** (`index.html`, `js/app.js`): remote-driven screen in the TV browser engine.
- **Web service** (`service/*.js`): runs on the TV's built-in Node. It handles the networking that a browser page cannot do:
  - HTTPS to the hub's self-signed certificate on port 8443, pinned by SHA-256 fingerprint. The pin is checked before any request bytes or the token are sent.
  - mDNS discovery of `_ihsp._tcp` / `_dirigera._tcp`.

The UI and service talk over `tizen.messageport`. All shipped code is ES5 and uses only APIs from old Node releases (v4+): `tls`, `crypto`, `dgram`, `querystring`.

## What it tests on the TV

Each step writes its result to the on-screen log:

1. **Background service: start / info.** Launches the service and shows its Node, OpenSSL and V8 versions and the TV's IPv4 addresses. If this fails, the TV or signing certificate does not allow web service apps.
2. **Scan network (mDNS).** Lists hubs found; choose one or type the IP.
3. **Browser-only HTTPS test.** A plain `XMLHttpRequest` from the page. It is expected to fail, which shows why the service is needed.
4. **Check hub status.** Shows API version, model, firmware and the certificate fingerprint. Compare the fingerprint with a trusted reading, then choose **Trust shown fingerprint**.
5. **Pair: start**, press the action button on the hub, then **Pair: complete** within 60 s.
6. **Read rooms, devices and scenes** with the saved token.
7. **Forget** (press OK twice) clears the pin and token.

Address, pin and token are kept in the app's `localStorage`. The token is not encrypted.

## Build and install

```sh
./build.sh                                  # build/DirigeraJS-unsigned.wgt
TIZEN_PROFILE=myprofile ./build.sh          # signed, if the Tizen Studio CLI is on PATH
```

The package must be signed with a Samsung TV author/distributor certificate that includes your TV's DUID, as with the native app. Then install it with your usual tool, e.g. `tizen install -n build/DirigeraJS.wgt -t <device>`.

Package ID `DrgTzJS001`, app ID `DrgTzJS001.DirigeraJS`, service ID `DrgTzJS001.HubService`.

## Local tests

```sh
node tests/smoke.js
```

The test starts a fake hub on HTTPS with a fresh self-signed certificate (needs `openssl`). It covers fingerprint reporting, pin mismatch (the server must see no request), PKCE pairing, inventory, 401 handling, chunked responses, mDNS packet parsing, and a check that shipped files avoid ES2015+ syntax. The test file itself is meant for desktop Node, version 4.5 or newer.

## Known risks

- **Web service apps** may be restricted on some Samsung firmware or need a partner-level certificate. Step 1 shows this immediately.
- **mDNS** needs UDP multicast from the service. If the TV blocks it, the scan finds nothing; manual IP still works.
- Not yet run on a real TV or under the TV's actual Node version.
