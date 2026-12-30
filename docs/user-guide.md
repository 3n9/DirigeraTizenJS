# DirigeraTizen user guide

What each screen shows, what every remote key does, and how the indoor climate readings, the expanded forecast and the wallpaper work. To install the app, see the [installation guide](install.md); for connecting to the hub, see the [setup guide](setup.md).

## Screens

### Home

Home brings together the clock, weather, scenes and devices. An optional [wallpaper](#wallpaper) sits behind the dashboard.

#### Clock

The clock shows the time and date. It uses 12-hour time by default, with a smaller am/pm label on the same line. In **Settings → Home screen → Clock**, choose 12-hour or 24-hour time and whether to show seconds. Weather times follow the same format.

#### Weather

The weather card shows the saved location, current conditions, outdoor readings and the next six hours. Forecasts come from [Open-Meteo](https://open-meteo.com/) and update every 20 minutes. Hours that have passed drop out even while the TV is offline.

Focus the card with the remote and press **OK** for the [expanded 14-day forecast](#expanded-forecast). An outline shows when the card is selected.

Below the hourly forecast, **Inside** summarises readings from the hub's indoor sensors. Warnings above the scenes appear only when a reading needs attention; see [Indoor climate](#indoor-climate).

If a weather refresh fails, the last forecast stays on screen with **Update failed · from HH:MM** in red. On shorter screens, some outdoor details are hidden to keep the clock, hourly forecast and indoor summary readable. See [weather troubleshooting](setup.md#weather) if the location or readings are missing or incorrect.

#### Devices and scenes

Scenes appear as a row of buttons, followed by each room's lights and outlets. The room heading counts how many lights are on. A device's round icon fills in when it is on, and a bar shows its brightness. Sensors and remotes do not appear as device tiles.

Press **OK** to switch a light or outlet, or run a scene. Hold **OK** on a light to open power, brightness, warmth and, on colour bulbs, colour controls. A device change appears at once and is undone if the hub refuses it. Device states refresh every minute.

#### Minimal view

After one minute without input, the menu, bottom hints and messages, and device panel fade out, leaving the clock, weather and wallpaper. Press **OK** while the Home tab is focused to enter this view immediately.

The first remote key restores the controls without performing an action. Release it before pressing again to navigate. Mouse movement also restores the controls. Your selection and device scroll position are kept, and the clock and weather stay in place.

The app keeps running in minimal view. Controls remain visible on other screens, including the expanded forecast and light settings.

While the app is open, it turns off the TV's screen saver and shifts the dashboard a few pixels every three minutes to help reduce burn-in. **Settings → App → Screen movement** turns that movement off; it applies in minimal view too.

### Settings

Settings holds the weather location, theme, wallpaper, clock and other preferences. Rows marked **›** open options on the right. Room and accessory preferences are placeholders for a later release.

#### Home screen preferences

- **Location:** the place used for weather. Add a country after a comma to distinguish places with the same name.
- **Theme:** a gallery of preview cards, arranged in one row per group. Each card shows the page, top bar and devices with their on/off colours. Press **OK** to apply a theme.
- **Wallpaper:** an optional still or animated landscape; see [Wallpaper](#wallpaper).
- **Clock:** 12-hour or 24-hour time and a Show seconds switch. Press **OK** to change the focused option.

There are 24 themes in nine groups:

| Group | Choices or style |
|---|---|
| Default | Midnight, Deep blue and Forest. |
| Metro | Cobalt, Teal and Emerald; flat shapes and solid colours for lights that are on. |
| Material | Violet, Green and Blue; dark palettes, pill-shaped tabs and rounded cards. |
| Glass | Dusk, Graphite and Aurora; translucent panes over soft colour glows. |
| Kanagawa, Fox, Rosé Pine and Catppuccin | Colours inspired by editor themes, adjusted for a TV. Fox includes Nightfox, Nordfox and Carbonfox. |
| Daylight | Rosé Pine Dawn and Catppuccin Latte, light themes for bright rooms. |

Every theme meets strict readability rules for viewing from across a room. To add a theme, see [themes/README.md](../themes/README.md).

#### App preferences

- **App title:** change the text at the left of the top bar, up to 16 characters. Leave it blank to restore DIRIGERA.
- **Screen movement:** turn the periodic dashboard movement on or off.
- **Temperature unit:** choose Celsius (default) or Fahrenheit. Wind speed also changes between m/s and mph. Existing readings update immediately.

#### Accessibility

**Navigation sounds** adds audible feedback for focus movement, actions and Back. It is off by default. Choose Low, Medium (default) or High without changing the TV's volume. **Test sound** previews the chosen level even when navigation sounds are off.

### Dirigera

Choices are grouped into **Connect** (find the hub, enter its IPv4 address, check and trust its certificate, and pair) and **Manage** (refresh, forget pairing and open Diagnostics). Pairing completes automatically after pressing the hub's action button; see the [setup guide](setup.md).

The status card on the right shows the pairing state, next setup step, hub address and pinned certificate. Below it is a tree of rooms, devices without a room, and scenes. Open a room to see its devices and readings. A sensor that the hub lists as several devices is counted as one.

Devices that report a battery show its level. Levels of 15% or less are marked red, and the heading counts low batteries.

### Diagnostics

Open Diagnostics from the Dirigera tab. It shows service details, the estimated browser version, sensor readings under the hub's own names, and a log. The browser-only HTTPS test is expected to fail; it is separate from the service that normally connects to the hub.

### Status and messages

The top bar shows the connection state: green for a connected hub, amber for pairing or browser preview, and red when unpaired or the hub is unavailable. Away from Home, it also shows the time.

The bottom line shows the keys available for the current selection. Messages disappear after six seconds; Diagnostics keeps the log. A row shows progress while its action is running.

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
| OK (hold about 0.6 s) | Open the light's settings. A device without brightness or warmth just switches. |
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

Developers can also try the app in a desktop browser, with the keyboard and mouse; see [Desktop browser preview](development.md#desktop-browser-preview).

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

Go to **Settings → Home screen → Wallpaper** and choose **Forest**, **Cityscape** or **Lakeside**. All three follow local weather and daylight. **Static** keeps the scene still. **Animated** adds movement. **Off** (the default) keeps the theme's own background.

- **Forest** has seasonal foliage, snow on the trees and a cabin. Look for swaying pines in the wind, birds in clear weather and fireflies on warm summer evenings.
- **Cityscape** has a few lit offices even during the day. More windows light up under cloudy skies and at dusk. Fewer stay lit after midnight. Passing cars, rooftop beacons and steam in cold weather add movement.
- **Lakeside** reflects the mountains, islands and cabin in the water. Light shimmers across the lake, mist drifts at dawn and raindrops leave small rings.

Move down to **Intensity** and press **OK** to cycle through the levels. The setting applies to all three scenes and stays saved when you switch Wallpaper off.

- **Subtle** keeps weather faint, clouds slow and city windows steady.
- **Balanced** (the default) makes the weather and lights easier to see. In Animated mode, snow drifts in two layers and tower windows switch on and off independently.
- **Vivid** makes weather, lights and reflections stand out more and moves the clouds faster.

The wallpaper uses the existing forecast for your saved location. Wind affects the clouds and the angle of rain and snow. Drizzle falls more gently than heavy rain. Clear nights show stars, the current moon phase and occasional shooting stars in Animated mode. If conditions are unavailable, unknown or more than two hours old, a neutral sky appears without precipitation.

- **Daylight:** at the weather location, not the TV's time zone, from that place's sunrise and sunset. Dawn and dusk are the half hour either side of each. Without sun times (polar day or night) a fresh day/night flag is used, and without that a neutral twilight. The scene is worked out again every minute.
- **Readability:** the wallpaper's colours are toned for the selected theme, so text, cards and the focus outline stay as readable as on the theme's own background. Light themes get a pale scene.
- **Behaviour:** the wallpaper shows only behind the Home dashboard (not other pages, the expanded forecast or a light's settings), never takes focus, and pauses while the app is hidden. In Animated mode, weather and daylight changes blend over about ten seconds; Static switches at once. Where the TV or browser asks for reduced motion, Animated draws as Static. If the wallpaper cannot be drawn, the theme's own background stays.
