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

## Using the app

The top menu has three screens, switched with Left and Right, and Dirigera opens a fourth:

- **Home:** the clock, the weather and your lights, rooms and scenes. Hold OK on a light for brightness, warmth and colour.
- **Settings:** the weather location, theme, wallpaper, clock and other preferences.
- **Dirigera:** finding and pairing your hub, and its rooms and devices.
- **Diagnostics:** technical details, opened from Dirigera.

The [user guide](docs/user-guide.md) describes each screen and every remote key.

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
