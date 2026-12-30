# Developing DirigeraTizen

**Made to be shared.** DirigeraTizen is open source under the [MIT License](../LICENSE), and contributions are welcome. The easiest way in is a colour theme: a theme is a small JSON file in [`themes/`](../themes/README.md), with no code to change, and the tests check its readability for you. This document holds the technical documentation: how the app is built, how to build and run it yourself, and how it is tested. For installing a release on a TV, see the [installation guide](install.md).

## Architecture

A Tizen 5 Samsung TV web app for an IKEA DIRIGERA hub. The UI is built with [Preact 10](https://preactjs.com/) and bundled by esbuild for the TV's Chrome 63 web engine. A packaged Node web service performs local hub HTTPS with certificate pinning and mDNS discovery; the UI and service communicate through Tizen message ports.

The maintainer confirmed on 2026-11-29 that the app is fully functioning and tested on **Samsung QE65Q85RATXXH running Tizen 5.0**. Other Samsung TVs running Tizen 5.0 or newer are expected to work. Record the app build, TV firmware and installer version with future compatibility and recovery-test reports; the general functional confirmation does not identify those versions or individual soak/recovery scenarios.

The browser-only HTTPS diagnostic is expected to fail on the TV because direct browser requests face the hub's certificate and cross-origin restrictions. Normal hub communication uses the packaged service instead. The desktop preview uses sample data; see [Desktop browser preview](#desktop-browser-preview).

## Build it yourself

You need [Node.js](https://nodejs.org/) 24 with npm 11 (what the CI uses; npm 11's install-script rules are relied on, see below) and git.

```sh
git clone https://github.com/3n9/DirigeraTizenJS.git
cd DirigeraTizenJS
npm install     # once
npm test        # optional: lint and all tests (also builds the WGT)
npm run build   # build/DirigeraJS.wgt (unsigned)
```

npm 11 only runs the install scripts that `package.json` allows; esbuild's is allowed for the exact version in use (see [RELEASING.md](../RELEASING.md#updating-dependencies) before upgrading it).

The generated WGT is unsigned. Install it on the TV with Apps2Samsung as your own file (**Install a file…**), following the [installation guide](install.md) from [step 2](install.md#2-put-the-tv-in-developer-mode) and using its [signing options](install.md#4-set-the-signing-options) (a Samsung certificate at Partner level). Keep the same certificate when updating so the app's saved state survives.

`scripts/build.js` assembles `build/app`: the UI bundle `app.js` (no source map; `node scripts/build.js --sourcemap` adds `app.js.map` for debugging with the TV's remote Web Inspector) plus `index.html`, `css/`, `icon.png`, `config.xml`, and the service with `shared/` as plain source. UI sources in `js/` and `node_modules` are not packaged.

The package ID remains `DrgTzJS001`, so an update signed with the same certificate keeps the app's saved state. The TV will not install the unsigned WGT.

The app stores the hub address, SHA-256 certificate pin, app title, location label, theme, wallpaper (mode and landscape), clock preferences, temperature unit, navigation sound preferences, and screen movement preference in its private `localStorage` under `dirigerajs.state`. An existing Midnight, Deep blue, or Forest wallpaper selection carries over to the new Theme setting. The bearer token is stored in the TV's [KeyManager secure repository](https://github.com/Samsung/tizen-docs/blob/master/docs/application/web/guides/security/secure-key.md), not in `localStorage`. KeyManager provides platform protection; this app does not add a separate password prompt. Any old plaintext token is discarded on launch and is **not migrated**; pair once again after updating from version 0.2.0. If KeyManager is unavailable or saving fails, the app reports the error and does not fall back to plaintext storage. No personal location or hub address is included in source defaults.

### GitHub Actions builds

The **Tests and WGT** workflow runs on pushes to `main`, pull requests, and manually through **Actions → Tests and WGT → Run workflow**. After the full test suite passes, it uploads the exact WGT built and inspected by the licensing test, together with a SHA-256 checksum. A failed test or checksum step prevents the upload.

Open a successful run and download **DirigeraJS-unsigned-<run number>-<attempt>** under **Artifacts**. Extract the ZIP to get:

- `DirigeraJS.wgt` — unsigned TV package.
- `DirigeraJS.wgt.sha256` — SHA-256 checksum of that WGT, with its filename.

In the extracted folder, verify the package before signing:

```sh
# Linux
sha256sum --check DirigeraJS.wgt.sha256

# macOS
shasum -a 256 -c DirigeraJS.wgt.sha256
```

Verification should report `DirigeraJS.wgt: OK`. These are workflow artifacts retained according to the repository's artifact policy. Install it like a release, with the signing options and steps in the [installation guide](install.md#4-set-the-signing-options).

For maintainers: [versioning and release publishing](../RELEASING.md).

## Desktop browser preview

```sh
npm install       # once
npm run preview   # http://127.0.0.1:8000/
```

The preview runs the real UI in a desktop browser with sample data, for layout, navigation, themes and wallpaper work. Hub behaviour still needs the TV. The bundle is rebuilt on every reload, and theme files in `themes/` are read again, so a change shows up on refresh.

### What is sample data

Without Tizen APIs the app labels itself **Sample data · browser preview** and makes no hub or weather network requests:

- **Hub:** a sample DIRIGERA at `192.0.2.10` (a documentation address, never a real hub), already paired, with lights (one with colour), outlets, two scenes and indoor sensors (temperature, humidity, CO₂, PM2.5 and VOC). Discovery, status, pairing and device commands are answered locally, so the Dirigera screens can be walked through.
- **Weather:** a 14-day sample forecast in the browser's own time zone, named after the location typed in Settings (overcast today, then rain, snow and clear days in turn). Sunrise is around 08:10 and sunset around 16:05, so the expanded forecast's daylight and the wallpaper's time of day follow the computer's clock.
- **Secrets:** the sample token and hub identity are never saved.

### Keys and mouse

| Remote | Keyboard |
|---|---|
| Arrows | Arrow keys |
| OK | Enter |
| Back | Esc |
| CH▲ / CH▼ | Page Up / Page Down |
| ▶❚❚ (light settings) | P |

The mouse works too: click tabs, rows, tiles, scenes, the weather card, days and rooms, and scroll the details panel with the wheel.

### Wallpaper URL parameter

The only supported URL parameter is **`scene`**. It fixes the wallpaper's weather and time of day, and optionally its landscape:

```text
http://127.0.0.1:8000/?scene=CONDITION,PHASE,LANDSCAPE
```

To see it:

1. Run `npm run preview` and open the preview in your browser.
2. In **Settings → Home screen → Wallpaper**, choose **Forest**, **Cityscape** or **Lakeside**, either **Static** or **Animated**. Wallpaper is **Off** by default; `scene` does not turn it on.
3. Open one of these URLs and return to **Home**, where the wallpaper is shown:

| Example | Wallpaper shown |
|---|---|
| [`?scene=clear,day,forest`](http://127.0.0.1:8000/?scene=clear,day,forest) | Clear daytime sky above the low forest silhouette. |
| [`?scene=clear,dusk,lake`](http://127.0.0.1:8000/?scene=clear,dusk,lake) | A cabin and the setting sun reflected in the lake. |
| [`?scene=overcast,day,city`](http://127.0.0.1:8000/?scene=overcast,day,city) | Daytime office lights. |
| [`?scene=rain,night,city`](http://127.0.0.1:8000/?scene=rain,night,city) | Rain at night above the city silhouette. |
| [`?scene=snow,dusk,city`](http://127.0.0.1:8000/?scene=snow,dusk,city) | Snow at dusk above the city silhouette. |
| [`?scene=partly,dawn`](http://127.0.0.1:8000/?scene=partly,dawn) | Partly cloudy dawn, using the landscape selected in Settings. |
| [`?scene=storm`](http://127.0.0.1:8000/?scene=storm) | Storm in daytime, using the landscape selected in Settings. |

Use lowercase values, separated by commas in this order:

| Position | Accepted values | If omitted or invalid |
|---|---|---|
| `CONDITION` | `clear`, `partly`, `overcast`, `fog`, `rain`, `snow`, `storm`, `neutral` | Required. An unknown condition disables the override. |
| `PHASE` | `night`, `dawn`, `day`, `dusk`, `twilight` | Defaults to `day`. |
| `LANDSCAPE` | `forest`, `city`, `lake` | Uses the landscape selected in Settings. To specify a landscape, include a phase first. |

**`scene` changes only the wallpaper.** It does not change the weather widget's sample forecast, the clock, the selected city, or saved settings. It works in both Static and Animated mode and is ignored on the TV. Reload after editing the URL; remove `?scene=...` and reload to follow the sample weather and the computer's time again.

There are no `?theme=`, `?city=` or `?mode=` parameters. Choose those preferences in Settings, or use the browser console as described below.

### Saved preview preferences

Preferences are stored in this browser under `localStorage['dirigerajs.preview.settings']`, separately from the TV's settings. Use **Settings** for normal changes. For a repeatable preview setup, these are the supported saved fields:

| Field | Values | Default |
|---|---|---|
| `title` | Text, up to 16 characters; displayed in capitals. | `"DIRIGERA"` |
| `location` | City name, optionally followed by a country after a comma. Labels the sample weather; it does not fetch live weather. | `""` |
| `theme` | A theme ID from the JSON files in [themes/](../themes/README.md), e.g. `"midnight"`, `"forest"`, `"catppuccin-latte"`. | `"midnight"` |
| `wallpaperMode` | `"off"`, `"static"`, `"animated"`. | `"off"` |
| `wallpaperScene` | `"forest"`, `"city"`, `"lake"`. | `"forest"` |
| `wallpaperIntensity` | `"subtle"`, `"balanced"`, `"vivid"`. | `"balanced"` |
| `temperatureUnit` | `"C"`, `"F"`. | `"C"` |
| `timeFormat` | `"12"`, `"24"` (strings). | `"12"` |
| `showSeconds` | `true`, `false`. | `false` |
| `screenMovement` | `true`, `false`; periodic dashboard movement to reduce burn-in. | `true` |
| `navigationSounds` | `true`, `false`. | `false` |
| `navigationSoundLevel` | `"low"`, `"medium"`, `"high"`. | `"medium"` |

For example, paste this into the preview tab's **DevTools → Console**, then open a scene URL above. It keeps your other saved preferences:

```js
localStorage.setItem(
    'dirigerajs.preview.settings',
    JSON.stringify({
        ...JSON.parse(localStorage.getItem('dirigerajs.preview.settings') || '{}'),
        location: 'Example city',
        theme: 'catppuccin-latte',
        wallpaperMode: 'animated',
        wallpaperScene: 'city',
        timeFormat: '24',
        showSeconds: true
    })
);
location.reload();
```

To reset the preview's preferences and cached sample weather, and remove any scene override:

```js
localStorage.removeItem('dirigerajs.preview.settings');
localStorage.removeItem('dirigerajs.preview.cache.weather');
location.assign(location.pathname);
```

To refresh only the sample forecast, remove `dirigerajs.preview.cache.weather` and reload. Preferences belong to the exact browser origin: `localhost`, `127.0.0.1`, and different ports each have separate saved settings.

### Server port, motion and screen size

To use another port:

```sh
PREVIEW_PORT=8001 npm run preview
# Open http://127.0.0.1:8001/ and use :8001 in the scene URLs above.
```

**Static versus Animated:** both use the same artwork and update with the weather and time of day. Static keeps clouds and precipitation still and switches at once; Animated moves them and blends weather and daylight changes over ten seconds. A `scene` URL holds the chosen condition and phase fixed in either mode.

If Animated appears still, check that the wallpaper is visible on Home and that the system is not requesting **reduced motion**. On macOS, check **Accessibility → Display → Reduce motion**; in Chrome DevTools, check **Rendering → Emulate CSS media feature prefers-reduced-motion**. A reduce-motion preference makes Animated behave as Static.

For the TV layout, set the browser's **viewport** to **1920 × 1080**, for example with the DevTools device toolbar. The layout also adapts to smaller viewports.

### Developer checks

- The preview loads `preact/debug`, so Preact reports mistakes (bad keys, hook misuse, invalid nesting) in the browser console. The TV build leaves it out; `tests/ui.js` checks that.
- `index.html` loads Samsung's TV APIs from `$WEBAPIS/webapis/webapis.js`, a path only the TV resolves. The preview server answers it with an empty script, so the console stays clean; the app runs without those APIs in the browser.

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
| `js/main.jsx` | Entry point: picks the platform, creates the store, renders `<App>` and starts the foreground lifecycle. |
| `js/lifecycle.js` | Owns visibility-aware initialization, weather/device polling, service heartbeats and screensaver error reporting; ignores queued work from earlier foreground sessions. |
| `js/components/` | Preact components: `App` (wires the hooks, actions and click handlers, renders the page), `Home` (burn-in shift; dashboard or expanded forecast), `TabBar`, `RowList` (sectioned rows + TV text entry), `Panel` (the scrollable details pane), `LightSettings` (one row component per setting), `Icon` (inline SVG icons). |
| `js/components/home/` | Home's parts: `Clock`, `WeatherCard` (now, outdoor readings, hourly, indoor summary), `Devices` (scene chips and room sections), `ClimateWarnings`, and the `useDensityFit` hook. |
| `js/components/forecast/` | The expanded forecast: `ForecastDetails` (entry), `Indoor` (strip and readings), `DayPanel`, `DayChart`, `DayList`, and day names in `dates.js`. |
| `js/components/panel/` | The details pane's content: `ThemeGallery`, `SettingsPanel` (themes, clock options), `DirigeraPanel` (status card and inventory tree), `DiagnosticsPanel`. |
| `js/components/use*.js` | Hooks: `useStore`, `useRemoteKeys` (document key listeners, newest view), `useLongPress`, `useForecastIdle`, `useHomeMenu` (auto-hiding top bar), `useNavigationSound`, `useKeepInView`. |
| `js/nav.js`, `js/view.js` | Remote-key navigation as a pure function: `handleKey(view, key, rowCount, layout, panelNodes)` → new view and effect, dispatched to one handler per focus region; lists, trees, and spatial movement (`gridMove`) through items laid out on lines: the Home tiles and the theme gallery. `view.js` names the pages and regions (`View.inForecast(view)`). |
| `js/hints.js`, `js/long-press.js`, `js/engine.js` | Footer key hints and the connection chip text; the OK long-press state machine (timers injected); the browser-engine estimate for Diagnostics. All pure. |
| `js/rows.js`, `js/tiles.js`, `js/tree.js`, `js/themes.js` | Row lists for each page and the details pane's nodes (`panelTree`), Home tiles with their room sections and positions and a light's setting rows, the inventory tree, and the theme palettes and gallery cards, as pure functions of store and view state. |
| `themes/`, `js/theme-files.js` | The themes, in one folder: each `.json` file is a family (one gallery line with all its colours; `theme.schema.json` describes them) and each `.css` file a style (the look), with a guide for adding either; and their loader: Node reads the folder, the build bundles the families into `app.js` and the styles into `app.css`. |
| `js/weather.js` | Open-Meteo URLs, place choice and forecast parsing (pure). |
| `js/climate.js` | Indoor climate from the hub's sensors: summaries, sensor merging, warnings, detail rows, strip readings, VOC trend (pure). |
| `js/wallpaper.js`, `js/components/Wallpaper.jsx`, `js/components/WallpaperDetails.jsx`, `js/components/wallpaper-landscape.js`, `js/components/wallpaper-art.js`, `js/components/wallpaper-bitmap.js`, `js/components/wallpaper-presenter.js` | The Home wallpaper: the scene for the weather and daylight and its theme-toned colours (pure); the component, which paints the cloud bands and precipitation and fades them; the generated SVG artwork (forest, city and lakeside landscapes, cloud bands, rain and snow tiles); the scenery composed into one SVG and rasterized into a cached canvas (freed when Wallpaper is Off); and the ten-second crossfade between scenery bitmaps. |
| `js/forecast.js`, `js/advice.js` | Expanded forecast rules: temperature scale and bars, summary sentence, alerts, chart geometry, wind and daylight wording; airing advice (pure). |
| `js/store.js`, `js/store/` | App state and actions, no DOM; notifies subscribers on change. `store.js` joins the parts in `store/`: `core` (state, log, saving settings, shared checks and requests), `settings`, `weather`, `pairing` (address, certificate trust, pairing phases `idle → starting → waiting → saving`), `devices` (inventory and device control) and `service` (start-up, heartbeat, diagnostics). |
| `js/platform/tizen.js` | Service calls over trusted message ports, KeyManager token, `localStorage` settings and cache, public JSON requests, screen saver, exit. |
| `js/platform/preview.js` | Same interface with sample data for the desktop browser preview. |
| `js/model.js`, `js/credential-store.js` | Settings normalization; KeyManager wrapper. |
| `shared/` | Protocol constants and validation used by both UI and service. |
| `service/` | Node 4.4.3 web service: hub HTTPS with pinning (`hub.js`), mDNS (`mdns.js`), message dispatch (`service.js`). |

## Home layout and input timing

Clock and weather share one open column without an independent scrollbar. `useDensityFit` measures the card against the available height and selects the full, compact or tight layout. Smaller layouts hide outdoor statistics, then reduce clock and section spacing and hide the feels-like line. The hourly forecast and indoor summary remain visible. Extremely small windows can scroll the page as a whole.

The weather card redraws every minute, choosing the upcoming six hours at draw time so past hours drop out even without a successful refresh. The foreground lifecycle polls devices every minute and checks whether weather needs refreshing; scheduled work pauses while hidden. Minimal view preserves focus and device scroll position. Its wake gesture consumes the complete key press, including repeats, until release; returning from suspension starts a fresh inactivity minute.

`js/long-press.js` distinguishes a short OK press from a hold on a device tile. Holding for 600 ms opens light settings. A short press acts after a 250 ms release grace period: some TVs emit repeated press/release pairs while a key is held, and another press during that grace period continues the hold instead of switching the device repeatedly. `tests/long-press.js` checks both kinds of key repeat with injected timers.

Navigation audio recovers on the next gesture after app resume and discards stale ticks instead of replaying a backlog. Temperature settings change presentation only; cached weather and sensor readings stay in Celsius.

## UI ↔ service messaging

Both sides use **trusted** message ports, so only apps signed with the same certificate can send requests to the service or replies to the UI. While visible, the UI pings the service every minute and relaunches it if needed, so it keeps running while the dashboard is on screen. If the UI goes silent for 10 minutes (closed with Home, killed, or suspended), the service exits; it is relaunched automatically when the UI resumes.

## Hub API

Pairing: **Start pairing** begins the hub's PKCE pairing, then the service retries the token exchange throughout the hub's one-minute pairing window (the hub refuses it until its action button is pressed) and the UI saves the token in KeyManager when it is accepted, so there is no Complete pairing button. **Cancel pairing** stops the retries.

Device control uses `PATCH /v1/devices/{id}` with `[{"attributes": {...}}]` and `POST /v1/scenes/{id}/trigger`, as used by community DIRIGERA clients; confirm them on your hub.

The hub reports IKEA's climate and air sensors as `deviceType: "environmentSensor"`. The service reads these attributes (names as used by community DIRIGERA clients such as [Leggin/dirigera](https://github.com/Leggin/dirigera); Diagnostics lists what your hub actually sends, so a different name shows up there):

| Reading | Hub attribute | VINDSTYRKA | ALPSTUGA | TIMMERFLOTTE |
|---|---|---|---|---|
| Temperature (°C) | `currentTemperature` | ✓ | ✓ | ✓ |
| Humidity (%) | `currentRH` | ✓ | ✓ | ✓ |
| PM2.5 (µg/m³) | `currentPM25` | ✓ | ✓ | |
| VOC index | `vocIndex` | ✓ | | |
| CO₂ (ppm) | `currentCO2` | | ✓ | |
| Battery (%) | `batteryPercentage` | | | ✓ |

A sensor that the hub lists as several devices (TIMMERFLOTTE over Matter can arrive as one device for temperature and one for humidity) is shown as one sensor with all its readings. Parts belong together when the hub links them (`relationId`), when their ids differ only in a `_1`/`_2` suffix, or when they have the same name and room and measure different things; Diagnostics shows each hub device's id and relation, to see how a sensor was matched.

## Feature internals

**Home.** Tiles are refreshed from the hub every minute while the app is visible. Hub polling, weather refresh checks and service heartbeats pause while the app is hidden; returning refreshes the data and restarts one set of timers. Starting in a hidden browser tab defers initialization until the tab is shown. Screensaver control failures are reported in Diagnostics on startup or resume. The weather is fetched from [Open-Meteo](https://open-meteo.com/) (no API key), cached, and renewed every 20 minutes.

**Indoor climate.** The rules (summaries, sensor merging, warnings, ratings, VOC trend) live in `js/climate.js`; the limits and their sources are in the user guide's [Indoor climate](user-guide.md#indoor-climate) section.

**Expanded forecast.** The forecast is fetched with every hour of the 14 days, daily sunrise, sunset, day length and wind, and yesterday (for the day-length change). The summary, alerts, chart geometry and wording rules are in `js/forecast.js`; the airing advice in `js/advice.js`.

**Themes.** Every theme meets the readability rules in [themes/README.md](../themes/README.md), and `tests/themes.js` checks them. Themes are JSON files in [`themes/`](../themes/README.md), one per gallery line, so a new one can be added without touching the code. A previously saved theme that no longer exists switches to Midnight.

**Wallpaper.**

- **Readability.** The base scene uses OKLCH to tone colours towards the theme while keeping text, cards and focus outlines legible. Balanced and Vivid use separate tints for translucent details. The renderer checks the blended colour at Vivid opacity, allowing for overlapping snow, then uses the same tint at a lower opacity for Balanced. Rain and snow appear lighter against dark skies and darker against light skies. `tests/wallpaper.js` checks base colours and compares effect visibility against the sky across all themes.
- **Behaviour:** the wallpaper shows only behind the Home dashboard (not other pages, the expanded forecast or a light's settings), never takes focus, and pauses while the app is hidden. In Animated mode a weather or daylight change blends over ten seconds: the new scenery bitmap fades in over the old one (then the old one is released), and the cloud bands and rain or snow fade their opacity and colour over the same ten seconds. A layer coming in starts transparent; one going out fades first and then stops rendering; rain changing to snow fades the snow in. Static, returning to Home, resuming and resizing switch at once. Clouds and precipitation move only in Animated mode. Setting Wallpaper to Off frees the cached scenery bitmap (about 8 MB at 1080p). Where the engine reports a reduced-motion preference, Animated draws as Static. If it cannot be drawn, the theme background stays and one error is logged.
- **Rendering.** The sky, sun or moon, landscape and fixed windows share a cached canvas rasterized from SVG. CSS transforms move two narrow cloud bands and tiled precipitation masks. Balanced and Vivid use differently sized snow patterns with separate speeds and sideways drift. Tower windows have independent CSS opacity animations throughout the day. The current wind speed and hourly direction control cloud motion and precipitation tilt. The weather code and hourly precipitation set the strength. The wallpaper reuses the forecast moon calculation and rounds illumination to whole percentages for the bitmap cache. A new random seed on each Home visit sets the timing of the smaller CSS animations. Subtle keeps a single precipitation layer and fixed windows. No animation needs a JavaScript frame loop. Obsolete image decodes are cancelled, replaced bitmaps are released, and a resize redraws at the new viewport size.

In the browser preview, `?scene=<condition>,<phase>[,<landscape>]` fixes the scene (see [Wallpaper URL parameter](#wallpaper-url-parameter)).

**Measuring on the TV.** Build with `npm run build -- --sourcemap`, install, and attach the TV's remote Web Inspector. With Animated on Home, record 10 minutes in the Performance panel while pressing arrows across the tiles every few seconds: the time from each key event to the focus outline's paint should stay under 100 ms, and frames should hold about 30 fps or better without long stalls. Repeat with Wallpaper Off for comparison. Then move between Home, Settings and the expanded forecast at least 20 times and take heap snapshots after warm-up and after 30 minutes: there should be at most one `.wallpaper` element, one wallpaper interval and no growth that remains after garbage collection. These measurements have not been taken on a TV yet; record the results here when they are.

**Moon phases.** Clear and partly cloudy night icons use a locally calculated moon phase rather than a fixed crescent. Hourly icons use the forecast hour converted with the weather location's UTC offset; today's phase uses the current instant, and future daily details use place-local noon. The illustrated disc shows the calculated illuminated fraction, with conventional orientation reversed for southern latitudes. This is a hemisphere convention, not a simulation of the moon's changing tilt above the horizon. Whole-day weather rows keep daytime condition symbols; "Today · Now" in the day panel describes current conditions.

Calculations adapt [SunCalc v1.9.0's moon illumination formulas](https://github.com/mourner/suncalc/blob/v1.9.0/suncalc.js), using approximate solar and lunar positions. They work offline and add no API calls. Results are suitable for weather icons, not exact astronomical event timing. Missing hourly timezone information uses a generic night symbol, and missing future-day phase information is labelled unavailable. The [SunCalc licence](../licenses/suncalc.txt) is included in the app package. Regression tests compare primary phases against [US Naval Observatory reference times](https://aa.usno.navy.mil/calculated/moon/phases?date=2024-04-06&format=p&nump=4).

## Tests

```sh
npm install   # once
npm test      # lint + all test files below
```

The lint also checks hooks (`eslint-plugin-react-hooks`: the rules of hooks and effect dependencies).

Code style is Prettier's (`.prettierrc.json`: 4 spaces, single quotes, 120 columns, no trailing commas, which Node 4.4.3 would reject in calls). Prettier is not a project dependency: with it installed globally, `npm run format` rewrites the files and `npm run format:check` lists those that differ.

`tests/store.js` drives the store against a scripted fake platform: token restore and orphan removal, address changes and reset, certificate trust and change, rejected tokens, one-operation-at-a-time, every pairing phase including cancellation and storage failure, and heartbeat reporting. `tests/tizen-platform.js` checks the Tizen wiring with a fake `tizen` object: trusted ports only, service launch on first call, reply matching, timeouts, quit, and that the token never reaches `localStorage`. `tests/nav.js` checks remote navigation region by region (tabs and lists, theme gallery, Home tiles, light settings, weather card, expanded forecast) and its edge cases; `tests/view.js` the page and region helpers and `focusChanged`; `tests/hints.js` the footer hints and connection chip; `tests/long-press.js` the OK hold with a fake clock (short and long presses, key repeats, press/release pairs); `tests/engine.js` the browser-engine estimate; `tests/moon.js` the moon phases and icons. `tests/ui.js` checks row building and the details pane's nodes directly, then runs the real esbuild bundle in jsdom (browser-preview mode) with remote key codes: tabs, text entry save/cancel, theme tree and persistence, the Wallpaper section (saving, Home only, no extra timers after 20 trips to the forecast), mouse clicks, Diagnostics, sample pairing, and two-step Forget. It also checks that the bundle parses as ES2018. `tests/climate.js` checks the indoor-climate summaries, sensor merging, warnings, detail rows, strip readings and VOC trends. `tests/forecast.js` checks the expanded forecast's scale, bars, rain display, summary sentences, alerts and chart geometry; `tests/advice.js` the airing advice. `tests/themes.js` checks every theme file's fields against `themes/theme.schema.json`, then the contrast rules of every theme (`node tests/themes.js --report` prints each theme's margin). A GitHub Actions workflow runs `npm test` on every pull request. `tests/wallpaper.js` checks the wallpaper's modes and landscapes, weather codes, daylight at the weather location (dawn, dusk, date rollover, missing sun times), stale and changed-location fallbacks, the preview scenes, and readability of every scene colour for every theme and landscape; the bitmap cache (cancelled and failed decodes, the cache hit, releasing replaced bitmaps, freeing on Off); the crossfade (at most two surfaces, cleanup on interruption and unmount); delayed rendering; and the component's lifecycle (no work while hidden, one timer, cloud and precipitation fades before they stop rendering). `tests/wallpaper-canvas.js` is not a test but the image and canvas stand-in that it and `tests/ui.js` share, since jsdom cannot decode images. `tests/credentials.js` checks KeyManager loading, replacement, and removal without a plaintext fallback. `tests/pairing.js` checks pairing retry, cancellation, and expiry without a network socket. `tests/lifecycle.js` checks hidden startup, pause/resume, duplicate events, queued callbacks and delayed screensaver errors with fake timers. `tests/smoke.js` starts a fake HTTPS hub and covers certificate pinning before request bytes, PKCE pairing, inventory, HTTP parsing, and mDNS packet parsing; it needs `openssl` and permission to listen on `127.0.0.1`.

After installing a signed WGT, check that Diagnostics shows the service and the browser engine (trusted ports need both parts signed by the same certificate). Pair once, restart the TV app, and check that the KeyManager pairing survives while `dirigerajs.state` contains no token. Then check automatic pairing after a hub button press, cancellation, inventory, and Forget pairing on the TV. mDNS depends on UDP multicast; manual IP remains available.

## License checks

These notices and license texts are included in the WGT. The build rejects missing notices and checks that the packaged Preact notice matches the installed dependency. After building, `node scripts/package-licenses.js` checks the generated WGT; `node tests/licenses.js` builds and verifies the package and exercises missing/corrupted notice failures.

## Releasing

See [RELEASING.md](../RELEASING.md) for versioning, tagging and publishing releases, and for updating dependencies.
