# DirigeraTizenJS

A Samsung TV app for IKEA's DIRIGERA smart-home hub. Switch and dim your lights and run scenes with the TV remote, and keep a calm dashboard with the clock, the weather and your indoor air quality on screen. It runs on Samsung TVs with Tizen 5.0 or newer and talks to the hub directly over your home network.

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

- **Home:** an always-on dashboard: clock and date, current weather, outdoor stats and the next six hours for the saved location (from [Open-Meteo](https://open-meteo.com/), updated every 20 minutes), and the hub's devices laid out like a Home Assistant area dashboard: scenes as a row of chips, then a section per room (with how many lights are on) holding a tile for each light and outlet, with a round icon that fills in when it is on and a brightness bar (sensors and remotes are left out). Holding OK on a light opens its settings for power, brightness, warmth and, on colour bulbs, colour presets, hue and saturation. Indoor climate from the hub's sensors appears in Inside stat boxes below the hourly forecast and a warning line above the scenes that shows only while a reading needs attention (see [Indoor climate](#indoor-climate)). Clock and weather share an open column without a weather panel background or an independent scrollbar. The weather outline appears on focus. The column adapts to its measured height: outdoor statistics are hidden when space is limited; on shorter screens the clock and section spacing become more compact and the feels-like line is also hidden. The six-hour forecast and indoor summary stay on Home. The next six hours are picked when the card is drawn, so hours that have passed drop out even while the TV is offline; when a refresh fails the last forecast stays, and the card says "Update failed · from HH:MM" in red. Extremely small windows can scroll the page as a whole. The clock shows 12-hour time by default, with a smaller am/pm label on the same line. The hourly forecast and the weather update time follow the same 12/24-hour setting. Focus the weather card and press OK for the expanded forecast (see [Expanded forecast](#expanded-forecast)). The change shows at once and is undone if the hub refuses it. Tiles are refreshed from the hub every minute. While the app is open the TV screen saver is off, and the dashboard shifts a few pixels every three minutes to help reduce burn-in; Settings → App → Screen movement turns this off. An optional illustrated wallpaper can sit behind the dashboard (see [Wallpaper](#wallpaper)).
- **Settings:** location for the weather (the part after a comma chooses between places with the same name), Theme, Wallpaper and Clock sections, and room/accessory placeholders. Rows marked › open options on the right. Clock shows a 12-hour/24-hour choice and a Show seconds switch; OK changes the focused one. Theme opens a gallery: one line of preview cards per group, each a miniature of the theme (page, top bar, a tile that is on and one that is off). There are 24 themes in nine groups, each with its own look as well as colours. **Default** is Midnight, Deep blue and Forest. **Metro** (flat, square, typographic, solid colour for lights that are on) has Cobalt, Teal and Emerald. **Material** (Material 3 dark tonal palettes, pill tabs, rounded cards that grow on focus) has Violet, Green and Blue. **Glass** (translucent panes over soft colour glows, focus lifts the pane, lights that are on glow in the accent colour) has Dusk, Graphite and Aurora. Kanagawa, Fox (Nightfox, Nordfox, Carbonfox), Rosé Pine and Catppuccin keep their editor colours, adjusted for a TV. **Daylight** holds the two light themes (Rosé Pine Dawn and Catppuccin Latte) for bright rooms. Every theme meets strict readability rules for viewing from across a room. Anyone can add a theme as a small file: see [themes/README.md](themes/README.md).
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

Developers can also try the app in a desktop browser, with the keyboard and mouse; see [Desktop browser preview](docs/development.md#desktop-browser-preview).

## Indoor climate

The app shows readings from IKEA's climate and air sensors connected to your hub:

| Reading | VINDSTYRKA | ALPSTUGA | TIMMERFLOTTE |
|---|---|---|---|
| Temperature | ✓ | ✓ | ✓ |
| Humidity | ✓ | ✓ | ✓ |
| PM2.5 (particles) | ✓ | ✓ | |
| VOC index | ✓ | | |
| CO₂ | | ✓ | |
| Battery | | | ✓ |

A sensor that the hub lists as several devices (TIMMERFLOTTE connected over Matter can appear as one device for temperature and one for humidity) is shown as one sensor. Diagnostics lists what your hub actually sends.

- **Inside** (weather card): the median temperature and humidity of all reachable sensors, and the worst air rating (Good, Fair or Poor, from PM2.5 and CO₂).
- **Warnings** (Home, at most three lines, worst first): CO₂ above 1000 ppm (ventilate; above 1400 open a window now; with a forecast, the airing advice below replaces these words), PM2.5 above 35 µg/m³ (above 120 high), humidity outside 30–60%, sensor battery at 15% or less. Nothing is shown while all readings are fine.
- **Inside** (expanded forecast): one line per sensor with its room, temperature, humidity and air as icon readings; only a reading that needs attention is coloured (air then shows that reading, e.g. CO₂ 1180). Focus the strip for one card per sensor with every reading and its rating. Battery levels are left out here, since they need no daily watching: the Dirigera tab lists them, and a low battery appears as a Home warning. The VOC index is relative (100 is the sensor's own 24-hour average), so it gets a trend arrow (a change of 10 or more against the reading about 15 minutes earlier) instead of a rating.

Limits: humidity 30–60% is the ASHRAE comfort range ([NC DEQ](https://deq.nc.gov/media/1440/download)); PM2.5 bands follow IKEA's VINDSTYRKA colours (green up to 35, red above 120 µg/m³, [manual](https://www.manualslib.de/manual/976385/Ikea-Vindstyrka-Aa-2351597-2.html?page=14)); 1000 ppm CO₂ is Health Canada's residential guideline ([Health Canada](https://www.canada.ca/en/health-canada/services/publications/healthy-living/residential-indoor-air-quality-guidelines-carbon-dioxide.html)); the VOC index meaning is Sensirion's ([Atmotube](https://support.atmotube.com/en/articles/10450324-sensor-thresholds)).

## Expanded forecast

OK on the weather card opens the forecast on one screen (at 1080p), top to bottom:

- **Heading:** the place, and a summary sentence of the next seven days generated from the data: wet spells by kind and day ("Rain tomorrow and on Wednesday, snow on Sunday."), the coldest night, and "Turning colder/milder later in the week" when the late-week highs differ by 5° or more. Rain under 40% chance and 1 mm does not count.
- **Inside:** the indoor strip (see [Indoor climate](#indoor-climate)), and under it the **airing advice** when CO₂ is above 1000 ppm, or humidity above 60% while the outdoor air holds less water: "Good time to air out" when the current and next hour have known weather with no rain (under 30%), strong wind (10 m/s) or severe cold (−15°); otherwise "Air out from 4 pm, when the rain eases", or "Air out briefly" when no such two hours come within twelve. The same advice replaces "ventilate" in the Home warnings.
- **Day panel:** the focused day (today at first): its condition and temperatures (today explicitly labelled "Today · Now" with the current temperature, and "feels like" only when it differs by 3° or more), its hours as a chart (a temperature line coloured by temperature with a faint fill, a 0° line on days that reach freezing, rain bars whose height is the chance and strength the amount with the likeliest hour labelled, a soft daylight tint from sunrise to sunset, sunrise and sunset times and each third hour's weather icon on the time axis; today shows the next 24 hours from the hour in progress, with a line at now), rain chance and amount, wind with a direction arrow and gusts, sunrise and sunset, the day length with its change from the day before, and the moon phase name and illuminated percentage. Its alerts are spelled out here.
- **Days:** two columns, the next 7 days and the week after, one row each: icon, low, a bar on one temperature scale shared by all 14 days (blue when cold to red when warm; today's has a dot at the current temperature), high, rain when the chance is 20% or more (amount from 1 mm; inches with Fahrenheit), and a warning icon for an alert. The unit is named once in the column heading. Weekend days share a shaded band.
- **Alerts:** freezing rain, black ice (rain on a day spanning 0°), heavy rain or snow (10 mm or more), strong gusts (17 m/s, 61 km/h, or more) and the first frost after milder nights. Today's and tomorrow's also appear among the Home warnings.

Weather icons are drawn SVG in a muted colour per condition (sun amber, rain blue, snow ice, storm violet; darker tones on light themes).

## Wallpaper

Settings → Home screen → Wallpaper puts an illustrated landscape behind the Home dashboard, with mostly open sky, a small sun or moon and three faint, tapered cloud wisps across two cropped bands. **Forest** (ridges and fir trees) and **Cityscape** (a skyline with dim night lights) sit in a narrow strip at the bottom; the upper 80% stays free of scenery. Each comes **Static** (updated with the weather and time of day) or **Animated** (with sparse drifting clouds and a light hint of rain or snow); **Off** (the default) keeps the theme's own background. The landscape is saved separately, so switching Off and back keeps it. The theme still sets the colours, and Screen movement stays a separate setting.

- **Weather:** the current conditions for the saved location choose the scene: clear, partly cloudy, overcast, fog (a greyer, quieter sky with fewer clouds; there is no separate fog layer), rain (drizzle and showers too), snow, or a storm (darker clouds and rain, never a flash). Unknown codes, conditions more than two hours old, no location, or a location still loading give a neutral sky without precipitation. It reuses the forecast the app already fetches; there is no second request and no location permission.
- **Daylight:** at the weather location, not the TV's time zone, from that place's sunrise and sunset. Dawn and dusk are the half hour either side of each. Without sun times (polar day or night) a fresh day/night flag is used, and without that a neutral twilight. The scene is worked out again every minute.
- **Readability:** the wallpaper's colours are toned for the selected theme, so text, cards and the focus outline stay as readable as on the theme's own background. Light themes get a pale scene.
- **Behaviour:** the wallpaper shows only behind the Home dashboard (not other pages, the expanded forecast or a light's settings), never takes focus, and pauses while the app is hidden. In Animated mode, weather and daylight changes blend over about ten seconds; Static switches at once. Where the TV or browser asks for reduced motion, Animated draws as Static. If the wallpaper cannot be drawn, the theme's own background stays.

## Pairing and device control

To pair, choose **Start pairing** and press the action button under DIRIGERA when prompted. The app retries the token exchange during the hub's one-minute pairing window and saves the token when accepted. **Cancel pairing** stops waiting. There is no Complete pairing button. A full setup guide is being written: [docs/setup.md](docs/setup.md).

## For developers

- [docs/development.md](docs/development.md): building the app yourself, the desktop browser preview, the architecture and code layout, the hub API, and the tests.
- [themes/README.md](themes/README.md): adding a colour theme.
- [RELEASING.md](RELEASING.md): versioning, publishing releases and updating dependencies.

## License and credits

Original project code, artwork and documentation are licensed under the [MIT License](LICENSE), copyright © 2026 3n9. Third-party components and adapted material retain their own licenses; see [Third-party notices](THIRD_PARTY_NOTICES.md) for Preact, Google Material Icons, SunCalc and the editor palettes. These notices and license texts are included in the app package.

Weather data is provided by [Open-Meteo](https://open-meteo.com/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The API has separate [usage terms](https://open-meteo.com/en/terms); the project's MIT license does not change those service terms.

This is an independent community project, not affiliated with or endorsed by IKEA or Samsung.
