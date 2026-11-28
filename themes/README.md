# Themes

Every theme in the app comes from this folder, which holds two kinds of file:

- **`<family>.json`, a family:** one line in the Settings → Theme gallery, with up to three themes and all their colours.
- **`<style>.css`, a style:** the look a family's themes are painted on (shapes, focus treatment and surfaces). A style sets no colours.

To add a theme, add a family file, or add a theme to a family that has room. Nothing else in the code needs to change.

## A family file

`themes/<family-id>.json`:

```json
{
  "$schema": "./theme.schema.json",
  "id": "nord",
  "label": "Nord",
  "note": "Editor palette",
  "order": 85,
  "style": "soft",
  "colors": {
    "border": "transparent",
    "success": "#a3be8c"
  },
  "themes": [
    {
      "id": "nord-polar",
      "label": "Polar Night",
      "colors": {
        "base": "#2e3440",
        "glowA": "#2e3440",
        "glowB": "#272c36",
        "surface": "#3b4252",
        "raised": "#465062",
        "text": "#eceff4",
        "muted": "#c6ccd6",
        "accent": "#88c0d0",
        "danger": "#f0a2a8",
        "tileOn": "#466178",
        "tileOnText": "#eef3f8",
        "focus": "#88c0d0"
      }
    }
  ]
}
```

The `$schema` line lets editors such as VS Code autocomplete fields and flag mistakes as you type.

| Field | Meaning |
|---|---|
| `id` | The family id. It must match the file name (`nord` → `nord.json`): lowercase words joined by hyphens. |
| `label`, `note` | The family's name in the gallery, and the short line under it. |
| `order` | Where the line sits in the gallery. The built-in families use 10, 20, … 90 (Daylight is 90), so a new one can go in between. Ties sort by `id`. |
| `style` | The look, by the name of a `.css` file here: `classic`, `glass`, `material`, `metro` or `soft` (see below). |
| `light` | `true` for a light theme. Leave it out for dark ones. A theme can override it. |
| `colors` | Optional: colours every theme in the family shares. A theme's own `colors` take precedence. |
| `themes` | One to three themes. Each has an `id` that is unique across all files (the TV saves it as its choice), a `label`, and `colors`. A theme can also set its own `style` or `light`. |

## Colours

| Name | Used for |
|---|---|
| `base` | The page background |
| `glowA`, `glowB` | Two soft light sources in the background (set them to `base` for a flat page) |
| `surface` | Cards and panels |
| `raised` | Selected rows, and weekend cards in the forecast |
| `border` | Card outlines (`transparent` for none) |
| `text` | Body text |
| `muted` | Secondary text |
| `accent` | Small text and marks, such as panel headings |
| `success`, `danger` | Good states, and warnings or errors |
| `tileOn`, `tileOnText` | A device tile that is on, and its text |
| `focus` | The outline that shows where the remote focus is |

Write colours as `#rrggbb`, `rgba(r, g, b, a)` (with a space after each comma) or `transparent`.

Every theme needs all fourteen colours, from its own `colors` or the family's. Nothing is filled in for you, so a family file shows exactly what you get. To start a family, copy one that uses the same style.

## Styles

| Style | Inspired by | Shape | Focus | A light that is on |
|---|---|---|---|---|
| `classic` | The original app themes | Medium radius, flat page (the base styles in `css/style.css`) | Accent outline | Tinted tile |
| `glass` | Apple tvOS: focus lifts the item, translucent materials ([Apple focus][apple-focus], [Apple materials][apple-materials]) | Large radius, translucent panes over two soft glows | Pane lifts 4% with a shadow | Glass tinted with the accent, by convention at 30% (`rgba(r, g, b, 0.3)`); an opaque light pane glared on a dark always-on screen |
| `material` | Material 3 dark tonal schemes (generated with `@material/material-color-utilities`) | Rounded cards, pill tabs, tonal surfaces | Accent outline, card grows 3% | Primary container colour |
| `metro` | Windows Phone / Xbox: type over chrome, flat tiles ([Metro][metro]) | Square corners, lowercase tabs and headings, no top bar background | Light frame | Solid accent tile |
| `soft` | Editor palettes | Gentle radius, flat page | Accent outline | Tinted tile |

Home Assistant wall dashboards (Mushroom, Bubble Card, the Tile card) use the same ideas: few large tiles, the state shown by colour plus text, and rounded cards on a quiet background. Glass themes on Home Assistant use `backdrop-filter`, which caused rendering problems there as well. ([HA tile card][ha-tile], [Liquid Glass theme][ha-glass])

A style is one CSS file, `<style>.css`. The body carries the class `style-<style>` while one of its themes is selected, and every selector must start with that class, so a style never changes the others. The rules build on the app's base styles in `css/style.css`. A style changes custom properties such as `--radius`, `--radius-small`, `--tab-radius` and `--lift`, and overrides elements such as `.topbar`, `.tab`, `.tile` and `.row` (see `metro.css` for a complete example). `classic.css` is empty, because the base styles are the classic look.

To add a style:

1. Add `<style>.css`.
2. Add the style's name to the `style` list in `theme.schema.json` (`definitions.style.enum`, kept sorted). The tests say so if it is missing.
3. Add a family file that uses it, so the style can be seen and its themes checked.

The build bundles the style files into `app.css`, which loads after `css/style.css`. A style needs more care than a theme: look at every screen (Home, the expanded forecast, Settings and the theme gallery, Dirigera, a light's settings) in the preview before submitting.

### Translucency on Tizen

Samsung's web engine table lists **no `backdrop-filter` for Tizen 5.0 or 5.5** (Chromium 63 and 69). Support starts with Tizen 6.0 (2021). Chrome itself only enabled it by default in version 76. What Tizen 5 does support: `rgba()` colours, `opacity`, `filter` on the element itself, `mix-blend-mode`, custom properties, transforms and transitions. ([Samsung web engine specifications][samsung-engine], [web.dev][webdev-backdrop])

So the Glass style uses translucent panes (`rgba(255,255,255,0.08–0.14)`) over a background that is already soft: two large radial glows on a dark page. Blurring something that is already blurry changes almost nothing, which is why the look holds up without a live blur. The glows stay dark so they don't band or burn in. A real blur could be added later behind `@supports (backdrop-filter: blur(1px))` for Tizen 6+ TVs. It is left out for now because blurring many panes costs GPU time on TV chipsets and would make the TVs look different from each other.

## The rules every theme must meet

The app runs on a TV that is always on and is read from across a room (see [Why](#why-designing-for-an-always-on-tv) below). Contrast is the WCAG 2 ratio. Translucent colours are blended over each background they can appear on (the page and both background glows).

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

`npm test` checks all of these, plus the files themselves: required and unknown fields, valid colours, unique ids, that no colour is left unset, and that each style only styles its own class. It names the file and field that is wrong. Pull requests run the same tests automatically.

## Trying a theme

1. `npm install`, once.
2. `npm run preview`, then open http://127.0.0.1:8000/. Go to Settings → Theme and pick your theme. The preview re-reads this folder on reload, so a new or changed file shows up on refresh.
3. `node tests/themes.js` checks every theme. `node tests/themes.js --report` prints each theme's weakest contrast margin (×1.00 is just passing).
4. If you can, look at it on a TV: in Standard picture mode first, then Vivid, from the sofa. You should be able to tell on from off at a glance, and the focused tile should be obvious within a second. Check glass themes on the actual panel for banding in the background glows.

Adapting an editor palette usually means keeping its hues but using wider steps between `base`, `surface` and `raised`, and brighter `muted` text, than the editor uses. Editors are read close up and only need small steps between background shades; a TV is read from three metres away. Bright light variants (Dayfox, Dawnfox, Kanagawa Lotus) were left out for that reason; the two dimmed light themes are in **Daylight**.

## Upstream palette credits

Fox palettes adapt [Nightfox](https://github.com/EdenEast/nightfox.nvim); Kanagawa adapts [Kanagawa](https://github.com/rebelot/kanagawa.nvim); Rosé Pine and its Dawn variant adapt [Rosé Pine](https://github.com/rose-pine/neovim) and its [palette](https://github.com/rose-pine/palette); Catppuccin variants, including Latte, adapt [Catppuccin](https://github.com/catppuccin/catppuccin). Their MIT notices are retained in [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md) and the license files it links. Colours have been adjusted to meet the TV contrast rules; these adaptations do not replace upstream license terms. When adding an adapted palette, retain its source and notice in `THIRD_PARTY_NOTICES.md` and `licenses/`, and add the notice path to `scripts/package-licenses.js` so packaging checks cover it.

## Why: designing for an always-on TV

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
