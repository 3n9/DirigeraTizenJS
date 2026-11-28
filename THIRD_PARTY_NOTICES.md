# Third-party notices

DirigeraTizen's original code, artwork and documentation are MIT licensed, copyright © 2026 3n9. The components and adapted material below retain their own copyright notices and licenses. The project license does not replace those terms.

This file, the project `LICENSE` and the linked `licenses/` files accompany the distributed WGT. Build tools are installed separately through npm; they are not bundled into the TV app.

## Preact

- Source: https://github.com/preactjs/preact
- Used in the UI, including hooks and the JSX runtime.
- Copyright (c) 2015-present Jason Miller.
- License: MIT. Full notice: [licenses/preact.txt](licenses/preact.txt).

## Google Material Icons

- Source: https://github.com/google/material-design-icons
- Selected Google Material Icons paths are embedded in `js/components/Icon.jsx`, adapted and combined with app-specific weather shapes and moon geometry. This app does not bundle an icon font.
- License: Apache License 2.0. Full text: [licenses/material-icons-apache-2.0.txt](licenses/material-icons-apache-2.0.txt).
- Modifications: inline SVG components, composed and adjusted shapes, theme-based colouring, and calculated moon rendering. Original app code around the adapted paths is covered by the project MIT license.

## SunCalc

- Source: https://github.com/mourner/suncalc/tree/v1.9.0
- Moon illumination calculations in `js/moon.js` adapt SunCalc v1.9.0. This is an adapted subset, not the complete library.
- The source header credits (c) 2011–2015 Vladimir Agafonkin; the upstream license credits Copyright (c) 2014 Vladimir Agafonkin.
- License: BSD-2-Clause. Full notice: [licenses/suncalc.txt](licenses/suncalc.txt).
- Modifications: pure timestamp-based calculations, validity checks and SVG phase rendering for the weather interface.

## Editor colour palettes

The following palettes are adapted for TV contrast and mapped to this app's surfaces, focus outlines, device tiles and weather display. Original upstream names identify their provenance; no endorsement is implied. The Daylight group also uses Rosé Pine Dawn and Catppuccin Latte.

| Project | Used in | Copyright notice | License text |
|---|---|---|---|
| [Nightfox](https://github.com/EdenEast/nightfox.nvim) | `themes/fox.json` | Copyright (c) 2021 James Simpson | MIT: [nightfox.txt](licenses/nightfox.txt) |
| [Kanagawa](https://github.com/rebelot/kanagawa.nvim) | `themes/kanagawa.json` | Copyright (c) 2021 Tommaso Laurenzi | MIT: [kanagawa.txt](licenses/kanagawa.txt) |
| [Rosé Pine Neovim](https://github.com/rose-pine/neovim) | `themes/rose-pine.json`, `themes/daylight.json` | Copyright (c) 2023 Rosé Pine | MIT: [rose-pine-neovim.txt](licenses/rose-pine-neovim.txt) |
| [Rosé Pine palette](https://github.com/rose-pine/palette) | Rosé Pine palette colours | Copyright (c) mvllow | MIT: [rose-pine-palette.txt](licenses/rose-pine-palette.txt) |
| [Catppuccin](https://github.com/catppuccin/catppuccin) | `themes/catppuccin.json`, `themes/daylight.json` | Copyright (c) 2021 Catppuccin | MIT: [catppuccin.txt](licenses/catppuccin.txt) |

## Weather data and service terms

Weather data by [Open-Meteo](https://open-meteo.com/), supplied under [Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/). The app rounds readings, converts units and generates summaries for its TV presentation. An attribution is also shown in the expanded forecast.

The weather API is an external service with its own [usage and privacy terms](https://open-meteo.com/en/terms), including conditions for its free non-commercial API. Those service terms are separate from the MIT license on this project's code.
