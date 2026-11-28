# Themes for an always-on TV dashboard

These are the design notes behind the theme files in `themes/` (see [themes/README.md](../themes/README.md) for adding one), and the styles in `themes/styles/` (each one's default colours and `style-*` rules). They record what the themes have to achieve and why. `tests/themes.js` checks the numeric rules for every theme.

## What a TV changes

- **Distance and size.** People read the screen from about 3 m (10 ft). Samsung's guidance is to check legibility at that distance and to use large type wherever possible. Android TV advises against thin fonts and fonts with very uneven stroke widths. ([Samsung][samsung-layout], [Android TV layouts][atv-layouts])
- **Dark first.** Android TV builds its themes from dark schemes. Its layout guide recommends light text on a dark background as easier to read on a TV. It also notes that darker colours use less power, and says to avoid white backgrounds unless they are needed. ([Android TV colour system][atv-color-system], [Color on TV][atv-color])
- **TVs exaggerate colour.** Colours on a TV are usually more vivid than on a PC monitor, and very bright colours strain the eyes (Samsung). Many people use Vivid or Dynamic picture modes, which raise saturation and contrast further, so palettes should be designed for Standard mode with margin to spare. Low-contrast panels wash out subtle differences, so neighbouring surfaces need bigger steps than on a monitor. ([Samsung][samsung-layout], [Color on TV][atv-color])
- **Banding.** Large gradients band on 8-bit panels. Keep gradients gentle, or use solid colours. ([Color on TV][atv-color])
- **Glare and halation.** Pure white text on pure black looks harsh, and for many people (especially with astigmatism) the text appears to glow and blur. Material's dark theme uses dark grey rather than black, and desaturated accent colours so they stay readable on dark surfaces. ([Material dark theme][m2-dark], [All About Vision][aav])
- **Don't lower text opacity.** The Tizen typography guide warns that changing text opacity reduces contrast. In this app, secondary text uses its own solid colour, never transparency. ([Tizen typography][tizen-type])
- **Make state obvious without reading.** Android TV's contrast tips advise against relying on colour alone. ([Color on TV][atv-color]) Home tiles deliberately carry no "On"/"Off" text, because a whole tile changing its background reads at a glance from the sofa. Text lines would only add clutter. So the background change has to be strong, and three cues back it up:
  - the round icon inverts on a tile that is on (a light disc instead of a tinted one), a difference in lightness rather than hue;
  - the brightness bar appears only while a dimmable light is on;
  - an unreachable device is the only tile with a text line, and it is dimmed.

  The Power row in a light's settings still says On or Off.

## Rules every theme meets

`tests/themes.js` checks the following rules. Contrast is the WCAG 2 ratio. Translucent colours are blended over each background they can appear on (the page and both background glows).

| Rule | Threshold |
|---|---|
| Body text on the page, cards and selected rows | ≥ 7:1 (WCAG AAA) |
| Secondary, accent, success and warning text | ≥ 4.5:1 (AA) |
| Text on a tile that is on | ≥ 4.5:1 |
| Focus outline against what surrounds it | ≥ 3:1 (non-text contrast) |
| On tile against off tile | ≥ 1.4:1, plus the inverted icon (tiles have no On/Off text) |
| Body text on the page, at most | 17:1 (pure white on black is 21:1) |
| Dark page | Not pure black, and dark enough for always-on use |
| Light page | Never white: a dimmed paper tone |

The editor palettes (Kanagawa, Nightfox, Rosé Pine, Catppuccin) keep their hues. Editors only need small steps between background shades, so on a TV the surfaces get wider steps and the secondary text gets brighter. Bright light variants (Dayfox, Dawnfox, Kanagawa Lotus) were dropped. Two dimmed light themes remain in **Daylight**.

## The four styles

| Style | Inspired by | Shape | Focus | A light that is on |
|---|---|---|---|---|
| Metro | Windows Phone / Xbox: type over chrome, flat tiles ([Metro][metro]) | Square corners; lowercase tabs and headings; no top bar | Light frame | Solid accent tile |
| Material | Material 3 dark tonal schemes (generated with `@material/material-color-utilities`) | Rounded cards, pill tabs, tonal surfaces | Accent outline, card grows 3% | Primary container colour |
| Glass | Apple tvOS: focus lifts the item, translucent materials ([Apple focus][apple-focus], [Apple materials][apple-materials]) | Large radius, translucent panes over two soft glows | Pane lifts 4% with a shadow | Glass tinted with the accent (30%); an opaque light pane glared on a dark always-on screen |
| Soft / Classic | Editor palettes; the original app themes | Medium radius, flat page | Accent outline | Tinted tile |

Home Assistant wall dashboards (Mushroom, Bubble Card, the Tile card) use the same ideas: few large tiles, the state shown by colour plus text, and rounded cards on a quiet background. Glass themes on Home Assistant use `backdrop-filter`, which caused rendering problems there as well. ([HA tile card][ha-tile], [Liquid Glass theme][ha-glass])

## Translucency on Tizen

Samsung's web engine table lists **no `backdrop-filter` for Tizen 5.0 or 5.5** (Chromium 63 and 69). Support starts with Tizen 6.0 (2021). Chrome itself only enabled it by default in version 76. What Tizen 5 does support: `rgba()` colours, `opacity`, `filter` on the element itself, `mix-blend-mode`, custom properties, transforms and transitions. ([Samsung web engine specifications][samsung-engine], [web.dev][webdev-backdrop])

So the Glass style uses translucent panes (`rgba(255,255,255,0.08–0.14)`) over a background that is already soft: two large radial glows on a dark page. Blurring something that is already blurry changes almost nothing, which is why the look holds up without a live blur. The glows stay dark so they don't band or burn in. A real blur could be added later behind `@supports (backdrop-filter: blur(1px))` for Tizen 6+ TVs. It is left out for now because blurring many panes costs GPU time on TV chipsets and would make the TVs look different from each other.

## Checking a theme on the TV

Test in Standard picture mode first, then in Vivid. Look at the dashboard from the sofa: you should be able to tell on from off at a glance, and the focused tile should be obvious within a second. Check the Glass themes on the actual panel for banding in the background glows.

[samsung-layout]: https://developer.samsung.com/smarttv/develop/legacy-platform-library/2014/04_considerations_when_configuring_the_apps_screen.html
[samsung-engine]: https://developer.samsung.com/smarttv/develop/specifications/web-engine-specifications.html
[tizen-type]: https://developer.tizen.org/design/platform/styles/typography
[atv-color]: https://developer.android.com/design/ui/tv/guides/foundations/color-on-tv
[atv-color-system]: https://developer.android.com/design/ui/tv/guides/styles/color-system
[atv-layouts]: https://developer.android.com/training/tv/start/layouts.html
[m2-dark]: https://m2.material.io/design/color/dark-theme
[aav]: https://allaboutvision.com/digital-eye-strain/is-dark-mode-better-for-eyes
[metro]: https://en.wikipedia.org/wiki/Metro_(design_language)
[apple-focus]: https://developer.apple.com/design/human-interface-guidelines/focus-and-selection
[apple-materials]: https://developer.apple.com/design/human-interface-guidelines/materials
[ha-tile]: https://www.home-assistant.io/dashboards/tile
[ha-glass]: https://community.home-assistant.io/t/liquid-glass-premium-glass-morphism-theme-with-six-variants/1009825
[webdev-backdrop]: https://web.dev/articles/backdrop-filter
