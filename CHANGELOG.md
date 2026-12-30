# Changelog

## 0.4.2-beta

### Wallpapers

- Choose **Lakeside** in **Settings → Home screen → Wallpaper** for a mountain lake, pine islands and a cabin. Animated mode adds moving reflections, morning mist and ripples in the rain.
- Cityscape now shows lit offices during the day, more lights at dusk and fewer after midnight. Animated mode adds passing cars, rooftop beacons and steam in cold weather.
- Forest now has seasonal colours, snow-covered pines and a cabin. Watch for swaying trees, birds and fireflies on warm summer evenings.
- Wind and precipitation strength affect the animations. Clear nights show stars and the current moon phase, with occasional shooting stars in Animated mode.
- Press **OK** on **Intensity** to cycle through Subtle, Balanced and Vivid. Balanced is the default and makes rain, snow and city lights easier to see.

## 0.4.1-beta

### Fixes

- Pairing again with the same hub now refreshes the device list immediately. A delayed reply from the previous pairing can no longer erase the new token.
- Refreshing the device list while a light or outlet is changing no longer overwrites the result. If a manual refresh overlaps a command, the app asks you to refresh again.
- If a light rejects a switch between white and colour, the controls return to the last mode the hub confirmed. Rapid adjustments send only the most recent mode choice.

## 0.4.0-beta

First public beta of DirigeraTizen, a Samsung TV dashboard for IKEA's DIRIGERA hub.

### Features

- Find the hub automatically or enter its IPv4 address, trust its certificate and pair with its physical action button. The pairing token is saved in the TV's KeyManager secure storage.
- Control lights and outlets, adjust supported brightness, warmth and colour, and run saved scenes with the TV remote.
- View the clock, current weather, next six hours, expanded 14-day forecast and indoor sensor readings.
- Choose from 24 themes, optional static or animated wallpapers, clock formats, temperature units and navigation sounds.
- Leave the dashboard in a minimal view that hides controls after a minute and restores them on the first keypress.

### Compatibility and installation

The app is fully functioning and tested on **Samsung QE65Q85RATXXH running Tizen 5.0**. Other Samsung TVs running Tizen 5.0 or newer are expected to work.

The downloadable WGT is unsigned. Verify its SHA-256 checksum, then use Apps2Samsung with a Samsung certificate at Partner level to sign and install it. Follow the [installation guide](docs/install.md), then the [hub setup guide](docs/setup.md).

### Beta limitations

- Only lights, outlets and saved scenes have controls. Use IKEA Home smart to add devices, edit rooms and create scenes; Room and Accessory preferences are future placeholders.
- Discovery depends on local multicast. Manual IPv4 entry is supported; hostnames and IPv6 addresses are not.
- Hub control stays on the home network. Live weather requires internet access and sends city searches and coordinates to Open-Meteo; see [privacy details](docs/setup.md#privacy-and-internet-access).
- The desktop preview uses sample data and does not verify TV-only behavior. Additional TV compatibility reports are welcome.

Report problems through [GitHub Issues](https://github.com/3n9/DirigeraTizenJS/issues) using **Bug report**. Include the app version, TV model, firmware and reproduction steps, with personal information removed from diagnostics and screenshots.
