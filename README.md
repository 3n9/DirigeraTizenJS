# DirigeraTizenJS

A Tizen 5 Samsung TV web app for an IKEA DIRIGERA hub. The UI is built with [Preact 10](https://preactjs.com/) and bundled by esbuild for the TV's Chrome 63 web engine. A packaged Node web service performs local hub HTTPS with certificate pinning and mDNS discovery; the UI and service communicate through Tizen message ports. The service, discovery, status, manual pairing, and inventory flows passed on the TV in the earlier version. Automatic pairing and secure token storage passed on the TV in version 0.3.0. The Home dashboard, device control, Channel keys and screen-saver control still need a TV check. The browser-only HTTPS diagnostic fails as expected because the browser cannot accept the hub's local certificate or cross-origin response.

**Install it on your TV:** follow the [installation guide](docs/install.md) (Apps2Samsung, Developer Mode and a release download), then [set it up](docs/setup.md) (being written).

## Why DirigeraTizen?

I built this for my own home, where IKEA's DIRIGERA hub runs the lights and I don't run Home Assistant or any other home server. I wanted three things:

- **A remote anyone can use.** When my aunt stays over, or an Airbnb guest arrives, handing them the TV remote is far easier than asking them to install the IKEA app, create an account and get access to my hub. Everyone already knows how to use a remote.
- **A simple dashboard.** A calm screen with the clock, today's weather and the lights, instead of yet another app on yet another phone.
- **Nothing extra to run.** The app talks to the hub directly over the home network: no server, no Raspberry Pi, no cloud account.

It turned out to be useful in a few more ways:

- **For people who don't use smartphones.** Older relatives, or anyone who finds phone apps fiddly, can switch lights from the sofa. Text is large and readable from across the room, every theme meets strict contrast rules, and optional navigation sounds confirm each key press.
- **Guests can switch lights without changing your home.** They never get your IKEA account or the IKEA app, so they cannot edit rooms, devices or automations on the hub. (The app's own Dirigera tab can still forget the pairing with the hub, after OK is pressed twice; that unpairs the TV but changes nothing on the hub.)
- **Air quality at a glance.** With IKEA's air-quality sensors (VINDSTYRKA, ALPSTUGA), Home shows indoor temperature, humidity, CO₂ and particles, warns when a reading needs attention, and says when it is a good time to air out (see [Indoor climate](#indoor-climate)).
- **Small warnings you would otherwise miss:** sensors with low batteries, and the forecast's alerts for the first frost, black ice, heavy rain or snow, and strong gusts (see [Expanded forecast](#expanded-forecast)).

## Screens

- **Home:** an always-on dashboard: clock and date, current weather, outdoor stats and the next six hours for the saved location ([Open-Meteo](https://open-meteo.com/), no API key, cached, renewed every 20 minutes), and the hub's devices laid out like a Home Assistant area dashboard: scenes as a row of chips, then a section per room (with how many lights are on) holding a tile for each light and outlet, with a round icon that fills in when it is on and a brightness bar (sensors and remotes are left out). Holding OK on a light opens its settings for power, brightness, warmth and, on colour bulbs, colour presets, hue and saturation. Indoor climate from the hub's sensors appears in Inside stat boxes below the hourly forecast and a warning line above the scenes that shows only while a reading needs attention (see [Indoor climate](#indoor-climate)). Clock and weather share an open column without a weather panel background or an independent scrollbar. The weather outline appears on focus. The column adapts to its measured height: outdoor statistics are hidden when space is limited; on shorter screens the clock and section spacing become more compact and the feels-like line is also hidden. The six-hour forecast and indoor summary stay on Home. The next six hours are picked when the card is drawn, so hours that have passed drop out even while the TV is offline; when a refresh fails the last forecast stays, and the card says "Update failed · from HH:MM" in red. Extremely small windows can scroll the page as a whole. The clock shows 12-hour time by default, with a smaller am/pm label on the same line. The hourly forecast and the weather update time follow the same 12/24-hour setting. Focus the weather card and press OK for the expanded forecast (see [Expanded forecast](#expanded-forecast)). The change shows at once and is undone if the hub refuses it. Tiles are refreshed from the hub every minute while the app is visible. Hub polling, weather refresh checks and service heartbeats pause while the app is hidden; returning refreshes the data and restarts one set of timers. Starting in a hidden browser tab defers initialization until the tab is shown. Screensaver control failures are reported in Diagnostics on startup or resume. While the app is open the TV screen saver is off, and the dashboard shifts a few pixels every three minutes to help reduce burn-in; Settings → App → Screen movement turns this off. An optional illustrated wallpaper can sit behind the dashboard (see [Wallpaper](#wallpaper)).
- **Settings:** location for the weather (the part after a comma chooses between places with the same name), Theme, Wallpaper and Clock sections, and room/accessory placeholders. Rows marked › open options on the right. Clock shows a 12-hour/24-hour choice and a Show seconds switch; OK changes the focused one. Theme opens a gallery: one line of preview cards per group, each a miniature of the theme (page, top bar, a tile that is on and one that is off). There are 24 themes in nine groups, each with its own look as well as colours. **Default** is Midnight, Deep blue and Forest. **Metro** (flat, square, typographic, solid colour for lights that are on) has Cobalt, Teal and Emerald. **Material** (Material 3 dark tonal palettes, pill tabs, rounded cards that grow on focus) has Violet, Green and Blue. **Glass** (translucent panes over soft colour glows, focus lifts the pane, lights that are on glow in the accent colour) has Dusk, Graphite and Aurora. Kanagawa, Fox (Nightfox, Nordfox, Carbonfox), Rosé Pine and Catppuccin keep their editor colours, adjusted for a TV. **Daylight** holds the two light themes (Rosé Pine Dawn and Catppuccin Latte) for bright rooms. Every theme meets the readability rules in [themes/README.md](themes/README.md), and `tests/themes.js` checks them. A previously saved theme that no longer exists switches to Midnight. Themes are JSON files in [themes/](themes/README.md), one per gallery line, so a new one can be added without touching the code.
- **Dirigera:** choices grouped into Connect (mDNS discovery or manual IPv4 address, hub status and certificate trust, pairing with automatic completion after the hub button press) and Manage (refresh, forget, diagnostics). On the right, a status card shows whether the hub is paired, the next setup step, the hub address and the pinned certificate, and below it the rooms and devices as a tree: rooms (with their device count; a device's state, readings and battery show when its room is opened), devices without a room, and scenes, each with an icon. Devices that report a battery (remotes, sensors, blinds) show its level; 15% or less is marked red, and the heading counts low batteries. Device counts treat a sensor that the hub lists as several devices as one.
- **Diagnostics:** service version and interfaces, estimated Chromium version, every sensor's numeric attributes under the hub's own names (to check what the hub really sends), a log, and the intentionally failing browser-only HTTPS test. Open it from Dirigera.

On Home, one minute without input fades out the top bar, footer (hints and messages), and the entire devices panel (warnings, scenes and room tiles), leaving a minimal view of the clock, weather and wallpaper. OK while the Home tab is focused enters this view immediately. The weather focus outline also disappears. The first remote key restores all controls without performing an action; repeats of that held key are ignored until release. Remote focus and device scroll position are preserved, and the clock/weather stay in place. All controls stay visible in Settings, Dirigera, Diagnostics, the expanded forecast, and light controls. Pointer activity also restores them, and returning from app suspension starts a fresh minute. This view keeps the app running; the existing Screen movement setting still applies.

The top bar shows the connection state as a coloured chip (green: hub connected, amber: pairing or preview, red: not paired or hub unavailable) and, away from Home, the time. Settings → App → App title changes the text at the left of the bar (16 characters maximum; blank restores DIRIGERA). The bottom line of the screen always shows the keys that work where the focus is. Toast messages clear after six seconds; Diagnostics retains the log. The row whose action is running shows its progress. Settings → Accessibility → Navigation sounds enables audible feedback for focus movement, actions, and Back; it is off by default and saved with the other preferences. Sound level cycles through Low, Medium (default), and High without changing TV volume; Test sound previews the chosen level even when navigation sounds are off. Audio recovers on the next gesture after app resume and discards stale ticks instead of replaying a backlog. Settings → App → Temperature unit switches all displayed weather and indoor sensor temperatures between Celsius (default) and Fahrenheit, and wind speed between m/s and mph; cached readings stay in Celsius and update immediately.

## Remote control

Focus is in the **top menu**, the **weather card**, a **scene chip** or **device tile** on Home, the **choices** or **details panel** on other screens, or a **text entry**. Each screen remembers its focused row while the app runs.

**Top menu**

| Key | Action |
|---|---|
| Left / Right | Previous / next screen (wraps around) |
| Down | Into the screen: the choices, or the weather card on Home |
| Back / Esc | From Settings or Dirigera: return to the Home menu. From Home: exit the app (the browser preview tab stays open). |

**Choices list** (Settings, Dirigera, Diagnostics)

| Key | Action |
|---|---|
| Up / Down | Previous / next row; Up on the first row goes to the top menu |
| CH▲ / CH▼ | Five rows up / down |
| OK | Run the focused row |
| Right | Into the details panel |
| Left | Top menu |
| Back | Top menu; on Diagnostics, back to Dirigera |

Settings starts with no subsection open. Focus **Theme** or **Clock** (marked ›) and press OK or Right to open its options; leaving the pane or choosing another row hides them.

**Theme gallery** (Settings › Theme; opens on the current theme)

| Key | Action |
|---|---|
| Left / Right | Previous / next theme in the group; Left on the first one returns to the choices |
| Up / Down | The group above / below, to the card in the nearest position |
| CH▲ / CH▼ | Three groups up / down |
| OK | Use the focused theme (applies at once) |
| Back | Back to the choices |

**Home: scenes and device tiles** (a line of scene chips, then each room's devices, 3 per line)

| Key | Action |
|---|---|
| Arrows | Move to the next item in that direction: Left/Right along a line, Up/Down to the nearest item in the line above or below (across rooms). Left from the start of a line reaches weather; Up from the scenes goes to the top menu |
| OK (press) | Switch the light or outlet on/off (when OK is released), or run the scene |
| OK (hold about 0.6 s) | Open the light's settings, like YouTube's long press. A device without brightness or warmth just switches. A short press switches once OK has been released for 0.25 s, so TVs that report a held key as repeated press/release pairs still see a long press. |
| ▶❚❚ Play/Pause (P in the browser) | Open the light's settings without holding OK |
| CH▲ / CH▼ | Brightness up / down by 10% (from 1% to 100%). CH▲ on a light that is off turns it on at 10%. |
| Back | Top menu |

**Light settings** (hold OK or press ▶❚❚ on a light; it opens on Brightness)

| Key | Action |
|---|---|
| Up / Down | Power, Brightness, Warmth, Colour, Hue, Saturation (the rows the light supports; the last three for colour bulbs) |
| Left / Right, CH▼ / CH▲ | Brightness down / up by 10%; warmer / cooler by a tenth of the light's own range (IKEA white-spectrum bulbs: 2202–4000 K); Colour: previous / next preset (Red, Orange, Yellow, Green, Blue, Purple), applied at once; Hue: 15° around the colour wheel; Saturation: 10% down / up. Changing warmth makes a colour bulb white again; changing colour leaves white. |
| OK | Switch the light on/off, from any row |
| Back | Close |

**Weather card and expanded forecast**

| Key | Action |
|---|---|
| Down from Home menu | Focus the weather card, even when no devices are paired |
| OK on weather card | Open the expanded forecast on today |
| Right on weather card | Focus the device tiles when available |
| Up / Back on weather card | Return to the top menu |
| Up / Down in expanded forecast | Choose a day within a column; Up from the first day focuses the indoor strip, which then shows every sensor reading |
| Left / Right, CH▲ / CH▼ in expanded forecast | Move between the two columns of days |
| Back / OK in expanded forecast | Return to the weather card (also after ten minutes without a key) |

**Details panel: scrolling text** (Settings, Diagnostics log, Dirigera before the inventory is loaded)

| Key | Action |
|---|---|
| Up / Down | Scroll a few lines |
| CH▲ / CH▼ | Scroll a page |
| Left / Back | Back to the choices |

**Details panel: inventory tree** (Dirigera, once rooms and devices are loaded)

| Key | Action |
|---|---|
| Up / Down | Previous / next room or device |
| CH▲ / CH▼ | Five lines up / down |
| OK | Open or close the focused room |
| Right | Open the focused room, or step into it when it is already open |
| Left | On a device: go to its room. On an open room: close it. On a closed room: back to the choices. |
| Back | Back to the choices |

**Text entry** (Location, Hub IPv4 address)

| Key | Action |
|---|---|
| OK, or Done on the TV keyboard | Save |
| Back, or Cancel on the TV keyboard | Discard; focus stays on the row |

Leaving the field in any other way also discards the text. **Forget pairing** needs OK twice within 5 seconds.

In the desktop preview, use the arrow keys, Enter for OK, Esc for Back, Page Up/Down for CH▲/CH▼ and P for ▶❚❚; the mouse also works (see [Desktop browser preview](#desktop-browser-preview)).

## Indoor climate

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

- **Inside** (weather card): the median temperature and humidity of all reachable sensors, and the worst air rating (Good, Fair or Poor, from PM2.5 and CO₂).
- **Warnings** (Home, at most three lines, worst first): CO₂ above 1000 ppm (ventilate; above 1400 open a window now; with a forecast, the airing advice below replaces these words), PM2.5 above 35 µg/m³ (above 120 high), humidity outside 30–60%, sensor battery at 15% or less. Nothing is shown while all readings are fine.
- **Inside** (expanded forecast): one line per sensor with its room, temperature, humidity and air as icon readings; only a reading that needs attention is coloured (air then shows that reading, e.g. CO₂ 1180). Focus the strip for one card per sensor with every reading and its rating. Battery levels are left out here, since they need no daily watching: the Dirigera tab lists them, and a low battery appears as a Home warning. The VOC index is relative (100 is the sensor's own 24-hour average), so it gets a trend arrow (a change of 10 or more against the reading about 15 minutes earlier) instead of a rating.

Limits: humidity 30–60% is the ASHRAE comfort range ([NC DEQ](https://deq.nc.gov/media/1440/download)); PM2.5 bands follow IKEA's VINDSTYRKA colours (green up to 35, red above 120 µg/m³, [manual](https://www.manualslib.de/manual/976385/Ikea-Vindstyrka-Aa-2351597-2.html?page=14)); 1000 ppm CO₂ is Health Canada's residential guideline ([Health Canada](https://www.canada.ca/en/health-canada/services/publications/healthy-living/residential-indoor-air-quality-guidelines-carbon-dioxide.html)); the VOC index meaning is Sensirion's ([Atmotube](https://support.atmotube.com/en/articles/10450324-sensor-thresholds)). The rules live in `js/climate.js`.

## Expanded forecast

OK on the weather card opens the forecast on one screen (at 1080p), top to bottom:

- **Heading:** the place, and a summary sentence of the next seven days generated from the data: wet spells by kind and day ("Rain tomorrow and on Wednesday, snow on Sunday."), the coldest night, and "Turning colder/milder later in the week" when the late-week highs differ by 5° or more. Rain under 40% chance and 1 mm does not count.
- **Inside:** the indoor strip (see [Indoor climate](#indoor-climate)), and under it the **airing advice** when CO₂ is above 1000 ppm, or humidity above 60% while the outdoor air holds less water: "Good time to air out" when the current and next hour have known weather with no rain (under 30%), strong wind (10 m/s) or severe cold (−15°); otherwise "Air out from 4 pm, when the rain eases", or "Air out briefly" when no such two hours come within twelve. The same advice replaces "ventilate" in the Home warnings. Rules in `js/advice.js`.
- **Day panel:** the focused day (today at first): its condition and temperatures (today explicitly labelled "Today · Now" with the current temperature, and "feels like" only when it differs by 3° or more), its hours as a chart (a temperature line coloured by temperature with a faint fill, a 0° line on days that reach freezing, rain bars whose height is the chance and strength the amount with the likeliest hour labelled, a soft daylight tint from sunrise to sunset, sunrise and sunset times and each third hour's weather icon on the time axis; today shows the next 24 hours from the hour in progress, with a line at now), rain chance and amount, wind with a direction arrow and gusts, sunrise and sunset, the day length with its change from the day before, and the moon phase name and illuminated percentage. Its alerts are spelled out here.
- **Days:** two columns, the next 7 days and the week after, one row each: icon, low, a bar on one temperature scale shared by all 14 days (blue when cold to red when warm; today's has a dot at the current temperature), high, rain when the chance is 20% or more (amount from 1 mm; inches with Fahrenheit), and a warning icon for an alert. The unit is named once in the column heading. Weekend days share a shaded band.
- **Alerts:** freezing rain, black ice (rain on a day spanning 0°), heavy rain or snow (10 mm or more), strong gusts (17 m/s, 61 km/h, or more) and the first frost after milder nights. Today's and tomorrow's also appear among the Home warnings. Rules in `js/forecast.js`.

Weather icons are drawn SVG in a muted colour per condition (sun amber, rain blue, snow ice, storm violet; darker tones on light themes). The forecast is fetched with every hour of the 14 days, daily sunrise, sunset, day length and wind, and yesterday (for the day-length change).

## Wallpaper

Settings → Home screen → Wallpaper puts an illustrated landscape behind the Home dashboard, with mostly open sky, a small sun or moon and three faint, tapered cloud wisps across two cropped bands. **Forest** (ridges and fir trees) and **Cityscape** (a skyline with dim night lights) sit in a narrow strip at the bottom; the upper 80% stays free of scenery. Each comes **Static** (updated with the weather and time of day) or **Animated** (with sparse drifting clouds and a light hint of rain or snow); **Off** (the default) keeps the theme's own background. The landscape is saved separately, so switching Off and back keeps it. The theme still sets the colours, and Screen movement stays a separate setting.

- **Weather:** the current conditions for the saved location choose the scene: clear, partly cloudy, overcast, fog (a greyer, quieter sky with fewer clouds; there is no separate fog layer), rain (drizzle and showers too), snow, or a storm (darker clouds and rain, never a flash). Unknown codes, conditions more than two hours old, no location, or a location still loading give a neutral sky without precipitation. It reuses the forecast the app already fetches; there is no second request and no location permission.
- **Daylight:** at the weather location, not the TV's time zone, from that place's sunrise and sunset. Dawn and dusk are the half hour either side of each. Without sun times (polar day or night) a fresh day/night flag is used, and without that a neutral twilight. The scene is worked out again every minute.
- **Readability:** every scene colour is toned in OKLCH (its lightness moves towards the page colour's and its colourfulness fades a little, keeping its hue, so nothing turns muddy grey; clouds, rain and snow take the sky's hue) until text, secondary text, accent, focus outlines, cards and tiles meet the same contrast as on the theme's own page. Light themes have little room below their page colour (their text is dark), so their scene is drawn in a band from the darkest readable tone up to a lighter paper tone, keeping the layers in order and tinted with their hue. `tests/wallpaper.js` checks every colour for every theme, landscape, condition and time of day, and that the clouds and the landscape's front layer stay visibly apart on every theme. The sky is toned closer to the page for a quieter gradient. Cloud colour comes from the final sky with a small lightness lift and the same hue, so contrast toning cannot turn near-white clouds into grey shadows.
- **Behaviour:** the wallpaper shows only behind the Home dashboard (not other pages, the expanded forecast or a light's settings), never takes focus, and pauses while the app is hidden. In Animated mode a weather or daylight change blends over ten seconds: the new scenery bitmap fades in over the old one (then the old one is released), and the cloud bands and rain or snow fade their opacity and colour over the same ten seconds. A layer coming in starts transparent; one going out fades first and then stops rendering; rain changing to snow fades the snow in. Static, returning to Home, resuming and resizing switch at once. Clouds and precipitation move only in Animated mode. Setting Wallpaper to Off frees the cached scenery bitmap (about 8 MB at 1080p). Where the engine reports a reduced-motion preference, Animated draws as Static. If it cannot be drawn, the theme background stays and one error is logged.
- **Rendering:** the sky, sun/moon, low landscape and dim city windows are composed into one SVG and rasterized into a canvas at the viewport size only when the scene changes. One cached bitmap survives leaving Home and returning (until Wallpaper is set Off). Two narrow cloud bands and one tiled precipitation layer move with CSS transforms; invisible layers stop rendering and animating. Obsolete image decodes are cancelled, replaced bitmaps are released, and a resize redraws at the new viewport size. No images are downloaded.

In the browser preview, `?scene=<condition>,<phase>[,<landscape>]` fixes the scene for checking a look (see [Wallpaper URL parameter](#wallpaper-url-parameter)).

**Measuring on the TV.** Build with `npm run build -- --sourcemap`, install, and attach the TV's remote Web Inspector. With Animated on Home, record 10 minutes in the Performance panel while pressing arrows across the tiles every few seconds: the time from each key event to the focus outline's paint should stay under 100 ms, and frames should hold about 30 fps or better without long stalls. Repeat with Wallpaper Off for comparison. Then move between Home, Settings and the expanded forecast at least 20 times and take heap snapshots after warm-up and after 30 minutes: there should be at most one `.wallpaper` element, one wallpaper interval and no growth that remains after garbage collection. These measurements have not been taken on a TV yet; record the results here when they are.

## Pairing and device control

To pair, choose **Start pairing** and press the action button under DIRIGERA when prompted. The app retries the token exchange during the hub's one-minute pairing window and saves the token when accepted. **Cancel pairing** stops waiting. There is no Complete pairing button.

Device control uses `PATCH /v1/devices/{id}` with `[{"attributes": {...}}]` and `POST /v1/scenes/{id}/trigger`, as used by community DIRIGERA clients; confirm them on your hub.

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
2. In **Settings → Home screen → Wallpaper**, choose **Forest** or **Cityscape**, either **Static** or **Animated**. Wallpaper is **Off** by default; `scene` does not turn it on.
3. Open one of these URLs and return to **Home**, where the wallpaper is shown:

| Example | Wallpaper shown |
|---|---|
| [`?scene=clear,day,forest`](http://127.0.0.1:8000/?scene=clear,day,forest) | Clear daytime sky above the low forest silhouette. |
| [`?scene=rain,night,city`](http://127.0.0.1:8000/?scene=rain,night,city) | Rain at night above the city silhouette. |
| [`?scene=snow,dusk,city`](http://127.0.0.1:8000/?scene=snow,dusk,city) | Snow at dusk above the city silhouette. |
| [`?scene=partly,dawn`](http://127.0.0.1:8000/?scene=partly,dawn) | Partly cloudy dawn, using the landscape selected in Settings. |
| [`?scene=storm`](http://127.0.0.1:8000/?scene=storm) | Storm in daytime, using the landscape selected in Settings. |

Use lowercase values, separated by commas in this order:

| Position | Accepted values | If omitted or invalid |
|---|---|---|
| `CONDITION` | `clear`, `partly`, `overcast`, `fog`, `rain`, `snow`, `storm`, `neutral` | Required. An unknown condition disables the override. |
| `PHASE` | `night`, `dawn`, `day`, `dusk`, `twilight` | Defaults to `day`. |
| `LANDSCAPE` | `forest`, `city` | Uses the landscape selected in Settings. To specify a landscape, include a phase first. |

**`scene` changes only the wallpaper.** It does not change the weather widget's sample forecast, the clock, the selected city, or saved settings. It works in both Static and Animated mode and is ignored on the TV. Reload after editing the URL; remove `?scene=...` and reload to follow the sample weather and the computer's time again.

There are no `?theme=`, `?city=` or `?mode=` parameters. Choose those preferences in Settings, or use the browser console as described below.

### Saved preview preferences

Preferences are stored in this browser under `localStorage['dirigerajs.preview.settings']`, separately from the TV's settings. Use **Settings** for normal changes. For a repeatable preview setup, these are the supported saved fields:

| Field | Values | Default |
|---|---|---|
| `title` | Text, up to 16 characters; displayed in capitals. | `"DIRIGERA"` |
| `location` | City name, optionally followed by a country after a comma. Labels the sample weather; it does not fetch live weather. | `""` |
| `theme` | A theme ID from the JSON files in [themes/](themes/README.md), e.g. `"midnight"`, `"forest"`, `"catppuccin-latte"`. | `"midnight"` |
| `wallpaperMode` | `"off"`, `"static"`, `"animated"`. | `"off"` |
| `wallpaperScene` | `"forest"`, `"city"`. | `"forest"` |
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

## Download, build and install

### Download a release

Published builds are on this repository's **Releases** page. The [installation guide](docs/install.md) explains how to download one, check it against its `.wgt.sha256` checksum, and install it with Apps2Samsung. Builds marked **Pre-release** are betas for testing; read their release notes for known limitations.

### Build from source and install

```sh
npm install     # once
npm run build   # build/DirigeraJS.wgt (unsigned)
```

npm 11 only runs the install scripts that `package.json` allows; esbuild's is allowed for the exact version in use (see [RELEASING.md](RELEASING.md#updating-dependencies) before upgrading it).

The generated WGT is unsigned. Apps2Samsung signs it for your TV when you install it as your own file (**Install a file…**); use the signing options and install steps in the [installation guide](docs/install.md#4-set-the-signing-options) (a Samsung certificate at Partner level). Keep the same certificate when updating so the app's saved state survives.

`scripts/build.js` assembles `build/app`: the UI bundle `app.js` (no source map; `node scripts/build.js --sourcemap` adds `app.js.map` for debugging with the TV's remote Web Inspector) plus `index.html`, `css/`, `icon.png`, `config.xml`, and the service with `shared/` as plain source. UI sources in `js/` and `node_modules` are not packaged.

The package ID remains `DrgTzJS001`, so an update signed with the same certificate keeps the app's saved state. The TV will not install the unsigned WGT.

The app stores the hub address, SHA-256 certificate pin, app title, location label, theme, wallpaper (mode and landscape), clock preferences, temperature unit, navigation sound preferences, and screen movement preference in its private `localStorage` under `dirigerajs.state`. An existing Midnight, Deep blue, or Forest wallpaper selection carries over to the new Theme setting. The bearer token is stored in the TV's [KeyManager secure repository](https://github.com/Samsung/tizen-docs/blob/master/docs/application/web/guides/security/secure-key.md), not in `localStorage`. KeyManager provides platform protection; this app does not add a separate password prompt. Any old plaintext token is discarded on launch and is **not migrated**; pair once again after updating from version 0.2.0. If KeyManager is unavailable or saving fails, the app reports the error and does not fall back to plaintext storage. No personal location or hub address is included in source defaults.

### Download a GitHub Actions build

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

Verification should report `DirigeraJS.wgt: OK`. These are workflow artifacts retained according to the repository's artifact policy. Install it like a release, with the signing options and steps in the [installation guide](docs/install.md#4-set-the-signing-options).

For maintainers: [versioning and release publishing](RELEASING.md).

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
| `js/wallpaper.js`, `js/components/Wallpaper.jsx`, `js/components/wallpaper-art.js`, `js/components/wallpaper-bitmap.js`, `js/components/wallpaper-presenter.js` | The Home wallpaper: the scene for the weather and daylight and its theme-toned colours (pure); the component, which paints the cloud bands and precipitation and fades them; the generated SVG artwork (forest and city landscapes, cloud bands, rain and snow tiles); the scenery composed into one SVG and rasterized into a cached canvas (freed when Wallpaper is Off); and the ten-second crossfade between scenery bitmaps. |
| `js/forecast.js`, `js/advice.js` | Expanded forecast rules: temperature scale and bars, summary sentence, alerts, chart geometry, wind and daylight wording; airing advice (pure). |
| `js/store.js`, `js/store/` | App state and actions, no DOM; notifies subscribers on change. `store.js` joins the parts in `store/`: `core` (state, log, saving settings, shared checks and requests), `settings`, `weather`, `pairing` (address, certificate trust, pairing phases `idle → starting → waiting → saving`), `devices` (inventory and device control) and `service` (start-up, heartbeat, diagnostics). |
| `js/platform/tizen.js` | Service calls over trusted message ports, KeyManager token, `localStorage` settings and cache, public JSON requests, screen saver, exit. |
| `js/platform/preview.js` | Same interface with sample data for the desktop browser preview. |
| `js/model.js`, `js/credential-store.js` | Settings normalization; KeyManager wrapper. |
| `shared/` | Protocol constants and validation used by both UI and service. |
| `service/` | Node 4.4.3 web service: hub HTTPS with pinning (`hub.js`), mDNS (`mdns.js`), message dispatch (`service.js`). |

## UI ↔ service messaging

Both sides use **trusted** message ports, so only apps signed with the same certificate can send requests to the service or replies to the UI. While visible, the UI pings the service every minute and relaunches it if needed, so it keeps running while the dashboard is on screen. If the UI goes silent for 10 minutes (closed with Home, killed, or suspended), the service exits; it is relaunched automatically when the UI resumes.

## Tests

```sh
npm install   # once
npm test      # lint + all test files below
```

The lint also checks hooks (`eslint-plugin-react-hooks`: the rules of hooks and effect dependencies).

Code style is Prettier's (`.prettierrc.json`: 4 spaces, single quotes, 120 columns, no trailing commas, which Node 4.4.3 would reject in calls). Prettier is not a project dependency: with it installed globally, `npm run format` rewrites the files and `npm run format:check` lists those that differ.

`tests/store.js` drives the store against a scripted fake platform: token restore and orphan removal, address changes and reset, certificate trust and change, rejected tokens, one-operation-at-a-time, every pairing phase including cancellation and storage failure, and heartbeat reporting. `tests/tizen-platform.js` checks the Tizen wiring with a fake `tizen` object: trusted ports only, service launch on first call, reply matching, timeouts, quit, and that the token never reaches `localStorage`. `tests/nav.js` checks remote navigation region by region (tabs and lists, theme gallery, Home tiles, light settings, weather card, expanded forecast) and its edge cases; `tests/view.js` the page and region helpers and `focusChanged`; `tests/hints.js` the footer hints and connection chip; `tests/long-press.js` the OK hold with a fake clock (short and long presses, key repeats, press/release pairs); `tests/engine.js` the browser-engine estimate; `tests/moon.js` the moon phases and icons. `tests/ui.js` checks row building and the details pane's nodes directly, then runs the real esbuild bundle in jsdom (browser-preview mode) with remote key codes: tabs, text entry save/cancel, theme tree and persistence, the Wallpaper section (saving, Home only, no extra timers after 20 trips to the forecast), mouse clicks, Diagnostics, sample pairing, and two-step Forget. It also checks that the bundle parses as ES2018. `tests/climate.js` checks the indoor-climate summaries, sensor merging, warnings, detail rows, strip readings and VOC trends. `tests/forecast.js` checks the expanded forecast's scale, bars, rain display, summary sentences, alerts and chart geometry; `tests/advice.js` the airing advice. `tests/themes.js` checks every theme file's fields against `themes/theme.schema.json`, then the contrast rules of every theme (`node tests/themes.js --report` prints each theme's margin). A GitHub Actions workflow runs `npm test` on every pull request. `tests/wallpaper.js` checks the wallpaper's modes and landscapes, weather codes, daylight at the weather location (dawn, dusk, date rollover, missing sun times), stale and changed-location fallbacks, the preview scenes, and readability of every scene colour for every theme and landscape; the bitmap cache (cancelled and failed decodes, the cache hit, releasing replaced bitmaps, freeing on Off); the crossfade (at most two surfaces, cleanup on interruption and unmount); delayed rendering; and the component's lifecycle (no work while hidden, one timer, cloud and precipitation fades before they stop rendering). `tests/wallpaper-canvas.js` is not a test but the image and canvas stand-in that it and `tests/ui.js` share, since jsdom cannot decode images. `tests/credentials.js` checks KeyManager loading, replacement, and removal without a plaintext fallback. `tests/pairing.js` checks pairing retry, cancellation, and expiry without a network socket. `tests/lifecycle.js` checks hidden startup, pause/resume, duplicate events, queued callbacks and delayed screensaver errors with fake timers. `tests/smoke.js` starts a fake HTTPS hub and covers certificate pinning before request bytes, PKCE pairing, inventory, HTTP parsing, and mDNS packet parsing; it needs `openssl` and permission to listen on `127.0.0.1`.

After installing a signed WGT, check that Diagnostics shows the service and the browser engine (trusted ports need both parts signed by the same certificate). Pair once, restart the TV app, and check that the KeyManager pairing survives while `dirigerajs.state` contains no token. Then check automatic pairing after a hub button press, cancellation, inventory, and Forget pairing on the TV. mDNS depends on UDP multicast; manual IP remains available.

## Moon phases

Clear and partly cloudy night icons use a locally calculated moon phase rather than a fixed crescent. Hourly icons use the forecast hour converted with the weather location's UTC offset; today's phase uses the current instant, and future daily details use place-local noon. The illustrated disc shows the calculated illuminated fraction, with conventional orientation reversed for southern latitudes. This is a hemisphere convention, not a simulation of the moon's changing tilt above the horizon. Whole-day weather rows keep daytime condition symbols; "Today · Now" in the day panel describes current conditions.

Calculations adapt [SunCalc v1.9.0's moon illumination formulas](https://github.com/mourner/suncalc/blob/v1.9.0/suncalc.js), using approximate solar and lunar positions. They work offline and add no API calls. Results are suitable for weather icons, not exact astronomical event timing. Missing hourly timezone information uses a generic night symbol, and missing future-day phase information is labelled unavailable. The [SunCalc licence](licenses/suncalc.txt) is included in the app package. Regression tests compare primary phases against [US Naval Observatory reference times](https://aa.usno.navy.mil/calculated/moon/phases?date=2024-04-06&format=p&nump=4).

## License and credits

Original project code, artwork and documentation are licensed under the [MIT License](LICENSE), copyright © 2026 3n9. Third-party components and adapted material retain their own licenses; see [Third-party notices](THIRD_PARTY_NOTICES.md) for Preact, Google Material Icons, SunCalc and the editor palettes. These notices and license texts are included in the WGT. The build rejects missing notices and checks that the packaged Preact notice matches the installed dependency. After building, `node scripts/package-licenses.js` checks the generated WGT; `node tests/licenses.js` builds and verifies the package and exercises missing/corrupted notice failures.

Weather data is provided by [Open-Meteo](https://open-meteo.com/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The API has separate [usage terms](https://open-meteo.com/en/terms); the project's MIT license does not change those service terms.

This is an independent community project, not affiliated with or endorsed by IKEA or Samsung.
