# Selection → Google

Select text anywhere and a small magnifier appears up-and-right of the selection's
top-right corner. Click it to search that text in a new tab.

[Install](https://raw.githubusercontent.com/GitBruced/userscripts/main/scripts/selection-google/selection-google.user.js)
· [Issues](https://github.com/GitBruced/userscripts/issues)

## Behaviour

| Situation | What happens |
|---|---|
| Text selected | Magnifier appears at `right edge - 4px`, `top edge - 6px` of the selection's first visible line |
| Multi-line selection | Anchored to the first visible line, so it never sits on the line above |
| No room above | Flips below the selection, still right-aligned to its right edge |
| Right-click | Hidden before the page's own context menu opens |
| Any menu open | Stays hidden while a menu/popover is on screen |
| Selection inside `input` / `textarea` / `contenteditable` | Hidden (the field's own UI is enough) |
| Scroll, Escape, click elsewhere, selection cleared | Hidden |

Clicking keeps the selection intact (`mousedown` is cancelled so the selection does not
collapse) and opens `https://www.google.com/search?q=…` in a new tab.

## Options

Constants at the top of the script:

```js
const OFFSET_X = -4   // horizontal: negative = inside the selection's right edge
const GAP_Y = 6       // vertical gap above the selection
const MAX_QUERY = 512 // characters sent to Google
```

## Notes

- `@match *://*/*` — this script runs on **every** http/https page. Add `@exclude` lines if
  a site should be left alone.
- `@grant GM_openInTab` is required: with `@grant none` the code runs in the page's main
  world and is blocked by strict CSPs (Hermes' webapp, for one, sends
  `script-src 'self' blob: <sha256…>`).
- Colours come from the host page's `--dt-*` tokens when present (Hermes), otherwise from
  the inline fallbacks, so light and dark hosts both look right.
- The magnifier is an overlay; it does not add a row to a site's own context menu.

## Version history

- `2.0.0` — renamed to `Selection → Google` for the series; icon-only button; anchored to
  the selection's top-right corner; all-sites `@match`.
