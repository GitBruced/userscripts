# userscripts

Small, dependency-free userscripts for Tampermonkey / Violentmonkey. Each script lives in
`scripts/<slug>/` and is installed straight from its raw URL — no build step.

## Scripts

| Script | What it does | Version | Install |
|---|---|---|---|
| [selection-google](scripts/selection-google/) | Select text, click the magnifier that appears at the selection's top-right corner, and search it on Google | 2.0.0 | [Install](https://raw.githubusercontent.com/GitBruced/userscripts/main/scripts/selection-google/selection-google.user.js) |

## Install

1. Install [Tampermonkey](https://www.tampermonkey.net/) (or Violentmonkey).
2. Chrome 138+ / Edge: open `chrome://extensions` → Tampermonkey → Details → enable
   **Allow User Scripts**. Without this, MV3 userscripts do not run at all.
3. Click an **Install** link above; Tampermonkey opens its install page.
4. Reload any already-open tabs — scripts are injected at page load.

Once installed, Tampermonkey checks `@updateURL` on its own schedule; bumping `@version`
in this repo is what ships an update.

## Layout

```
scripts/<slug>/
  <slug>.user.js    # the script, install URL for this folder
  README.md         # behaviour, options, known limits
tooling/
  check-userscripts.mjs   # header + syntax gate (run by CI)
.githooks/pre-push        # same gate, run locally before a push
.github/workflows/ci.yml
```

Two rules keep install and auto-update working:

- **The path is the API.** `@updateURL` / `@downloadURL` point at the file's own raw URL, so
  never rename a script folder or file after its first release. Rename the display name
  instead (`@name`), which also avoids breaking users' auto-update.
- **`@version` is the only update trigger**, and it must match the `VERSION` constant in the
  body so the running copy can report what it is.

## Adding a script

1. `scripts/<slug>/<slug>.user.js` with a full header (see any existing script).
2. `scripts/<slug>/README.md` describing behaviour and options.
3. Add a row to the table above.
4. `node tooling/check-userscripts.mjs` — CI runs the same check.

Header fields the checker enforces: `@name`, `@namespace` (your GitHub repo URL), `@version`
(semver), `@description`, `@author`, `@match`, `@grant`, and an `@updateURL` equal to
`@downloadURL` that ends with this file's own repo path.

## Local pre-push hook

`.githooks/pre-push` blocks a push that would fail the header/URL checks — the same gate CI
runs, but before anything leaves the machine.

Git only looks in `core.hooksPath`, so point it at the tracked folder once per clone (a
machine-wide `core.hooksPath = .githooks` makes this unnecessary):

```bash
git config core.hooksPath .githooks
```

Skip once with `git push --no-verify`.

## License

MIT — see [LICENSE](LICENSE).
