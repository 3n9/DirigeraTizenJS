# Installing DirigeraTizen on your Samsung TV

DirigeraTizen is not in Samsung's app store. You install it yourself with [Apps2Samsung](https://github.com/Apps2Samsung/Apps2Samsung), a free tool that signs apps for your TV and installs them over your home network. The first install takes a little while, because the TV needs to be put in Developer Mode and restarted; updates are quicker.

For the TV-side steps this guide follows Apps2Samsung's own documentation and links to it. If something there looks different from what is described here, Apps2Samsung's documentation is the more up-to-date source.

## Before you start

You need:

- **A Samsung TV running Tizen 5.0 or newer.** In practice, a Samsung smart TV from 2019 or later.
- **A computer or phone for Apps2Samsung**, on the same home network as the TV. Apps2Samsung runs on Windows, macOS, Linux, Android and iPhone.
- **A Samsung account.** Apps2Samsung uses it once, to create a signing certificate for your TV.
- **An IKEA DIRIGERA hub** on the same home network as the TV, for when you set the app up afterwards.

## 1. Install Apps2Samsung

Install Apps2Samsung on your computer or phone by following the **Get it** section of its [README](https://github.com/Apps2Samsung/Apps2Samsung#get-it). Its [Quick start](https://github.com/Apps2Samsung/Apps2Samsung/wiki/Quick-start) walks through the whole process.

## 2. Put the TV in Developer Mode

Apps2Samsung can only install apps on a TV in Developer Mode. Follow Apps2Samsung's [FAQ on enabling Developer Mode](https://github.com/Apps2Samsung/Apps2Samsung/wiki/FAQ). In short:

1. On the TV, press **Home** and open **Apps**. (On Tizen 10 TVs, scroll to **App Settings** first.)
2. Type **1 2 3 4 5** with the remote's number keys, or the on-screen number pad (the **123** button).
3. In the window that opens, switch **Developer mode** on.
4. In **Host PC IP**, enter the IP address of the computer or phone running Apps2Samsung, and press **OK**.
5. **Restart the TV fully:** hold the remote's power button until the Samsung logo appears, or unplug the TV for 30 seconds. Turning it off to standby is not enough.

If your TV menu is in a right-to-left language such as Arabic or Hebrew, the TV may store the IP address backwards. See the FAQ for what to do.

When you open Apps2Samsung and select your TV, it tells you if anything is still missing. A **Fix Developer Mode** button on the TV's card walks you through it.

## 3. Download DirigeraTizen

Open the [**Releases** page](https://github.com/3n9/DirigeraTizenJS/releases) and download the `.wgt` file from the release you want, for example `DirigeraJS-v0.4.0-beta-unsigned.wgt`. On the TV the app is called **DirigeraTizen**.

- Choose the release marked **Latest** unless you want to test a beta.
- Releases marked **Pre-release** are betas. Read their release notes for known issues.
- "Unsigned" in the file name is expected: Apps2Samsung signs the app for your TV when it installs it.

<details>
<summary>Optional: check that the download is intact</summary>

Each release also has a `.wgt.sha256` file. Download it to the same folder as the `.wgt`, open a terminal there, and run the command for your system (with your file name):

```sh
# macOS
shasum -a 256 -c DirigeraJS-v0.4.0-beta-unsigned.wgt.sha256

# Linux
sha256sum --check DirigeraJS-v0.4.0-beta-unsigned.wgt.sha256
```

Both should print the file name followed by `OK`. On Windows, in PowerShell:

```powershell
Get-FileHash .\DirigeraJS-v0.4.0-beta-unsigned.wgt -Algorithm SHA256
```

The long hash it prints should match the one at the start of the `.wgt.sha256` file (Windows prints it in capitals; the letters are the same).

</details>

## 4. Set the signing options

DirigeraTizen includes a small background service, which talks to your DIRIGERA hub, as well as the app you see. Both must be signed with a **Samsung certificate** at **Partner** level. In Apps2Samsung, open **Settings → Installing → Signing** and choose:

| Setting | Choose |
|---|---|
| **Signing** | **Samsung certificate** |
| **Level** | **Partner** (not Automatic or Public) |

These options are described on Apps2Samsung's [Configuration](https://github.com/Apps2Samsung/Apps2Samsung/wiki/Configuration) page. Older versions of Apps2Samsung, and other apps' guides, call them **Force Samsung Certificate** and **Partner Signing**; on older Android versions, set the certificate type to **Partner** and turn on **Force Samsung Certificate**.

Leave **Uninstall installed version first** (under **Settings → Installing**) off. It removes the app's data, including your hub pairing, every time you install an update.

## 5. Install

1. In Apps2Samsung, select your TV.
2. On the **Install** tab, choose **Install a file…** and pick the `.wgt` file you downloaded.
3. Press **Install**.
4. The first time, Apps2Samsung asks you to sign in to your Samsung account to create the certificate. It saves the certificate and reuses it for later installs on this TV.
5. Wait for the message that the install succeeded.

On the TV, open **DirigeraTizen** from **Apps**. It starts on the Home screen with the clock; your devices appear after you connect your hub.

## Next: connect your DIRIGERA hub

See [Setting up DirigeraTizen](setup.md). The [user guide](user-guide.md) describes each screen and every remote key.

## Updating

Download the new release's `.wgt` and install it the same way, from the same computer or phone. Installed with the same certificate, the update keeps your settings and hub pairing.

If the install fails with **Author certificate not match**, the update was signed with a different certificate than the installed app, for example from another computer. Either install from the original device, or move the certificate (Apps2Samsung: **Settings → Backup and diagnostics**, export and import). As a last resort, uninstall the app and install again; that removes its data, so you will need to pair with the hub again.

## Uninstalling

In Apps2Samsung, open **On the TV** and choose **Uninstall** next to DirigeraTizen. This also removes the app's data from the TV, including the hub pairing.

## Troubleshooting

| Problem | What to try |
|---|---|
| Apps2Samsung says Developer Mode is off, or the Host PC IP points elsewhere | Press **Fix Developer Mode** on the TV's card, check the Host PC IP, and restart the TV fully (not standby). If it still refuses, unplug the TV for a minute or two. |
| **Could not read a valid TV DUID** | Check the Host PC IP, restart the TV fully, and update Apps2Samsung. |
| The app opens, but cannot find or reach the hub, and **Diagnostics** (under the Dirigera tab) shows no service details | The background service did not install or start. Reinstall with **Samsung certificate** at **Partner** level (step 4). |
| The app shows **Screen saver stays on** or **Screen saver could not be turned off** | The app works, but the TV may show its screen saver over the dashboard after a while. Check that the app was installed with the signing options in step 4. If the message keeps coming back, please report it with your TV model. |
| **Author certificate not match** when updating | See [Updating](#updating). |

For anything else, Apps2Samsung's [FAQ](https://github.com/Apps2Samsung/Apps2Samsung/wiki/FAQ) explains its error messages. For DirigeraTizen problems, open a [GitHub issue](https://github.com/3n9/DirigeraTizenJS/issues) using **Bug report**. Include the app version (shown in the release name), TV model, firmware and installer version. Remove pairing tokens, passwords, signing keys and personal details from any logs or screenshots.

---

Want to try an unreleased build or build DirigeraTizen yourself? See the [developer guide](development.md#build-it-yourself).
