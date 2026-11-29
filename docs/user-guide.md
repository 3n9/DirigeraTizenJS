# DirigeraTizen user guide

What each screen shows and what every remote key does. To install the app, see the [installation guide](install.md); for the indoor climate readings, the expanded forecast, the wallpaper and pairing, see the [README](../README.md).

## Screens

- **Home:** an always-on dashboard: clock and date, current weather, outdoor stats and the next six hours for the saved location (from [Open-Meteo](https://open-meteo.com/), updated every 20 minutes), and the hub's devices laid out like a Home Assistant area dashboard: scenes as a row of chips, then a section per room (with how many lights are on) holding a tile for each light and outlet, with a round icon that fills in when it is on and a brightness bar (sensors and remotes are left out). Holding OK on a light opens its settings for power, brightness, warmth and, on colour bulbs, colour presets, hue and saturation. Indoor climate from the hub's sensors appears in Inside stat boxes below the hourly forecast and a warning line above the scenes that shows only while a reading needs attention (see [Indoor climate](../README.md#indoor-climate)). Clock and weather share an open column without a weather panel background or an independent scrollbar. The weather outline appears on focus. The column adapts to its measured height: outdoor statistics are hidden when space is limited; on shorter screens the clock and section spacing become more compact and the feels-like line is also hidden. The six-hour forecast and indoor summary stay on Home. The next six hours are picked when the card is drawn, so hours that have passed drop out even while the TV is offline; when a refresh fails the last forecast stays, and the card says "Update failed · from HH:MM" in red. Extremely small windows can scroll the page as a whole. The clock shows 12-hour time by default, with a smaller am/pm label on the same line. The hourly forecast and the weather update time follow the same 12/24-hour setting. Focus the weather card and press OK for the expanded forecast (see [Expanded forecast](../README.md#expanded-forecast)). The change shows at once and is undone if the hub refuses it. Tiles are refreshed from the hub every minute. While the app is open the TV screen saver is off, and the dashboard shifts a few pixels every three minutes to help reduce burn-in; Settings → App → Screen movement turns this off. An optional illustrated wallpaper can sit behind the dashboard (see [Wallpaper](../README.md#wallpaper)).
- **Settings:** location for the weather (the part after a comma chooses between places with the same name), Theme, Wallpaper and Clock sections, and room/accessory placeholders. Rows marked › open options on the right. Clock shows a 12-hour/24-hour choice and a Show seconds switch; OK changes the focused one. Theme opens a gallery: one line of preview cards per group, each a miniature of the theme (page, top bar, a tile that is on and one that is off). There are 24 themes in nine groups, each with its own look as well as colours. **Default** is Midnight, Deep blue and Forest. **Metro** (flat, square, typographic, solid colour for lights that are on) has Cobalt, Teal and Emerald. **Material** (Material 3 dark tonal palettes, pill tabs, rounded cards that grow on focus) has Violet, Green and Blue. **Glass** (translucent panes over soft colour glows, focus lifts the pane, lights that are on glow in the accent colour) has Dusk, Graphite and Aurora. Kanagawa, Fox (Nightfox, Nordfox, Carbonfox), Rosé Pine and Catppuccin keep their editor colours, adjusted for a TV. **Daylight** holds the two light themes (Rosé Pine Dawn and Catppuccin Latte) for bright rooms. Every theme meets strict readability rules for viewing from across a room. Anyone can add a theme as a small file: see [themes/README.md](../themes/README.md).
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

Developers can also try the app in a desktop browser, with the keyboard and mouse; see [Desktop browser preview](development.md#desktop-browser-preview).
