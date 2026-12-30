# Setting up DirigeraTizen

This guide connects DirigeraTizen to your IKEA DIRIGERA hub after you have [installed the app](install.md), then helps you set it up the way you like. It takes a few minutes.

## Before you start

- **Set up your hub in the IKEA Home smart app first.** DirigeraTizen controls the lights, outlets and scenes your hub already has, with the rooms and names you gave them there. To add devices, rename them or create scenes, use the IKEA app.
- **The TV and the hub must be on the same home network.**
- **You need to reach the hub.** Pairing asks you to press the action button on the hub within a minute.

## Moving around

The app has a top menu (**Home**, **Settings**, **Dirigera**). Use **Left** and **Right** to switch screens, **Down** to go into a screen's list, **Up** and **Down** to move through it, and **OK** to run the focused row. **Back** returns to the menu. The bottom line of the screen always shows the keys that work where you are. The [user guide](user-guide.md) lists every key.

## 1. Open the Dirigera tab

Open DirigeraTizen and press **Right** until **Dirigera** is selected, then **Down** to reach its list. On the right, a status card shows where you are and the **Next:** step, so you can always check what to do next.

## 2. Find the hub

**The easy way:** choose **Find DIRIGERA hub** and press **OK**. After a few seconds the app reports **Found 1 hub(s)** and adds a row **Use** followed by the hub's address. Choose that row and press **OK**.

**If no hub is found** (**Found 0 hub(s). Enter the IP manually.**), enter its address yourself:

1. Find the hub's IP address in your router's list of connected devices. It looks like `192.168.1.25`.
2. Choose **Hub IPv4 address** and press **OK**.
3. Type the address with the TV keyboard and confirm with **Done** (or **OK**). **Back** or **Cancel** discards it.

Some networks block the search the app uses (for example guest or "IoT" networks, or a hub and TV on different network segments). Entering the address always works when the TV can reach the hub.

**Tip:** in your router, reserve the hub's address (often called a DHCP reservation or static lease). If the hub's address ever changes, you have to enter the new one and pair again.

## 3. Check and trust the hub's certificate

Your hub proves who it is with its own security certificate. DirigeraTizen remembers that certificate ("pins" it), so from then on it only ever talks to your hub.

1. Choose **Check hub and certificate** and press **OK**. The app shows the hub's version (**Hub API …**) and, on the status card, the certificate's **SHA-256** fingerprint: a long code in groups of four characters.
2. Choose **Trust shown certificate** and press **OK**. The app confirms **Certificate trusted**, and the status card shows the certificate as **Pinned**.

<details>
<summary>Optional: check the fingerprint from a computer first</summary>

On a computer on the same network, with OpenSSL installed (built into macOS and most Linux systems), run this with your hub's address:

```sh
openssl s_client -connect 192.168.1.25:8443 </dev/null 2>/dev/null | openssl x509 -noout -fingerprint -sha256
```

It prints a line starting with `SHA256 Fingerprint=` (the capitalisation varies between systems), followed by pairs of characters separated by colons. Ignoring the colons and spaces, the letters and digits should match the fingerprint on the TV exactly. If they don't, don't trust the certificate: something else may be answering at that address.

</details>

## 4. Pair with the hub

1. Choose **Start pairing** and press **OK**.
2. When the app says **Press the action button on your DIRIGERA hub**, press the action button on the hub (underneath it; see the hub's manual if you can't find it). You have 60 seconds.
3. Pairing completes by itself: the app reports **Paired** and the coloured chip at the top right turns green (**Hub connected**). There is no button to finish pairing.

**Cancel pairing** stops waiting if you change your mind.

The hub's permission (a token) is kept in the TV's secure key storage, not in the app's ordinary settings. Hub pairing and control go directly to your hub over your home network. Weather uses an external service; see [Privacy and internet access](#privacy-and-internet-access).

## 5. See your lights

Your scenes, rooms, lights and outlets appear on **Home** within a minute. To load them straight away, choose **Refresh rooms, devices and scenes** on the Dirigera tab. Press **Right** from the Dirigera list to browse the rooms and devices, with their state and battery levels.

On Home, **OK** switches a light or runs a scene, holding **OK** on a light opens its brightness, warmth and colour settings, and **CH▲** / **CH▼** dim the focused light. Air-quality sensors (such as VINDSTYRKA or ALPSTUGA) show their readings on Home rather than as tiles; see [Indoor climate](user-guide.md#indoor-climate).

## 6. Make it yours

Open **Settings** to set up the rest:

| Setting | What it does |
|---|---|
| **Location** | The place for the weather, such as `Vilnius`. If several places have the same name, add the country after a comma: `Vilnius, Lithuania`. |
| **Theme** | Colours and look. The **Daylight** themes are light, for bright rooms. |
| **Wallpaper** | Choose **Forest**, **Cityscape** or **Lakeside**, still or animated. Press **OK** on **Intensity** to cycle through Subtle, Balanced (default) and Vivid. |
| **Clock** | 12-hour or 24-hour time, and whether to show seconds. |
| **App title** | The name at the top left (up to 16 characters). |
| **Screen movement** | Moves the dashboard a few pixels every few minutes to protect the screen from burn-in. On by default. |
| **Temperature unit** | Celsius or Fahrenheit (also switches wind speed to mph). |
| **Navigation sounds** | Optional clicks for moving and selecting, with a sound level. |

Everything is saved on the TV straight away. The [user guide](user-guide.md) explains each screen and setting in detail.

## Privacy and internet access

**Hub control stays local.** Pairing, scenes, device commands and indoor readings travel between the TV and your hub over the home network. These features do not need an internet connection while the TV can reach the hub. The app does not send your pairing token or hub inventory to the weather provider.

**Weather uses Open-Meteo over HTTPS.** Looking up a location sends the city name to `geocoding-api.open-meteo.com`; forecasts send the selected place's latitude and longitude to `api.open-meteo.com`. The provider also receives the public IP address used for the connection. You choose the place yourself; the app does not request GPS access. No weather account or API key is needed. Open-Meteo's [terms and privacy information](https://open-meteo.com/en/terms) describe its service.

**Saved on the TV:** your hub address and trusted certificate fingerprint, preferences including the weather location, and the last weather forecast. The pairing token is kept separately in Tizen KeyManager secure storage. The app has no separate password prompt for that storage.

To stop weather requests, clear **Settings → Home screen → Location** and save. This also clears the cached forecast. **Forget pairing** clears the TV's saved token and trusted certificate; it leaves your other preferences in place. Uninstalling removes the app's saved data, including pairing data, preferences and weather cache.

Without internet access, the clock and local hub controls remain available. Weather keeps its last cached forecast when a refresh fails and shows its update time; it cannot fetch new conditions until internet access returns.

## Troubleshooting

Messages appear briefly at the bottom of the screen; **Diagnostics** (at the end of the Dirigera list) keeps a log of them.

| Message or problem | What to do |
|---|---|
| **Found 0 hub(s). Enter the IP manually.** | Enter the hub's address yourself (step 2). |
| **Could not reach hub**, or **Hub did not respond within … seconds** | Check that the hub is powered and on the same network as the TV, and that the address is right. |
| **Trust shown certificate** can't be selected | Choose **Check hub and certificate** first. |
| **Start pairing** can't be selected | Trust the hub's certificate first (step 3). Just after opening the app, wait a moment while it loads its secure pairing data. |
| **No hub button press was detected within 60 seconds** | Choose **Start pairing** again and press the hub's action button sooner. |
| **Hub certificate changed. Confirm its new fingerprint before reconnecting.** | This can happen after the hub is reset. Check the new fingerprint (step 3, optionally from a computer), trust it, then pair again. |
| **Saved pairing was rejected … Pair again.** | The hub no longer accepts the TV, for example after a reset. Choose **Start pairing** again. |
| **Pairing succeeded, but secure token storage failed** | Pair again. If it keeps failing, reinstall the app with the [signing options](install.md#4-set-the-signing-options) from the installation guide. |
| The hub's address changed | Enter the new address (step 2). The previous pairing is cleared, so check, trust and pair again. |
| The app can't do anything with the hub, and **Diagnostics** shows no service details | See the [installation guide's troubleshooting](install.md#troubleshooting). |

To disconnect the TV from the hub, choose **Forget pairing** on the Dirigera tab and press **OK** twice within five seconds. That clears the certificate and the hub's permission on the TV; nothing changes on the hub itself.

### Weather

| Message or problem | What to do |
|---|---|
| **Set a location in Settings to show the weather.** | Open **Settings → Home screen → Location**, enter a city and save. Weather does not require hub pairing. |
| **No place called … was found.** | Check the spelling and try the city's usual name. Very small places may not be listed; try a nearby town. |
| Weather resolves to the wrong city | Add the country after a comma, using its English name or two-letter country code, for example `Paris, FR`, and save again. The place search may not include every town. |
| **Loading weather …** or **Weather unavailable …** | Check the TV's internet connection, even if local hub controls still work. Save the Location again to retry immediately. If it continues failing, check the message in Diagnostics; the weather service may be temporarily unavailable. |
| **Update failed · from HH:MM** with older readings still visible | The last successful forecast is being kept while updates fail. Restore internet access; the app retries automatically while open. Save the same Location again for an immediate retry. Normal forecast refreshes are every 20 minutes. |
| Weather looks plausible but does not match real conditions in a desktop browser | The browser preview uses sample forecasts. Setting its city changes the label, not the sample readings. Live weather runs in the installed TV app. |

### Reporting a problem

If these steps do not help, open a [GitHub issue](https://github.com/3n9/DirigeraTizenJS/issues) using **Bug report**. Include the app version or commit, TV model, Tizen/TV firmware, hub firmware if known, the exact error and steps to reproduce. State whether it happens on the TV or only in the browser preview.

Diagnostics can contain IP addresses, device IDs, room names and location details. Remove those personal details, pairing tokens, passwords and signing keys before sharing logs or screenshots.
