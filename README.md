# DirigeraTizenJS

A Samsung TV app for IKEA's DIRIGERA smart-home hub. Switch and dim your lights and run scenes with the TV remote, and keep a calm dashboard with the clock, the weather and your indoor air quality on screen. It runs on Samsung TVs with Tizen 5.0 or newer and talks to the hub directly over your home network.

![The Home dashboard in the Midnight theme: a large clock, the weather for Stockholm with the next hours and indoor readings, climate warnings, scene buttons and light tiles, over the forest wallpaper at dusk](docs/screenshots/home-midnight.webp)

**Install it on your TV:** follow the [installation guide](docs/install.md) (Apps2Samsung, Developer Mode and a release download), then [set it up](docs/setup.md).

## Compatibility

The app is fully functioning and has been tested on a **Samsung QE65Q85RATXXH running Tizen 5.0**.

It should work on any Samsung TV running **Tizen 5.0 or newer**, including Tizen 5.x and later versions.

## Beta scope and limitations

Beta builds focus on the existing dashboard and DIRIGERA controls. See the [0.4.0-beta release notes](CHANGELOG.md#040-beta). The app is fully functioning on the reference TV above; compatibility reports for other models are welcome.

- **Installation:** sideload with Developer Mode and TV signing; see the [installation guide](docs/install.md).
- **Devices:** control lights, outlets and saved scenes. Sensors and remotes provide readings or status; other device types do not have dedicated controls. Add devices, edit rooms and create scenes in IKEA Home smart.
- **Settings:** Room preferences and Accessory preferences are disabled “Coming later” entries.
- **Network:** discovery depends on local multicast. Manual IPv4 entry is available; hostnames and IPv6 addresses are not supported.
- **Weather and preview:** live weather needs internet access. The desktop preview uses sample hub and weather data and does not test a real hub connection.

## Why DirigeraTizen?

I built this for my own home, where IKEA's DIRIGERA hub runs the lights and I don't run Home Assistant or any other home server. I wanted three things:

- **A remote anyone can use.** When my aunt stays over, or an Airbnb guest arrives, handing them the TV remote is far easier than asking them to install the IKEA app, create an account and get access to my hub. Everyone already knows how to use a remote.
- **A simple dashboard.** A calm screen with the clock, today's weather and the lights, instead of yet another app on yet another phone.
- **Nothing extra to run.** The app talks to the hub directly over the home network: no server, no Raspberry Pi, no cloud account.

It turned out to be useful in a few more ways:

- **For people who don't use smartphones.** Older relatives, or anyone who finds phone apps fiddly, can switch lights from the sofa. Text is large and readable from across the room, every theme meets strict contrast rules, and optional navigation sounds confirm each key press.
- **Guests can switch lights without changing your home.** They never get your IKEA account or the IKEA app, so they cannot edit rooms, devices or automations on the hub. (The app's own Dirigera tab can still forget the pairing with the hub, after OK is pressed twice; that unpairs the TV but changes nothing on the hub.)
- **Air quality at a glance.** With IKEA's air-quality sensors (VINDSTYRKA, ALPSTUGA), Home shows indoor temperature, humidity, CO₂ and particles, warns when a reading needs attention, and says when it is a good time to air out (see [Indoor climate](docs/user-guide.md#indoor-climate)).
- **Small warnings you would otherwise miss:** sensors with low batteries, and the forecast's alerts for the first frost, black ice, heavy rain or snow, and strong gusts (see [Expanded forecast](docs/user-guide.md#expanded-forecast)).

## Screenshots

| | |
|---|---|
| ![Minimal view in the Glass Aurora theme: only the clock and weather over the city wallpaper at night](docs/screenshots/minimal-glass-aurora.webp) | ![The expanded 14-day forecast in the light Catppuccin Latte theme, with the hourly chart and indoor readings](docs/screenshots/forecast-catppuccin-latte.webp) |
| **Minimal view** after a minute without input, over the Cityscape wallpaper at night (Glass Aurora theme). | **Expanded forecast:** 14 days, today's hours as a chart, indoor readings and airing advice (Catppuccin Latte, a light theme). |
| ![A light's settings in the Material Violet theme: power, brightness, warmth, colour presets, hue and saturation](docs/screenshots/light-material-violet.webp) | ![The theme gallery in Settings, in the Kanagawa Wave theme](docs/screenshots/themes-kanagawa-wave.webp) |
| **Light settings** (hold OK on a light): power, brightness, warmth and colour (Material Violet). | **Theme gallery:** 24 themes in nine groups, each with its own look (Kanagawa Wave). |
| ![The Dirigera tab in the Rosé Pine Moon theme: the paired hub's status and the rooms and devices tree](docs/screenshots/dirigera-rose-pine-moon.webp) | |
| **Dirigera tab:** the paired hub and its rooms and devices, with readings and battery levels (Rosé Pine Moon). | |

The app title and the weather location are your own: these screenshots use a different title and city each. They come from the desktop browser preview with its sample hub and sample weather, at the TV's 1920 × 1080.

## Using the app

The top menu has three screens, switched with Left and Right, and Dirigera opens a fourth:

- **Home:** the clock, the weather and your lights, rooms and scenes. Hold OK on a light for brightness, warmth and colour.
- **Settings:** the weather location, theme, wallpaper, clock and other preferences.
- **Dirigera:** finding and pairing your hub, and its rooms and devices.
- **Diagnostics:** technical details, opened from Dirigera.

The [user guide](docs/user-guide.md) describes each screen and every remote key, the indoor climate readings, the expanded forecast and the wallpaper.

## Setting up

The [setup guide](docs/setup.md) connects the app to your hub and helps you make it yours: find the hub (or enter its address), trust its certificate, pair by pressing the hub's action button, then choose the weather location, theme and wallpaper.

## Privacy and internet access

Hub pairing, device control and indoor readings stay on your home network. Weather is the online exception: city searches and the selected place's coordinates go to Open-Meteo. Pairing tokens stay in the TV's KeyManager secure storage. See [Privacy and internet access](docs/setup.md#privacy-and-internet-access) for stored data, offline behaviour and how to turn weather requests off.

## Help and feedback

For installation or pairing problems, start with [installation troubleshooting](docs/install.md#troubleshooting) or [setup and weather troubleshooting](docs/setup.md#troubleshooting).

Report reproducible problems through [GitHub Issues](https://github.com/3n9/DirigeraTizenJS/issues). Choose **Bug report** and include the app version, TV model, firmware and steps to reproduce. Remove pairing tokens, passwords, signing keys and personal details from logs and screenshots before posting.

## For developers

- [docs/development.md](docs/development.md): building the app yourself, the desktop browser preview, the architecture and code layout, the hub API, and the tests.
- [themes/README.md](themes/README.md): adding a colour theme.
- [RELEASING.md](RELEASING.md): versioning, publishing releases and updating dependencies.

## License and credits

Original project code, artwork and documentation are licensed under the [MIT License](LICENSE), copyright © 2026 3n9. Third-party components and adapted material retain their own licenses; see [Third-party notices](THIRD_PARTY_NOTICES.md) for Preact, Google Material Icons, SunCalc and the editor palettes. These notices and license texts are included in the app package.

Weather data is provided by [Open-Meteo](https://open-meteo.com/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The API has separate [usage terms](https://open-meteo.com/en/terms); the project's MIT license does not change those service terms.

This is an independent community project, not affiliated with or endorsed by IKEA or Samsung.
