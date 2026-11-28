# Themes

Every theme in the app comes from a file in this folder. Each file is one **family**, which is one line in the Settings → Theme gallery. A family holds up to three themes that share a style. To add a theme, add a file, or add a theme to a family that has room. Nothing else in the code needs to change.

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
        "success": "#a3be8c",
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
| `style` | The look: `classic`, `metro`, `material`, `glass` or `soft` (see below). |
| `light` | `true` for a light theme. Leave it out for dark ones. A theme can override it. |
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

Each style fills in some colours for you, so a theme lists only what it changes. The defaults are in the style's file in [`styles/`](styles/):

| Style | Looks like | The theme must give |
|---|---|---|
| `classic` | The original look: medium radius, flat page, tinted tile when on | `base`, `glowA`, `glowB`, `surface`, `raised`, `tileOn` |
| `metro` | Flat and square, near-black page, solid accent tile when on, light focus frame | `accent`, `tileOn` |
| `material` | Material 3 dark tonal colours, pill tabs, cards that grow on focus | Everything except `border`, `success` and `danger` |
| `glass` | Translucent panes over two soft colour glows; focus lifts the pane | `base`, `glowA`, `glowB`, `accent`, `tileOn` (by convention the accent at 30%: `rgba(r, g, b, 0.3)`) |
| `soft` | Editor palettes: medium radius, flat page | Everything except `border` |

## Styles

A style is the look a theme's colours are painted on: shapes, focus treatment and surfaces. Each style is two files in [`styles/`](styles/), named after the style:

- `styles/<style>.json` holds a `description` and the `colors` it fills in for its themes. It has its own schema, `styles/style.schema.json`.
- `styles/<style>.css` holds the rules. The body carries the class `style-<style>` while one of its themes is selected, and every selector must start with that class, so a style never changes the others. The rules build on the app's base styles in `css/style.css`. A style changes custom properties such as `--radius`, `--radius-small`, `--tab-radius` and `--lift`, and overrides elements such as `.topbar`, `.tab`, `.tile` and `.row` (see `metro.css` for a complete example).

To add a style:

1. Add `styles/<style>.json` and `styles/<style>.css`.
2. Add the style's name to the `style` list in `theme.schema.json` (`definitions.style.enum`, kept sorted). The tests say so if it is missing.
3. Add a family file that uses it, so the style can be seen and its themes checked.

The build bundles the style CSS files into `app.css`, which loads after `css/style.css`. A style needs more care than a theme: look at every screen (Home, the expanded forecast, Settings and the theme gallery, Dirigera, a light's settings) in the preview before submitting.

## The rules every theme must meet

The app runs on a TV that is always on and is read from across a room, so every theme has to pass the readability rules in [docs/themes.md](../docs/themes.md). In short:

- body text is at least 7:1 against everything it sits on;
- secondary, accent and status text is at least 4.5:1;
- the focus outline is at least 3:1;
- a tile that is on stands out clearly from one that is off;
- no pure white on pure black, and a dark page is never pure black;
- a light page is a dimmed paper tone, never white.

`npm test` checks all of these, plus the files themselves: required and unknown fields, valid colours, unique ids, that no colour is left unset, and that each style has both files and only styles its own class. It names the file and field that is wrong. Pull requests run the same tests automatically.

## Trying a theme

1. `npm install`, once.
2. `npm run preview`, then open http://127.0.0.1:8000/. Go to Settings → Theme and pick your theme. The preview re-reads this folder (and `styles/`) on reload, so a new or changed file shows up on refresh.
3. `node tests/themes.js` checks every theme. `node tests/themes.js --report` prints each theme's weakest contrast margin (×1.00 is just passing).
4. If you can, look at it on a TV in Standard picture mode, then Vivid, from the sofa.

Adapting an editor palette usually means wider steps between `base`, `surface` and `raised`, and brighter `muted` text, than the editor uses. Editors are read close up; a TV is read from three metres away.
